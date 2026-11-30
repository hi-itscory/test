import { ageOn, daysBetween, parseDate } from '../lib/dates'
import { capitalize } from '../lib/format'
import { LAB_GROUPS, METRICS, type Group } from '../knowledge/metrics'
import { PREVENTION } from '../knowledge/prevention'
import { buildAlerts, type Alert } from './alerts'
import { adherence, buildMeds, dosesOn, mergeDoseLogs, type DayAdherence, type Dose, type DoseLog, type MedView } from './meds'
import { buildSeries, type GoalRef, type MetricSeries } from './metrics'
import { evaluateRoutine, type RoutineStatus } from './routines'
import { buildTopics, goalsFor, viewMetric, type MetricView, type Topic } from './topics'
import { TRACKERS, type TrackerDef } from './trackers'
import type { Allergy, Appointment, HealthRecord, Immunization, Level, Patient, TrackEntry, UserData } from './types'

/**
 * Everything the screens need, derived in one pass from the record plus the
 * patient's own entries. Pure: same inputs, same model.
 */

export interface LabGroup {
  group: Group
  items: MetricView[]
}

export interface TrackerView {
  def: TrackerDef
  view?: MetricView
}

export interface Annotation {
  date: string
  label: string
}

export interface HealthModel {
  now: Date
  patient: Patient | null
  age?: number
  record: HealthRecord
  views: Map<string, MetricView>
  goals: Map<string, GoalRef>
  labGroups: LabGroup[]
  labs: MetricView[]
  /** Date of the most recent lab result. */
  latestLabDate?: string
  labCounts: Record<Level, number>
  topics: Topic[]
  pastTopics: Topic[]
  meds: MedView[]
  pastMeds: MedView[]
  doseLog: DoseLog
  today: Dose[]
  week: DayAdherence[]
  prevention: RoutineStatus[]
  trackers: TrackerView[]
  alerts: Alert[]
  dismissedAlerts: Alert[]
  upcoming: Appointment[]
  allergies: Allergy[]
  immunizations: Immunization[]
  annotations: (metricId: string) => Annotation[]
}

export interface SampleExtras {
  entries: TrackEntry[]
  doses: (meds: MedView[]) => DoseLog
}

const METRIC_ORDER = new Map(METRICS.map((m, i) => [m.id, i]))

function order(series: MetricSeries): number {
  return METRIC_ORDER.get(series.id) ?? 999
}

function medAnnotations(all: MedView[], metricId: string): Annotation[] {
  const relevant = all
    .filter((m) => m.since && m.def?.affects?.includes(metricId))
    .sort((a, b) => a.since!.localeCompare(b.since!))
  const seen = new Set<string>()
  const out: Annotation[] = []
  for (const med of relevant) {
    const first = !seen.has(med.name)
    seen.add(med.name)
    const label = med.brand ?? med.name.toLowerCase()
    out.push({ date: med.since!, label: first ? `Started ${label}` : `${capitalize(label)} ${med.strength ?? 'changed'}` })
  }
  return out
}

export function buildModel(record: HealthRecord, user: UserData, now: Date, sample?: SampleExtras): HealthModel {
  const sex = record.patient?.sex
  const entries = [...(sample?.entries ?? []), ...user.entries]
  const series = buildSeries(record, entries)

  const goals = goalsFor(record.conditions)
  for (const tracker of TRACKERS) {
    if (tracker.defaultGoal && !goals.has(tracker.metric)) {
      goals.set(tracker.metric, { ...tracker.defaultGoal, topicId: 'habits', topicName: 'Daily habits' })
    }
  }

  const views = new Map<string, MetricView>()
  for (const s of series.values()) views.set(s.id, viewMetric(s, goals, sex, now))

  const { active: meds, past: pastMeds } = buildMeds(record.medications, now)
  const doseLog = mergeDoseLogs(sample?.doses(meds) ?? {}, user.doses)

  const routineCtx = { record, series, user, now }
  const { active: topics, past: pastTopics } = buildTopics(record.conditions, { ...routineCtx, goals, sex, meds })
  const topicIds = new Set(topics.map((t) => t.id))
  for (const med of [...meds, ...pastMeds]) {
    med.topicIds = (med.def?.treats ?? []).filter((id) => topicIds.has(id))
  }

  const labViews = [...views.values()].filter(
    (v) => v.series.group !== 'vitals' && v.series.group !== 'activity' && (v.series.points.length > 0 || v.series.textResults.length > 0),
  )
  const labGroups: LabGroup[] = LAB_GROUPS.map((group) => ({
    group,
    items: labViews.filter((v) => v.series.group === group.id).sort((a, b) => order(a.series) - order(b.series) || a.series.name.localeCompare(b.series.name)),
  })).filter((g) => g.items.length > 0)

  const labDates = labViews.map((v) => v.current?.date).filter((d): d is string => !!d)
  const latestLabDate = labDates.sort((a, b) => parseDate(b).getTime() - parseDate(a).getTime())[0]
  const labCounts: Record<Level, number> = { good: 0, watch: 0, attention: 0, urgent: 0, neutral: 0 }
  for (const v of labViews) if (v.current) labCounts[v.assessment.level] += 1

  const age = record.patient?.birthDate ? ageOn(record.patient.birthDate, now) : undefined
  const prevention =
    age === undefined
      ? []
      : PREVENTION.filter((p) => p.applies({ age, sex: sex ?? 'unknown' })).map((p) => evaluateRoutine(p, routineCtx))

  const today = dosesOn(meds, now, doseLog)
  const week = adherence(meds, doseLog, now, 7)

  const upcoming = record.appointments
    .filter((a) => a.status !== 'cancelled' && a.status !== 'done' && daysBetween(now, a.start) >= 0)
    .sort((a, b) => a.start.localeCompare(b.start))

  const { open, dismissed } = buildAlerts({
    now,
    topics,
    labs: labViews,
    meds,
    prevention,
    appointments: record.appointments,
    week,
    user,
  })

  const linkedTrackers = new Set(topics.flatMap((t) => t.trackers))
  const trackers: TrackerView[] = TRACKERS.map((def) => ({ def, view: views.get(def.metric) })).sort(
    (a, b) => Number(linkedTrackers.has(b.def.id)) - Number(linkedTrackers.has(a.def.id)),
  )

  const allMeds = [...meds, ...pastMeds]

  return {
    now,
    patient: record.patient,
    age,
    record,
    views,
    goals,
    labGroups,
    labs: labViews,
    latestLabDate,
    labCounts,
    topics,
    pastTopics,
    meds,
    pastMeds,
    doseLog,
    today,
    week,
    prevention,
    trackers,
    alerts: open,
    dismissedAlerts: dismissed,
    upcoming,
    allergies: record.allergies,
    immunizations: [...record.immunizations].sort((a, b) => b.date.localeCompare(a.date)),
    annotations: (metricId) => medAnnotations(allMeds, metricId),
  }
}
