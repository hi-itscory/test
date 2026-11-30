import { addDays, daysBetween, isoDate, parseDate, startOfDay } from '../lib/dates'
import { capitalize } from '../lib/format'
import { findMedDef, type MedDef } from '../knowledge/medications'
import type { Medication, UserData } from './types'

export type Slot = 'morning' | 'midday' | 'evening' | 'bedtime'

export const SLOTS: Slot[] = ['morning', 'midday', 'evening', 'bedtime']
export const SLOT_LABEL: Record<Slot, string> = {
  morning: 'Morning',
  midday: 'Midday',
  evening: 'Evening',
  bedtime: 'Bedtime',
}
/** Hour after which a slot counts as "should have happened by now". */
export const SLOT_HOUR: Record<Slot, number> = { morning: 10, midday: 14, evening: 20, bedtime: 23 }

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEKDAY_CODES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

export interface Schedule {
  kind: 'daily' | 'weekly' | 'as-needed' | 'other'
  slots: Slot[]
  /** 0 = Sunday. Only for weekly medicines. */
  weekday?: number
}

export interface MedView {
  id: string
  med: Medication
  def?: MedDef
  /** The name to show: the brand when the record gives one, otherwise the generic name. */
  title: string
  /** Generic name. */
  name: string
  brand?: string
  strength?: string
  form?: string
  purpose: string
  /** Filled in once the patient's topics are known. */
  topicIds: string[]
  schedule: Schedule
  scheduleText: string
  active: boolean
  since?: string
  ended?: string
  supply?: {
    daysLeft: number
    daysSupply: number
    lastFilled: string
    runsOut: string
    refillsLeft?: number
  }
}

/* ------------------------------------------------------------------ */
/* Names                                                                */
/* ------------------------------------------------------------------ */

const SALTS = /\b(hydrochloride|hcl|sodium|potassium|calcium|succinate|tartrate|besylate|maleate|mesylate|acetate|sulfate)\b/gi
const FORMS = /tablet|capsule|pen injector|injection|injector|inhaler|nasal spray|spray|cream|ointment|solution|suspension|patch|drops/i

export interface ParsedName {
  name: string
  brand?: string
  strength?: string
  form?: string
}

function tidyStrength(amount: string, unit: string): string {
  const value = Number(amount.replace(/,/g, ''))
  const u = unit.toLowerCase()
  if (u === 'mg' && value > 0 && value < 0.5) return `${Math.round(value * 1000)} mcg`
  if (u === 'unt' || u === 'unit' || u === 'units' || u === 'iu') return `${value.toLocaleString('en-US')} units`
  return `${value.toLocaleString('en-US', { useGrouping: false })} ${u}`
}

/** "metFORMIN HCl 1,000 MG Oral Tablet [Glucophage]" → Metformin · 1000 mg · tablet · Glucophage */
export function parseMedName(text: string): ParsedName {
  let rest = text.trim()
  let brand: string | undefined
  let alias: string | undefined
  const bracket = /\[([^\]]+)\]/.exec(rest)
  if (bracket) {
    brand = capitalize(bracket[1].trim().toLowerCase())
    rest = rest.replace(bracket[0], ' ')
  }
  // "(GLUCOPHAGE)" is a brand; "(vitamin D3)" is the everyday name.
  const paren = /\(([^)]{3,})\)/.exec(rest)
  if (paren) {
    if (/vitamin/i.test(paren[1])) alias = capitalize(paren[1].trim())
    else if (!brand && /^[A-Z]/.test(paren[1])) brand = capitalize(paren[1].trim().toLowerCase())
    rest = rest.replace(paren[0], ' ')
  }
  rest = rest.replace(/^\s*\d+\s?(hr|hour)\s+/i, '')

  const strengthMatch = /(\d[\d,.]*)\s?(mcg|mg|g|units?|unt|iu|meq|%)(\s?\/\s?(ml|dose|actuation|hr))?/i.exec(rest)
  const strength = strengthMatch
    ? tidyStrength(strengthMatch[1], strengthMatch[2]) + (strengthMatch[4] ? `/${strengthMatch[4].toLowerCase()}` : '')
    : undefined

  const beforeNumber = rest.split(/\d/)[0]
  const cleaned = beforeNumber.replace(SALTS, ' ').replace(/\s+/g, ' ').trim()
  const name = alias ?? (cleaned ? capitalize(cleaned.toLowerCase()) : capitalize(rest.trim().split(' ')[0]?.toLowerCase() || text))

  const form = FORMS.exec(rest)?.[0].toLowerCase()
  return { name, brand, strength, form }
}

