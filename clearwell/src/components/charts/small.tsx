import type { ReactNode } from 'react'
import type { DayAdherence } from '../../domain/meds'
import type { Target } from '../../domain/types'
import { fmtDate, parseDate } from '../../lib/dates'
import { fmtLoose } from '../../lib/format'
import { rangeGeometry, time } from './scale'

/* ------------------------------------------------------------------ Sparkline */

interface SparklineProps {
  points: { date: string; value: number }[]
  band?: { low?: number; high?: number }
  width?: number
  height?: number
}

/** A tiny trend. History is drawn quietly; only the latest reading gets the accent. */
export function Sparkline({ points, band, width = 96, height = 32 }: SparklineProps) {
  if (points.length < 2) return <svg width={width} height={height} aria-hidden="true" />
  const pad = 5
  const xs = points.map((p) => time(p.date))
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  let lo = Math.min(...points.map((p) => p.value))
  let hi = Math.max(...points.map((p) => p.value))
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const x = (t: number) => pad + ((t - x0) / (x1 - x0 || 1)) * (width - pad * 2)
  const y = (v: number) => height - pad - ((v - lo) / (hi - lo)) * (height - pad * 2)
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(xs[i]).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const last = points[points.length - 1]

  // Show the part of the target zone that falls inside the sparkline's own range.
  const zoneTop = band?.high === undefined ? 0 : Math.min(Math.max(y(band.high), 0), height)
  const zoneBottom = band?.low === undefined ? height : Math.min(Math.max(y(band.low), 0), height)
  const hasZone = band !== undefined && (band.low !== undefined || band.high !== undefined) && zoneBottom - zoneTop > 1

  return (
    <svg width={width} height={height} aria-hidden="true">
      {hasZone && <rect x={0} y={zoneTop} width={width} height={zoneBottom - zoneTop} rx={3} fill="var(--good)" opacity={0.12} />}
      <path d={path} fill="none" stroke="var(--ink-3)" strokeOpacity={0.75} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(xs[xs.length - 1])} cy={y(last.value)} r={4} fill="var(--series)" stroke="var(--surface)" strokeWidth={2} />
    </svg>
  )
}

/* ------------------------------------------------------------------ Range bar */

interface RangeBarProps {
  value: number
  target: Target
  /** Hide the numbers under the bar (for compact rows). */
  bare?: boolean
  decimals?: number
  label: string
}

/** Where a value sits relative to its target zone. Says more than an "H" flag. */
export function RangeBar({ value, target, bare, decimals = 1, label }: RangeBarProps) {
  const g = rangeGeometry(target)
  if (!g) return null
  const pct = (v: number) => ((v - g.d0) / (g.d1 - g.d0)) * 100
  const marker = Math.min(97, Math.max(3, pct(value)))
  return (
    <div className={`rangebar${bare ? ' bare' : ''}`} role="img" aria-label={label}>
      <div className="rangebar-track">
        {g.zones.map((z, i) => (
          <div key={i} className={`rangebar-zone${z.inside ? ' in' : ''}`} style={{ width: `${pct(z.to) - pct(z.from)}%` }} />
        ))}
        <div className="rangebar-marker" style={{ left: `${marker}%` }} />
      </div>
      {!bare &&
        g.ticks.map((t) => (
          <span key={t} className="rangebar-tick" style={{ left: `${pct(t)}%` }}>
            {fmtLoose(t, Math.max(decimals, 1))}
          </span>
        ))}
    </div>
  )
}

/* ------------------------------------------------------------------ Progress ring */

interface RingProps {
  /** 0 to 1 */
  value: number
  size?: number
  stroke?: number
  children?: ReactNode
  label: string
}

export function Ring({ value, size = 48, stroke = 5, children, label }: RingProps) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const filled = Math.min(1, Math.max(0, value))
  return (
    <span className="ring-wrap" role="img" aria-label={label} style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent-soft)" strokeWidth={stroke} />
        {filled > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--series)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * filled} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      {children !== undefined && <span className="ring-label">{children}</span>}
    </span>
  )
}

/* ------------------------------------------------------------------ Week of doses */

export function WeekDots({ days }: { days: DayAdherence[] }) {
  const scheduled = days.filter((d) => d.scheduled > 0)
  const full = scheduled.filter((d) => d.taken >= d.scheduled).length
  return (
    <span className="weekdots" role="img" aria-label={`All doses taken on ${full} of the last ${scheduled.length} scheduled days`}>
      {days.map((d) => {
        const state = d.scheduled === 0 ? 'none' : d.taken >= d.scheduled ? 'full' : d.taken > 0 ? 'part' : ''
        return <i key={d.date} className={state} title={`${fmtDate(parseDate(d.date), 'dayMonth')}: ${d.taken} of ${d.scheduled}`} />
      })}
    </span>
  )
}
