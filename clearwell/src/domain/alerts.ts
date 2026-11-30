import { daysBetween, fmtDate, fmtSmartDate, relativeDay, spanOfDays } from '../lib/dates'
import { plural } from '../lib/format'
import type { DayAdherence, MedView } from './meds'
import { formatDelta, formatPoint, sentenceName, unitSuffix } from './metrics'
import type { RoutineStatus } from './routines'
import type { MetricView, Topic } from './topics'
import type { Appointment, UserData } from './types'

/**
 * Alerts are worked out from the data each time, never stored. That keeps
 * them honest: when the underlying number changes, the alert changes with it.
 *
 * Three tones, because a patient's inbox shouldn't only be bad news:
 *   do    – something to act on
 *   know  – worth knowing, no action needed right now
 *   good  – something that went well
 */

export type AlertTone = 'do' | 'know' | 'good'
export type AlertKind = 'result' | 'refill' | 'routine' | 'visit' | 'tracking' | 'progress'

export interface Alert {
  id: string
  kind: AlertKind
  tone: AlertTone
  title: string
  body: string
  /** In-app route to open. */
  to: string
  action: string
  /** Sort key within a tone: smaller comes first. */
  rank: number
}

export interface AlertInput {
  now: Date
  topics: Topic[]
  labs: MetricView[]
  meds: MedView[]
  prevention: RoutineStatus[]
  appointments: Appointment[]
  week: DayAdherence[]
  user: UserData
}

function resultAlerts(input: AlertInput): Alert[] {
  const { now, topics, labs } = input
  const out: Alert[] = []
  const seen = new Set<string>()

  const add = (view: MetricView, topic: Topic | undefined, primary: boolean) => {
    const { series, current, assessment, resolved, targetText, delta, stale } = view
    if (!current || stale || seen.has(series.id)) return
    seen.add(series.id)
    const name = sentenceName(series)
    const value = `${formatPoint(series, current)}${unitSuffix(series.unit)}`
    const where = resolved?.basis === 'goal' ? `your goal of ${targetText}` : `the usual range of ${targetText}`
    const to = series.group === 'vitals' || series.group === 'activity' ? `/track/${series.id}` : `/labs/${series.id}`
    const id = `result:${series.id}:${current.date.slice(0, 10)}`
    const improving = delta?.tone === 'better'
    const trend = delta && delta.tone !== 'neutral' && current.basis === 'latest'
      ? ` ${formatDelta(series, delta)} since ${fmtSmartDate(delta.since, now)}.`
      : ''

    if (assessment.level === 'urgent' || assessment.level === 'attention') {
      out.push({
        id,
        kind: 'result',
        tone: 'do',
        title: `${name} is ${assessment.label.toLowerCase()}`,
        body: `${value}, compared with ${where}.${trend} Worth raising with your care team.`,
        to,
        action: 'See the trend',
        rank: assessment.level === 'urgent' ? 0 : 20,
      })
    } else if (assessment.level === 'watch' && topic) {
      out.push({
        id,
        kind: 'result',
        tone: improving ? 'good' : 'know',
        title: improving ? `${name} is heading the right way` : `${name} is ${assessment.label.toLowerCase()}`,
        body: `${value} — ${assessment.label.toLowerCase()}; ${resolved?.basis === 'goal' ? 'your goal is' : 'the usual range is'} ${targetText}.${trend}`,
        to,
        action: 'See the trend',
        rank: 30,
      })
    } else if (assessment.level === 'good' && topic && primary && view.resolved?.basis === 'goal') {
      // Celebrate a number that has just reached goal, or held it.
      const previous = series.points[series.points.length - 2]
      const reachedGoal = delta?.tone === 'better'
      if (current.basis === 'average') {
        out.push({
          id: `progress:${series.id}:${current.date.slice(0, 10)}`,
          kind: 'progress',
          tone: 'good',
          title: `${name} is at goal`,
          body: `Your 7-day home average is ${value}, ${targetText ? `within your goal of ${targetText}` : 'at goal'}.`,
          to,
          action: 'See your readings',
          rank: 40,
        })
      } else if (previous) {
        out.push({
          id: `progress:${series.id}:${current.date.slice(0, 10)}`,
          kind: 'progress',
          tone: 'good',
          title: reachedGoal ? `${name} has reached your goal` : `${name} is holding at goal`,
          body: `${value} on ${fmtSmartDate(current.date, now)} — your goal is ${targetText}.`,
          to,
          action: 'See the trend',
          rank: 45,
        })
      }
    }
  }

  // Numbers tied to something the person is managing come first…
  for (const topic of topics) for (const m of topic.metrics) if (m.primary || m.resolved?.basis === 'goal') add(m, topic, m.primary)
  // …then anything else in the latest results that is clearly outside its range.
  for (const view of labs) if (view.assessment.level === 'attention' || view.assessment.level === 'urgent') add(view, undefined, false)
  return out
}

