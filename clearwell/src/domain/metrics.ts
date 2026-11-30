import { daysBetween, parseDate } from '../lib/dates'
import { fmtLoose, fmtNumber } from '../lib/format'
import {
  BP_DIASTOLIC,
  BP_SYSTOLIC,
  findMetricDef,
  metricDef,
  typicalRange,
  type GroupId,
  type MetricDef,
} from '../knowledge/metrics'
import type { HealthRecord, Level, Observation, Sex, Target, TrackEntry, TrackerId } from './types'

/** One reading of one number. */
export interface Point {
  date: string
  value: number
  /** Second number for two-part readings (diastolic blood pressure). */
  value2?: number
  origin: 'lab' | 'clinic' | 'home'
  refLow?: number
  refHigh?: number
  refText?: string
  flag?: string
  sourceId?: string
  note?: string
  entryId?: string
}

/** Every reading of one number over time. */
export interface MetricSeries {
  id: string
  def?: MetricDef
  /** Name as it appears on the report. */
  name: string
  /** Plain-language name. */
  friendly: string
  group: GroupId
  unit: string
  decimals: number
  points: Point[]
  /** Results that are words rather than numbers ("Negative"). */
  textResults: { date: string; text: string }[]
}

export const TRACKER_METRIC: Record<TrackerId, string> = {
  bp: 'bp',
  weight: 'weight',
  glucose: 'glucose-home',
  steps: 'steps',
  sleep: 'sleep',
}

const LOINC = /loinc/i

