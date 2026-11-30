import type { Target } from '../../domain/types'
import { addDays, addMonths, fmtDate, parseDate, startOfDay } from '../../lib/dates'

export interface LinearScale {
  (value: number): number
  domain: [number, number]
}

export function linear(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain
  const [r0, r1] = range
  const span = d1 - d0 || 1
  const scale = ((value: number) => r0 + ((value - d0) / span) * (r1 - r0)) as LinearScale
  scale.domain = domain
  return scale
}

/** Round, evenly spaced axis values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1
    min -= pad
    max += pad
  }
  const rough = (max - min) / Math.max(count, 1)
  const power = 10 ** Math.floor(Math.log10(rough))
  const fraction = rough / power
  const step = (fraction < 1.5 ? 1 : fraction < 3 ? 2 : fraction < 7 ? 5 : 10) * power
  const start = Math.floor(min / step) * step
  const ticks: number[] = []
  for (let v = start; v <= max + step * 0.999; v += step) ticks.push(Math.round(v / step) * step)
  return ticks
}

export interface TimeTick {
  at: number
  label: string
}

const DAY = 86_400_000

/** Calendar-aligned ticks for a time axis, thinned to fit the width. */
export function timeTicks(min: number, max: number, maxCount: number): TimeTick[] {
  const days = (max - min) / DAY
  const ticks: TimeTick[] = []

  if (days <= 21) {
    const step = days <= 8 ? 1 : days <= 16 ? 2 : 3
    for (let d = startOfDay(new Date(min)); d.getTime() <= max; d = addDays(d, step)) {
      if (d.getTime() >= min) ticks.push({ at: d.getTime(), label: fmtDate(d, 'short') })
    }
  } else if (days <= 120) {
    const step = days <= 45 ? 7 : 14
    for (let d = startOfDay(new Date(max)); d.getTime() >= min; d = addDays(d, -step)) {
      ticks.unshift({ at: d.getTime(), label: fmtDate(d, 'short') })
    }
  } else {
    const months = days / 30.44
    const step = [1, 2, 3, 6, 12, 24, 60].find((s) => months / s <= maxCount) ?? 120
    const first = new Date(min)
    let d = new Date(first.getFullYear(), Math.ceil(first.getMonth() / step) * step, 1)
    if (d.getTime() < min) d = addMonths(d, step)
    for (; d.getTime() <= max; d = addMonths(d, step)) {
      const january = d.getMonth() === 0
      const label = step >= 12 ? String(d.getFullYear()) : january ? String(d.getFullYear()) : fmtDate(d, 'month').slice(0, 3)
      ticks.push({ at: d.getTime(), label })
    }
  }

  if (ticks.length <= maxCount) return ticks
  const every = Math.ceil(ticks.length / maxCount)
  return ticks.filter((_, i) => (ticks.length - 1 - i) % every === 0)
}

export function time(value: string): number {
  return parseDate(value).getTime()
}

interface Geometry {
  d0: number
  d1: number
  zones: { from: number; to: number; inside: boolean }[]
  ticks: number[]
}

/** Lay out the bar so the target zone always takes a comfortable share of the width. */
export function rangeGeometry(target: Target): Geometry | null {
  const { low, high } = target
  if (low !== undefined && high !== undefined) {
    const span = high - low || Math.abs(high) || 1
    const d0 = low >= 0 ? Math.max(0, low - span * 0.6) : low - span * 0.6
    const d1 = high + span * 0.6
    return {
      d0,
      d1,
      zones: [
        { from: d0, to: low, inside: false },
        { from: low, to: high, inside: true },
        { from: high, to: d1, inside: false },
      ],
      ticks: [low, high],
    }
  }
  if (high !== undefined) {
    const d0 = high * 0.25
    const d1 = high * 1.5
    return { d0, d1, zones: [{ from: d0, to: high, inside: true }, { from: high, to: d1, inside: false }], ticks: [high] }
  }
  if (low !== undefined) {
    const d0 = low * 0.5
    const d1 = low * 1.75
    return { d0, d1, zones: [{ from: d0, to: low, inside: false }, { from: low, to: d1, inside: true }], ticks: [low] }
  }
  return null
}