/* ------------------------------------------------------------------ */
/* Schedules                                                            */
/* ------------------------------------------------------------------ */

function slotForWhen(code: string): Slot | undefined {
  const c = code.toUpperCase()
  if (c.startsWith('MORN') || c === 'WAKE' || c === 'ACM' || c === 'CM' || c === 'PCM') return 'morning'
  if (c === 'NOON' || c.startsWith('AFT') || c === 'ACD' || c === 'CD' || c === 'PCD') return 'midday'
  if (c.startsWith('EVE') || c === 'ACV' || c === 'CV' || c === 'PCV') return 'evening'
  if (c === 'NIGHT' || c === 'HS' || c === 'PHS') return 'bedtime'
  return undefined
}

function slotForTime(time: string): Slot {
  const hour = Number(time.slice(0, 2))
  if (hour < 11) return 'morning'
  if (hour < 16) return 'midday'
  if (hour < 21) return 'evening'
  return 'bedtime'
}

function defaultSlots(timesPerDay: number): Slot[] {
  if (timesPerDay <= 1) return ['morning']
  if (timesPerDay === 2) return ['morning', 'evening']
  if (timesPerDay === 3) return ['morning', 'midday', 'evening']
  return ['morning', 'midday', 'evening', 'bedtime']
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)]
}

export function scheduleOf(med: Medication): Schedule {
  const t = med.timing
  const text = (med.dosageText ?? '').toLowerCase()
  if (t?.asNeeded || /as needed|\bprn\b|when needed/.test(text)) return { kind: 'as-needed', slots: [] }

  const named = unique([
    ...(t?.when ?? []).map(slotForWhen).filter((s): s is Slot => s !== undefined),
    ...(t?.timeOfDay ?? []).map(slotForTime),
  ]).sort((a, b) => SLOTS.indexOf(a) - SLOTS.indexOf(b))

  const unit = t?.periodUnit
  const period = t?.period ?? 1
  const frequency = t?.frequency ?? 1

  if (unit === 'wk' && period === 1 && frequency === 1) {
    const coded = t?.dayOfWeek?.[0] ? WEEKDAY_CODES.indexOf(t.dayOfWeek[0].toLowerCase()) : -1
    const weekday = coded >= 0 ? coded : med.start ? parseDate(med.start).getDay() : 0
    return { kind: 'weekly', slots: named.length ? [named[0]] : ['morning'], weekday }
  }
  if (unit === 'd' && period === 1) {
    return { kind: 'daily', slots: named.length >= frequency ? named : defaultSlots(frequency) }
  }
  if (unit === 'h' && period > 0 && 24 % period === 0) {
    return { kind: 'daily', slots: defaultSlots((24 / period) * frequency) }
  }
  if (unit) return { kind: 'other', slots: [] }

  // No structured timing: read the instructions.
  if (/once (a|per) week|weekly/.test(text)) {
    return { kind: 'weekly', slots: ['morning'], weekday: med.start ? parseDate(med.start).getDay() : 0 }
  }
  if (/(four times|4 times|\bqid\b)/.test(text)) return { kind: 'daily', slots: defaultSlots(4) }
  if (/(three times|3 times|\btid\b)/.test(text)) return { kind: 'daily', slots: defaultSlots(3) }
  if (/(twice|two times|2 times|\bbid\b)/.test(text)) return { kind: 'daily', slots: defaultSlots(2) }
  if (/bedtime|at night|nightly|\bqhs\b/.test(text)) return { kind: 'daily', slots: ['bedtime'] }
  if (/evening/.test(text)) return { kind: 'daily', slots: ['evening'] }
  if (/daily|every day|once a day|every morning|\bqd\b/.test(text)) return { kind: 'daily', slots: ['morning'] }
  if (named.length) return { kind: 'daily', slots: named }
  return { kind: 'other', slots: [] }
}

const TIMES_WORD = ['', 'Once', 'Twice', '3 times', '4 times']

export function describeSchedule(schedule: Schedule): string {
  switch (schedule.kind) {
    case 'as-needed':
      return 'Only when needed'
    case 'weekly':
      return `Once a week · ${WEEKDAYS[schedule.weekday ?? 0]}s`
    case 'daily': {
      const slots = schedule.slots.map((s) => SLOT_LABEL[s].toLowerCase())
      return `${TIMES_WORD[slots.length] ?? `${slots.length} times`} a day · ${slots.join(', ')}`
    }
    default:
      return 'As directed'
  }
}

/* ------------------------------------------------------------------ */
/* Building the medicine list                                           */
/* ------------------------------------------------------------------ */

