import { daysBetween, fmtSmartDate, parseDate, spanOfDays } from '../lib/dates'
import { findTopicDef, tidyChartName, type TopicDef, type TopicIcon } from '../knowledge/topics'
import type { MedView } from './meds'
import {
  assess,
  currentValue,
  describeTarget,
  formatDelta,
  formatPoint,
  latestDelta,
  sentenceName,
  unitSuffix,
  resolveTarget,
  windowDelta,
  type Assessment,
  type Current,
  type Delta,
  type GoalRef,
  type MetricSeries,
  type ResolvedTarget,
} from './metrics'
import { evaluateRoutine, type RoutineContext, type RoutineStatus } from './routines'
import { LEVEL_ORDER, worstLevel, type Condition, type Level, type Sex, type TrackerId } from './types'

/**
 * Topics: the patient-centred replacement for the problem list.
 *
 * Each chart diagnosis becomes a topic that answers four questions:
 * what is it, how is it going, what am I doing about it, what's next.
 */

export interface MetricView {
  series: MetricSeries
  resolved?: ResolvedTarget
  current?: Current
  assessment: Assessment
  delta?: Delta
  /** Text for the target, e.g. "under 7%". */
  targetText?: string
  /** True when the latest value is too old to say how things are going now. */
  stale: boolean
}

export interface TopicMetric extends MetricView {
  primary: boolean
  goalNote?: string
}

export interface Topic {
  id: string
  def?: TopicDef
  name: string
  focus?: string
  about?: string
  icon: TopicIcon
  active: boolean
  /** The diagnosis exactly as written in the chart. */
  chartNames: string[]
  chartCodes: string[]
  since?: string
  ended?: string
  metrics: TopicMetric[]
  meds: MedView[]
  routines: RoutineStatus[]
  trackers: TrackerId[]
  level: Level
  statusLabel: string
  summary: string
}

const STALE_AFTER_DAYS = 540

export function viewMetric(
  series: MetricSeries,
  goals: Map<string, GoalRef>,
  sex: Sex | undefined,
  now: Date,
): MetricView {
  const resolved = resolveTarget(series, goals, sex)
  const current = currentValue(series, now)
  const assessment = assess(current, resolved)
  const stale = current ? daysBetween(current.date, now) > STALE_AFTER_DAYS : true
  return {
    series,
    resolved,
    current,
    assessment,
    delta: latestDelta(series, resolved),
    targetText: resolved ? describeTarget(resolved.target, series) : undefined,
    stale,
  }
}

function systemLabel(system: string | undefined): string {
  if (!system) return ''
  if (/snomed/i.test(system)) return 'SNOMED'
  if (/icd-?10/i.test(system)) return 'ICD-10'
  if (/icd-?9/i.test(system)) return 'ICD-9'
  return ''
}

const NOT_A_HEALTH_ISSUE = /\((finding|situation)\)\s*$/i

function pickConditions(conditions: Condition[]): Condition[] {
  const listed = conditions.filter((c) => c.category === 'problem-list' || c.category === 'health-concern')
  // Prefer the curated problem list; fall back to visit diagnoses when a source has no list.
  return listed.length > 0 ? listed : conditions
}

/** Collect the goals that apply to this person from their active conditions. */
export function goalsFor(conditions: Condition[]): Map<string, GoalRef> {
  const goals = new Map<string, GoalRef>()
  for (const c of pickConditions(conditions)) {
    if (c.clinicalStatus === 'resolved') continue
    const def = findTopicDef(c.codings, c.text)
    for (const m of def?.metrics ?? []) {
      if (!m.goal) continue
      const existing = goals.get(m.metric)
      // When two conditions set a goal for the same number, the stricter one applies.
      const stricter =
        !existing ||
        (m.goal.high !== undefined && existing.target.high !== undefined && m.goal.high < existing.target.high)
      if (stricter) goals.set(m.metric, { target: m.goal, note: m.goalNote, topicId: def!.id, topicName: def!.name })
    }
  }
  return goals
}

const STATUS_LABEL: Record<Level, string> = {
  urgent: 'Needs prompt attention',
  attention: 'Needs attention',
  watch: 'Keep an eye on it',
  good: 'On track',
  neutral: 'Tracking',
}

