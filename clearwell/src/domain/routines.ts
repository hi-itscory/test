import { addMonths, daysBetween, isoDate, parseDate } from '../lib/dates'
import type { CodeRef, RoutineDef, RoutineOption } from '../knowledge/topics'
import type { MetricSeries } from './metrics'
import type { Coding, HealthRecord, UserData } from './types'

/**
 * Routine care: check-ups, screenings and vaccines that come around on a
 * schedule. Each is looked up in the record; the patient can also say
 * "I had this done" for care that happened somewhere the record doesn't reach.
 */

export interface RoutineStatus {
  id: string
  def: RoutineDef
  state: 'done' | 'due-soon' | 'overdue' | 'no-record'
  lastDone?: string
  /** What was found, e.g. "Colonoscopy". */
  lastNote?: string
  doneBy?: 'record' | 'you'
  due?: string
  dosesDone?: number
  dosesNeeded?: number
  topicId?: string
}

const SYSTEM_PATTERNS: Record<CodeRef['system'], RegExp> = {
  snomed: /snomed/i,
  cpt: /cpt|ama-assn/i,
  loinc: /loinc/i,
  cvx: /cvx/i,
  icd10: /icd-?10/i,
}

function matches(item: { codings: Coding[]; text: string }, option: RoutineOption): boolean {
  for (const ref of option.codes ?? []) {
    if (item.codings.some((c) => c.code === ref.code && (!c.system || SYSTEM_PATTERNS[ref.system].test(c.system)))) return true
  }
  return option.pattern ? option.pattern.test(item.text) : false
}

const DUE_SOON_DAYS = 60

export interface RoutineContext {
  record: HealthRecord
  series: Map<string, MetricSeries>
  user: UserData
  now: Date
}

function datesFor(option: RoutineOption, ctx: RoutineContext): string[] {
  if (option.metric) {
    const series = ctx.series.get(option.metric)
    return series ? series.points.map((p) => p.date) : []
  }
  const pool = [...ctx.record.events, ...ctx.record.immunizations, ...ctx.record.observations]
  return pool.filter((item) => matches(item, option)).map((item) => item.date)
}

function latest(dates: string[]): string | undefined {
  return dates.reduce<string | undefined>((best, d) => (!best || parseDate(d) > parseDate(best) ? d : best), undefined)
}

export function evaluateRoutine(def: RoutineDef, ctx: RoutineContext, topicId?: string): RoutineStatus {
  const base = { id: def.id, def, topicId }
  const selfReported = ctx.user.routineDone[def.id]

  if (def.once) {
    const option = def.options[0]
    const needed = option.doses ?? 1
    const days = new Set(datesFor(option, ctx).map((d) => d.slice(0, 10)))
    const done = selfReported ? needed : days.size
    const lastDone = selfReported ?? latest([...days])
    if (done >= needed) {
      return { ...base, state: 'done', lastDone, doneBy: selfReported ? 'you' : 'record', dosesDone: needed, dosesNeeded: needed }
    }
    if (done > 0) return { ...base, state: 'due-soon', lastDone, doneBy: 'record', dosesDone: done, dosesNeeded: needed }
    return { ...base, state: 'no-record', dosesDone: 0, dosesNeeded: needed }
  }

  // Each option is a different way to satisfy the routine; keep whichever lasts longest.
  let best: { last: string; due: Date; note?: string; by: 'record' | 'you' } | undefined
  for (const option of def.options) {
    const last = latest(datesFor(option, ctx))
    if (!last) continue
    const due = addMonths(parseDate(last), option.everyMonths)
    if (!best || due > best.due) best = { last, due, note: option.note, by: 'record' }
  }
  if (selfReported) {
    const due = addMonths(parseDate(selfReported), def.options[0].everyMonths)
    if (!best || due > best.due) best = { last: selfReported, due, by: 'you' }
  }
  if (!best) return { ...base, state: 'no-record' }

  const daysLeft = daysBetween(ctx.now, best.due)
  const state = daysLeft < 0 ? 'overdue' : daysLeft <= DUE_SOON_DAYS ? 'due-soon' : 'done'
  return { ...base, state, lastDone: best.last, lastNote: best.note, doneBy: best.by, due: isoDate(best.due) }
}