function supplyOf(med: Medication, now: Date): MedView['supply'] {
  if (!med.lastFilled || !med.daysSupply) return undefined
  const daysLeft = med.daysSupply - daysBetween(med.lastFilled, now)
  return {
    daysLeft,
    daysSupply: med.daysSupply,
    lastFilled: med.lastFilled,
    runsOut: isoDate(addDays(parseDate(med.lastFilled), med.daysSupply)),
    refillsLeft: med.refillsAllowed,
  }
}

function toView(med: Medication, now: Date): MedView {
  const parsed = parseMedName(med.text)
  const def = findMedDef(med.text)
  const schedule = scheduleOf(med)
  const active = med.status === 'active' || (med.status === 'unknown' && !med.end)
  return {
    id: med.id,
    med,
    def,
    title: parsed.brand ?? parsed.name,
    name: parsed.name,
    brand: parsed.brand,
    strength: parsed.strength,
    form: parsed.form,
    purpose: def?.purpose ?? med.reason ?? '',
    topicIds: [],
    schedule,
    scheduleText: describeSchedule(schedule),
    active,
    since: med.start,
    ended: med.end,
    supply: active ? supplyOf(med, now) : undefined,
  }
}

function sameMedicine(a: MedView, b: MedView): boolean {
  return a.name.toLowerCase() === b.name.toLowerCase() && (a.strength ?? '') === (b.strength ?? '')
}

/**
 * Records often hold one prescription per renewal. Collapse renewals of the
 * same medicine and strength into a single entry, keeping the newest order
 * and the earliest start date.
 */
export function buildMeds(medications: Medication[], now: Date): { active: MedView[]; past: MedView[] } {
  const views = medications
    .map((m) => toView(m, now))
    .sort((a, b) => (b.since ?? '').localeCompare(a.since ?? ''))

  const collapse = (list: MedView[]): MedView[] => {
    const out: MedView[] = []
    for (const view of list) {
      const existing = out.find((v) => sameMedicine(v, view))
      if (!existing) {
        out.push(view)
        continue
      }
      if (view.since && (!existing.since || view.since < existing.since)) existing.since = view.since
      existing.supply ??= view.supply
    }
    return out
  }

  const active = collapse(views.filter((v) => v.active))
  const past = collapse(views.filter((v) => !v.active)).filter((p) => !active.some((a) => sameMedicine(a, p)))
  active.sort((a, b) => a.title.localeCompare(b.title))
  past.sort((a, b) => (b.ended ?? b.since ?? '').localeCompare(a.ended ?? a.since ?? ''))
  return { active, past }
}

/* ------------------------------------------------------------------ */
/* Doses                                                                */
/* ------------------------------------------------------------------ */

export function doseKey(medId: string, date: Date, slot: Slot): string {
  return `${medId}|${isoDate(date)}|${slot}`
}

/** Which doses of this medicine fall on the given day. */
export function slotsOn(med: MedView, date: Date): Slot[] {
  if (!med.active) return []
  if (med.since && startOfDay(parseDate(med.since)) > startOfDay(date)) return []
  if (med.schedule.kind === 'daily') return med.schedule.slots
  if (med.schedule.kind === 'weekly') return date.getDay() === med.schedule.weekday ? med.schedule.slots : []
  return []
}

export interface Dose {
  key: string
  med: MedView
  slot: Slot
  taken: boolean
  takenAt?: string
}

export type DoseLog = Record<string, string | false>

export function isTaken(log: DoseLog, key: string): string | false {
  return log[key] ?? false
}

export function dosesOn(meds: MedView[], date: Date, log: DoseLog): Dose[] {
  const doses: Dose[] = []
  for (const med of meds) {
    for (const slot of slotsOn(med, date)) {
      const key = doseKey(med.id, date, slot)
      const at = isTaken(log, key)
      doses.push({ key, med, slot, taken: at !== false, takenAt: at || undefined })
    }
  }
  return doses.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.med.title.localeCompare(b.med.title))
}

export interface DayAdherence {
  date: string
  scheduled: number
  taken: number
}

/** Doses taken on each of the last `days` days, oldest first. */
export function adherence(meds: MedView[], log: DoseLog, now: Date, days: number): DayAdherence[] {
  const out: DayAdherence[] = []
  for (let back = days - 1; back >= 0; back--) {
    const date = addDays(startOfDay(now), -back)
    const doses = dosesOn(meds, date, log)
    out.push({ date: isoDate(date), scheduled: doses.length, taken: doses.filter((d) => d.taken).length })
  }
  return out
}

/** Merge the built-in sample dose history under what the patient has ticked themselves. */
export function mergeDoseLogs(sample: DoseLog, user: UserData['doses']): DoseLog {
  return { ...sample, ...user }
}