function refillAlerts({ meds }: AlertInput): Alert[] {
  const out: Alert[] = []
  for (const med of meds) {
    const supply = med.supply
    if (!supply || supply.daysLeft > 7) continue
    const noRefills = supply.refillsLeft === 0
    const left = supply.daysLeft <= 0 ? 'may have run out' : `about ${plural(supply.daysLeft, 'day')} left`
    out.push({
      id: `refill:${med.id}:${supply.lastFilled.slice(0, 10)}`,
      kind: 'refill',
      tone: 'do',
      title: `Time to refill ${med.brand ?? med.name.toLowerCase()}`,
      body: `You have ${left}${supply.daysLeft > 0 ? `, running out ${fmtDate(supply.runsOut, 'dayMonth')}` : ''}. ${
        noRefills ? 'No refills remain — your prescriber will need to renew it.' : supply.refillsLeft !== undefined ? `${plural(supply.refillsLeft, 'refill')} remaining.` : ''
      }`.trim(),
      to: `/meds/${med.id}`,
      action: 'View medicine',
      rank: 10 + Math.max(supply.daysLeft, 0),
    })
  }
  return out
}

function routineAlerts({ topics, prevention, now }: AlertInput): Alert[] {
  const out: Alert[] = []
  const all = [...topics.flatMap((t) => t.routines.map((r) => ({ r, topic: t as Topic | undefined }))), ...prevention.map((r) => ({ r, topic: undefined }))]
  for (const { r, topic } of all) {
    const to = topic ? `/health/${topic.id}` : '/health/prevention'
    if (r.state === 'overdue' && r.due) {
      out.push({
        id: `routine:${r.id}:${r.due}`,
        kind: 'routine',
        tone: 'do',
        title: `${r.def.label} is overdue`,
        body: `Last done ${fmtSmartDate(r.lastDone!, now)} — it was due ${spanOfDays(daysBetween(r.due, now))} ago. ${r.def.why}`,
        to,
        action: 'Details',
        rank: 25,
      })
    } else if (r.state === 'due-soon') {
      const series = r.dosesNeeded && r.dosesDone !== undefined && r.dosesDone < r.dosesNeeded
      out.push({
        id: `routine:${r.id}:${r.due ?? 'series'}`,
        kind: 'routine',
        tone: 'know',
        title: series ? `${r.def.label}: next dose` : `${r.def.label} is coming due`,
        body: series
          ? `You’ve had ${r.dosesDone} of ${r.dosesNeeded} doses. ${r.def.why}`
          : `Due ${relativeDay(r.due!, now)}. ${r.def.why}`,
        to,
        action: 'Details',
        rank: 50,
      })
    }
  }
  return out
}

function visitAlerts({ appointments, now, user }: AlertInput): Alert[] {
  const out: Alert[] = []
  const upcoming = appointments
    .filter((a) => a.status !== 'cancelled' && a.status !== 'done' && daysBetween(now, a.start) >= 0)
    .sort((a, b) => a.start.localeCompare(b.start))
  const next = upcoming[0]
  if (next && daysBetween(now, next.start) <= 30) {
    const questions = user.questions.length
    out.push({
      id: `visit:${next.id}`,
      kind: 'visit',
      tone: 'know',
      title: `${next.title} ${relativeDay(next.start, now)}`,
      body: `${fmtDate(next.start, 'dayMonth')} at ${fmtDate(next.start, 'time')}${next.practitioner ? ` with ${next.practitioner}` : ''}. ${
        questions > 0 ? `You have ${plural(questions, 'question')} saved to bring.` : 'Add questions as you think of them so they’re ready on the day.'
      }`,
      to: '/visit',
      action: 'Get ready',
      rank: 60,
    })
  }
  return out
}

function trackingAlerts({ topics, now }: AlertInput): Alert[] {
  const out: Alert[] = []
  const bpTopic = topics.find((t) => t.trackers.includes('bp'))
  if (bpTopic) {
    const bp = bpTopic.metrics.find((m) => m.series.id === 'bp')
    const lastHome = bp?.series.points.filter((p) => p.origin === 'home').pop()
    if (!lastHome || daysBetween(lastHome.date, now) > 7) {
      out.push({
        id: `tracking:bp:${lastHome?.date.slice(0, 10) ?? 'none'}`,
        kind: 'tracking',
        tone: 'know',
        title: 'Check your blood pressure at home',
        body: lastHome
          ? `Your last home reading was ${relativeDay(lastHome.date, now)}. A few readings a week show how your treatment is really working.`
          : 'Home readings show how your treatment is working between visits. A few a week is plenty.',
        to: '/track/bp',
        action: 'Add a reading',
        rank: 70,
      })
    }
  }
  return out
}

function streakAlerts({ week }: AlertInput): Alert[] {
  const scheduled = week.filter((d) => d.scheduled > 0)
  const past = scheduled.slice(0, -1) // today is still in progress
  if (past.length >= 6 && past.every((d) => d.taken === d.scheduled)) {
    return [
      {
        id: `progress:streak:${past[past.length - 1].date}`,
        kind: 'progress',
        tone: 'good',
        title: 'Every dose taken this past week',
        body: `You haven’t missed a medicine in ${past.length} days. That consistency is what makes them work.`,
        to: '/meds',
        action: 'View medicines',
        rank: 80,
      },
    ]
  }
  return []
}

const TONE_ORDER: Record<AlertTone, number> = { do: 0, know: 1, good: 2 }

export function buildAlerts(input: AlertInput): { open: Alert[]; dismissed: Alert[] } {
  const all = [
    ...resultAlerts(input),
    ...refillAlerts(input),
    ...routineAlerts(input),
    ...visitAlerts(input),
    ...trackingAlerts(input),
    ...streakAlerts(input),
  ].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone] || a.rank - b.rank)
  return {
    open: all.filter((a) => !(a.id in input.user.dismissed)),
    dismissed: all.filter((a) => a.id in input.user.dismissed),
  }
}