function summarize(topic: Pick<Topic, 'metrics' | 'since' | 'active' | 'ended'>, now: Date): string {
  if (!topic.active) {
    return topic.ended ? `Resolved ${fmtSmartDate(topic.ended, now)}` : 'No longer active'
  }
  const main = topic.metrics.find((m) => m.primary && m.current) ?? topic.metrics.find((m) => m.current)
  if (!main?.current) {
    return topic.since ? `In your chart since ${parseDate(topic.since).getFullYear()}` : 'In your chart'
  }
  const { series, current, assessment, resolved, targetText } = main
  const value = `${formatPoint(series, current)}${unitSuffix(series.unit)}`
  const name = sentenceName(series)
  const averaged = current.basis === 'average' ? ' on average this week' : ''

  if (!resolved) {
    const change = windowDelta(series, 365, now, undefined)
    if (change && change.direction !== 'flat') {
      return `${name} is ${value} — ${formatDelta(series, change).toLowerCase()} over the past ${spanOfDays(daysBetween(change.since, now))}.`
    }
    return `${name} is ${value}.`
  }
  const where = resolved.basis === 'goal' ? `your goal is ${targetText}` : `the usual range is ${targetText}`
  let text = `${name} is ${value}${averaged} — ${assessment.label.toLowerCase()}; ${where}.`
  const delta = main.delta
  if (current.basis === 'latest' && delta && delta.tone !== 'neutral') {
    text += ` ${formatDelta(series, delta)} since ${fmtSmartDate(delta.since, now)}.`
  }
  return text
}

export interface TopicContext extends RoutineContext {
  goals: Map<string, GoalRef>
  sex: Sex | undefined
  meds: MedView[]
}

export function buildTopics(conditions: Condition[], ctx: TopicContext): { active: Topic[]; past: Topic[] } {
  const groups = new Map<string, { def?: TopicDef; conditions: Condition[] }>()
  for (const c of pickConditions(conditions)) {
    const def = findTopicDef(c.codings, c.text)
    if (!def && NOT_A_HEALTH_ISSUE.test(c.text)) continue
    const key = def?.id ?? `c-${tidyChartName(c.text).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    const group = groups.get(key) ?? { def, conditions: [] }
    group.conditions.push(c)
    groups.set(key, group)
  }

  const topics: Topic[] = []
  for (const [id, { def, conditions: members }] of groups) {
    const active = members.some((c) => c.clinicalStatus !== 'resolved')
    const starts = members.map((c) => c.onset ?? c.recorded).filter((d): d is string => !!d).sort()
    const ends = members.map((c) => c.abated).filter((d): d is string => !!d).sort()

    const metrics: TopicMetric[] = []
    if (active) {
      for (const m of def?.metrics ?? []) {
        const series = ctx.series.get(m.metric)
        if (!series || series.points.length === 0) continue
        metrics.push({ ...viewMetric(series, ctx.goals, ctx.sex, ctx.now), primary: m.primary === true, goalNote: m.goalNote })
      }
    }
    const routines = active ? (def?.routines ?? []).map((r) => evaluateRoutine(r, ctx, id)) : []
    const meds = active && def ? ctx.meds.filter((med) => med.def?.treats.includes(def.id)) : []

    const counted = metrics.filter((m) => !m.stale && (m.primary || m.resolved?.basis === 'goal'))
    let level = worstLevel(counted.map((m) => m.assessment.level))
    if (routines.some((r) => r.state === 'overdue') && LEVEL_ORDER[level] > LEVEL_ORDER.watch) level = 'watch'

    const chartCodes = [
      ...new Set(
        members.flatMap((c) =>
          c.codings.filter((x) => x.code && systemLabel(x.system)).map((x) => `${systemLabel(x.system)} ${x.code}`),
        ),
      ),
    ]

    const topic: Topic = {
      id,
      def,
      name: def?.name ?? tidyChartName(members[0].text),
      focus: def?.focus,
      about: def?.about,
      icon: def?.icon ?? 'stethoscope',
      active,
      chartNames: [...new Set(members.map((c) => c.text))],
      chartCodes,
      since: starts[0],
      ended: active ? undefined : ends[ends.length - 1],
      metrics,
      meds,
      routines,
      trackers: def?.trackers ?? [],
      level,
      statusLabel: active ? (metrics.length === 0 && level === 'neutral' ? 'Nothing to track' : STATUS_LABEL[level]) : 'In the past',
      summary: '',
    }
    topic.summary = summarize(topic, ctx.now)
    topics.push(topic)
  }

  const active = topics
    .filter((t) => t.active)
    .sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.metrics.length - a.metrics.length || a.name.localeCompare(b.name))
  const past = topics.filter((t) => !t.active).sort((a, b) => (b.ended ?? b.since ?? '').localeCompare(a.ended ?? a.since ?? ''))
  return { active, past }
}