function loincCodes(o: { codings: { system?: string; code?: string }[] }): string[] {
  return o.codings.filter((c) => c.code && (!c.system || LOINC.test(c.system))).map((c) => c.code!)
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/** Convert a few common units so a series never mixes kilograms and pounds. */
function convert(def: MetricDef | undefined, value: number, unit: string): { value: number; unit: string } {
  if (!def) return { value, unit }
  if (def.id === 'weight') {
    if (unit === 'kg') return { value: value * 2.20462, unit: 'lb' }
    if (unit === 'g') return { value: (value / 1000) * 2.20462, unit: 'lb' }
  }
  if (def.id === 'height' && unit === 'cm') return { value: value / 2.54, unit: 'in' }
  return { value, unit: unit || def.unit }
}

function seriesFor(map: Map<string, MetricSeries>, id: string, def: MetricDef | undefined, o?: Observation): MetricSeries {
  let series = map.get(id)
  if (!series) {
    series = {
      id,
      def,
      name: def?.name ?? o?.text ?? id,
      friendly: def?.friendly ?? o?.text ?? id,
      group: def?.group ?? (o?.category === 'vital-signs' ? 'vitals' : 'other'),
      unit: def?.unit ?? o?.unit ?? '',
      decimals: def?.decimals ?? 1,
      points: [],
      textResults: [],
    }
    map.set(id, series)
  }
  return series
}

/** Group every result and home reading into one series per number. */
export function buildSeries(record: HealthRecord, entries: TrackEntry[]): Map<string, MetricSeries> {
  const map = new Map<string, MetricSeries>()
  const loosePressures = new Map<string, { sys?: number; dia?: number; o: Observation }>()

  for (const o of record.observations) {
    const codes = loincCodes(o)
    const origin: Point['origin'] = o.category === 'vital-signs' ? 'clinic' : 'lab'

    // Blood pressure arrives as one observation with two components…
    const sys = o.components?.find((c) => loincCodes(c).includes(BP_SYSTOLIC) || /systolic/i.test(c.text))
    const dia = o.components?.find((c) => loincCodes(c).includes(BP_DIASTOLIC) || /diastolic/i.test(c.text))
    if (sys?.value !== undefined && dia?.value !== undefined) {
      seriesFor(map, 'bp', metricDef('bp')).points.push({
        date: o.date,
        value: sys.value,
        value2: dia.value,
        origin: 'clinic',
        sourceId: o.sourceId,
      })
      continue
    }
    // …or, from some systems, as two separate observations taken at the same moment.
    if (codes.includes(BP_SYSTOLIC) || codes.includes(BP_DIASTOLIC)) {
      const pair = loosePressures.get(o.date) ?? { o }
      if (codes.includes(BP_SYSTOLIC)) pair.sys = o.value
      else pair.dia = o.value
      loosePressures.set(o.date, pair)
      continue
    }

    const def = findMetricDef(codes, o.text)
    const id = def?.id ?? `x-${codes[0] ?? slug(o.text)}`
    const series = seriesFor(map, id, def, o)

    if (o.value === undefined) {
      if (o.valueText) series.textResults.push({ date: o.date, text: o.valueText })
      continue
    }
    const converted = convert(def, o.value, o.unit ?? '')
    if (!def && converted.unit && !series.unit) series.unit = converted.unit
    series.points.push({
      date: o.date,
      value: converted.value,
      origin,
      refLow: o.refLow,
      refHigh: o.refHigh,
      refText: o.refText,
      flag: o.interpretation,
      sourceId: o.sourceId,
    })
  }

  for (const [date, pair] of loosePressures) {
    if (pair.sys === undefined || pair.dia === undefined) continue
    seriesFor(map, 'bp', metricDef('bp')).points.push({
      date,
      value: pair.sys,
      value2: pair.dia,
      origin: 'clinic',
      sourceId: pair.o.sourceId,
    })
  }

  for (const e of entries) {
    const id = TRACKER_METRIC[e.tracker]
    seriesFor(map, id, metricDef(id)).points.push({
      date: e.date,
      value: e.value,
      value2: e.value2,
      origin: 'home',
      note: e.note,
      entryId: e.id,
    })
  }

  for (const series of map.values()) {
    series.points.sort((a, b) => parseDate(a.date).getTime() - parseDate(b.date).getTime())
    series.textResults.sort((a, b) => parseDate(a.date).getTime() - parseDate(b.date).getTime())
  }
  return map
}

/** Unit as it should follow a number: "7.1%", "88 mg/dL", "126/78". */
export function unitSuffix(unit: string): string {
  if (unit === '%') return '%'
  return unit && unit !== 'mmHg' ? ` ${unit}` : ''
}

/**
 * Name to use inside a sentence: plain words first, with the term from the lab
 * report in brackets so it can be matched up — "Average blood sugar (A1c)".
 */
export function sentenceName(series: Pick<MetricSeries, 'name' | 'friendly'>): string {
  const friendly = series.friendly.toLowerCase()
  const name = series.name.toLowerCase()
  if (friendly.includes(name) || name.includes(friendly)) return series.friendly
  return `${series.friendly} (${series.name})`
}

export function latestPoint(series: MetricSeries): Point | undefined {
  return series.points[series.points.length - 1]
}

export function formatPoint(series: MetricSeries, point: { value: number; value2?: number }): string {
  const main = fmtNumber(point.value, series.decimals)
  return point.value2 === undefined ? main : `${main}/${fmtNumber(point.value2, series.decimals)}`
}

/* ------------------------------------------------------------------ */
/* Targets: a personal goal beats the lab's range beats a typical range */
/* ------------------------------------------------------------------ */

export interface GoalRef {
  target: Target
  note?: string
  topicId: string
  topicName: string
}

export interface ResolvedTarget {
  target: Target
  basis: 'goal' | 'range'
  /** Where the numbers came from. */
  source: 'goal' | 'lab' | 'typical'
  goal?: GoalRef
}

export function resolveTarget(
  series: MetricSeries,
  goals: Map<string, GoalRef>,
  sex: Sex | undefined,
): ResolvedTarget | undefined {
  const goal = goals.get(series.id)
  if (goal) return { target: goal.target, basis: 'goal', source: 'goal', goal }
  const latest = latestPoint(series)
  if (latest && (latest.refLow !== undefined || latest.refHigh !== undefined)) {
    return { target: { low: latest.refLow, high: latest.refHigh }, basis: 'range', source: 'lab' }
  }
  const typical = series.def && typicalRange(series.def, sex)
  if (typical) return { target: typical, basis: 'range', source: 'typical' }
  return undefined
}

export function describeTarget(target: Target, series: Pick<MetricSeries, 'unit' | 'decimals'>): string {
  const n = (v: number) => fmtLoose(v, Math.max(series.decimals, 1))
  const unit = unitSuffix(series.unit)
  if (target.high2 !== undefined && target.high !== undefined) return `under ${n(target.high)}/${n(target.high2)}`
  if (target.low !== undefined && target.high !== undefined) return `${n(target.low)}–${n(target.high)}${unit}`
  if (target.high !== undefined) return target.exclusiveHigh ? `under ${n(target.high)}${unit}` : `${n(target.high)}${unit} or less`
  if (target.low !== undefined) return `${n(target.low)}${unit} or more`
  return ''
}

/* ------------------------------------------------------------------ */
/* Assessment: where does a value sit against its target?               */
/* ------------------------------------------------------------------ */

export interface Assessment {
  level: Level
  label: string
  basis: 'goal' | 'range' | 'none'
  direction?: 'high' | 'low'
}

/** Within this fraction of the limit counts as "a little off" rather than "off". */
const NEAR = 0.1

interface Miss {
  direction: 'high' | 'low'
  /** How far past the limit, as a fraction of the limit. */
  by: number
}

function missOf(value: number, low: number | undefined, high: number | undefined, exclusiveHigh: boolean | undefined): Miss | null {
  if (high !== undefined && (exclusiveHigh ? value >= high : value > high)) {
    return { direction: 'high', by: Math.abs(high) > 0 ? (value - high) / Math.abs(high) : 1 }
  }
  if (low !== undefined && value < low) {
    return { direction: 'low', by: Math.abs(low) > 0 ? (low - value) / Math.abs(low) : 1 }
  }
  return null
}

const CRITICAL_FLAGS = new Set(['HH', 'LL', 'AA', '>', '<'])

function label(level: Level, basis: 'goal' | 'range', direction?: 'high' | 'low'): string {
  if (level === 'good') return basis === 'goal' ? 'At goal' : 'In range'
  if (level === 'urgent') return direction === 'low' ? 'Very low' : 'Very high'
  if (basis === 'goal') {
    const side = direction === 'low' ? 'below' : 'above'
    return level === 'watch' ? `Just ${side} goal` : `${direction === 'low' ? 'Below' : 'Above'} goal`
  }
  const word = direction === 'low' ? 'low' : 'high'
  return level === 'watch' ? `Slightly ${word}` : word === 'low' ? 'Low' : 'High'
}

export function assess(
  point: Pick<Point, 'value' | 'value2' | 'flag'> | undefined,
  resolved: ResolvedTarget | undefined,
): Assessment {
  if (!point) return { level: 'neutral', label: 'No results yet', basis: 'none' }
  const flag = point.flag?.toUpperCase()

  if (!resolved) {
    if (!flag) return { level: 'neutral', label: 'No range given', basis: 'none' }
    if (flag === 'N') return { level: 'good', label: 'In range', basis: 'range' }
    const direction = flag.startsWith('L') || flag === '<' ? 'low' : 'high'
    const level: Level = CRITICAL_FLAGS.has(flag) ? 'urgent' : 'attention'
    return { level, label: label(level, 'range', direction), basis: 'range', direction }
  }

  const { target, basis } = resolved
  const misses: Miss[] = []
  const first = missOf(point.value, target.low, target.high, target.exclusiveHigh)
  if (first) misses.push(first)
  if (point.value2 !== undefined && target.high2 !== undefined) {
    const second = missOf(point.value2, undefined, target.high2, target.exclusiveHigh)
    if (second) misses.push(second)
  }
  if (misses.length === 0) return { level: 'good', label: label('good', basis), basis }

  const worst = misses.sort((a, b) => b.by - a.by)[0]
  let level: Level = worst.by <= NEAR ? 'watch' : 'attention'
  // A lab's own "critical" flag always wins when we are reading against the lab's range.
  if (basis === 'range' && flag && CRITICAL_FLAGS.has(flag)) level = 'urgent'
  return { level, label: label(level, basis, worst.direction), basis, direction: worst.direction }
}

/* ------------------------------------------------------------------ */
/* "Now": for home readings an average is more honest than one reading  */
/* ------------------------------------------------------------------ */

export interface Current {
  value: number
  value2?: number
  date: string
  /** How the value was arrived at, e.g. "7-day average". */
  basis: 'latest' | 'average'
  count: number
  flag?: string
}

const AVERAGED = new Set(['bp', 'glucose-home', 'steps', 'sleep'])

export function currentValue(series: MetricSeries, now: Date): Current | undefined {
  const latest = latestPoint(series)
  if (!latest) return undefined
  if (AVERAGED.has(series.id)) {
    const recent = series.points.filter((p) => p.origin === 'home' && daysBetween(p.date, now) <= 7 && daysBetween(p.date, now) >= 0)
    if (recent.length >= 3) {
      const mean = (pick: (p: Point) => number) => recent.reduce((sum, p) => sum + pick(p), 0) / recent.length
      const hasSecond = recent.every((p) => p.value2 !== undefined)
      return {
        value: mean((p) => p.value),
        value2: hasSecond ? mean((p) => p.value2!) : undefined,
        date: recent[recent.length - 1].date,
        basis: 'average',
        count: recent.length,
      }
    }
  }
  return { value: latest.value, value2: latest.value2, date: latest.date, basis: 'latest', count: 1, flag: latest.flag }
}

/* ------------------------------------------------------------------ */
/* Change since last time                                               */
/* ------------------------------------------------------------------ */

export interface Delta {
  amount: number
  direction: 'up' | 'down' | 'flat'
  /** Whether the move is toward the target, away from it, or neither. */
  tone: 'better' | 'worse' | 'neutral'
  since: string
}

function distanceOutside(value: number, target: Target): number {
  if (target.high !== undefined && value > target.high) return value - target.high
  if (target.low !== undefined && value < target.low) return target.low - value
  return 0
}

export function deltaBetween(
  series: MetricSeries,
  from: Pick<Point, 'value' | 'date'>,
  to: Pick<Point, 'value'>,
  resolved: ResolvedTarget | undefined,
): Delta {
  const step = 10 ** -series.decimals
  const amount = Math.round((to.value - from.value) / step) * step
  const direction = Math.abs(amount) < step / 2 ? 'flat' : amount > 0 ? 'up' : 'down'
  let tone: Delta['tone'] = 'neutral'
  if (resolved && direction !== 'flat') {
    const before = distanceOutside(from.value, resolved.target)
    const after = distanceOutside(to.value, resolved.target)
    if (after < before) tone = 'better'
    else if (after > before) tone = 'worse'
  }
  return { amount, direction, tone, since: from.date }
}

/** Change from the previous result to the latest one. */
export function latestDelta(series: MetricSeries, resolved: ResolvedTarget | undefined): Delta | undefined {
  if (series.points.length < 2) return undefined
  const [previous, latest] = series.points.slice(-2)
  return deltaBetween(series, previous, latest, resolved)
}

/** Change across roughly the last `days` days, using the earliest reading in that window. */
export function windowDelta(
  series: MetricSeries,
  days: number,
  now: Date,
  resolved: ResolvedTarget | undefined,
): Delta | undefined {
  const inWindow = series.points.filter((p) => daysBetween(p.date, now) <= days)
  if (inWindow.length < 2) return undefined
  return deltaBetween(series, inWindow[0], inWindow[inWindow.length - 1], resolved)
}

export function formatDelta(series: MetricSeries, delta: Delta): string {
  if (delta.direction === 'flat') return 'No change'
  const amount = fmtNumber(Math.abs(delta.amount), series.decimals)
  const unit = series.unit === 'lb' ? ' lb' : ''
  return `${delta.direction === 'up' ? 'Up' : 'Down'} ${amount}${unit}`
}
