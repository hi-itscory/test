/**
 * The app's own, patient-facing data model.
 *
 * Records arrive as FHIR (see ../fhir) and are flattened into the plain shapes
 * below. Everything the screens show is derived from these plus the patient's
 * own entries (UserData).
 */

export interface Coding {
  system?: string
  code?: string
  display?: string
}

export type Sex = 'female' | 'male' | 'other' | 'unknown'

export interface Patient {
  id: string
  name: string
  givenName: string
  birthDate?: string
  sex: Sex
}

export interface Condition {
  id: string
  sourceId: string
  codings: Coding[]
  text: string
  clinicalStatus: 'active' | 'resolved' | 'unknown'
  category: 'problem-list' | 'encounter' | 'health-concern' | 'unknown'
  onset?: string
  abated?: string
  recorded?: string
}

export interface ObservationComponent {
  codings: Coding[]
  text: string
  value?: number
  unit?: string
}

export interface Observation {
  id: string
  sourceId: string
  codings: Coding[]
  text: string
  category: 'laboratory' | 'vital-signs' | 'other'
  date: string
  value?: number
  unit?: string
  valueText?: string
  refLow?: number
  refHigh?: number
  refText?: string
  /** HL7 interpretation code as sent by the lab: N, H, L, HH, LL, A, AA … */
  interpretation?: string
  components?: ObservationComponent[]
}

export interface MedicationTiming {
  frequency?: number
  period?: number
  periodUnit?: string
  when?: string[]
  timeOfDay?: string[]
  dayOfWeek?: string[]
  asNeeded?: boolean
}

export interface Medication {
  id: string
  sourceId: string
  codings: Coding[]
  text: string
  status: 'active' | 'stopped' | 'completed' | 'unknown'
  /** True when the patient (not a prescriber) reported taking it. */
  selfReported: boolean
  start?: string
  end?: string
  dosageText?: string
  timing?: MedicationTiming
  prescriber?: string
  reason?: string
  daysSupply?: number
  quantity?: number
  refillsAllowed?: number
  lastFilled?: string
}

export interface Immunization {
  id: string
  sourceId: string
  codings: Coding[]
  text: string
  date: string
}

/** Something that was done: a procedure, screening test or imaging report. */
export interface CareEvent {
  id: string
  sourceId: string
  codings: Coding[]
  text: string
  date: string
}

export interface Appointment {
  id: string
  sourceId: string
  start: string
  end?: string
  title: string
  practitioner?: string
  location?: string
  status: 'booked' | 'cancelled' | 'done' | 'unknown'
  instructions?: string
}

export interface Allergy {
  id: string
  sourceId: string
  text: string
  reaction?: string
}

export interface HealthRecord {
  patient: Patient | null
  conditions: Condition[]
  observations: Observation[]
  medications: Medication[]
  immunizations: Immunization[]
  events: CareEvent[]
  appointments: Appointment[]
  allergies: Allergy[]
}

export function emptyRecord(): HealthRecord {
  return {
    patient: null,
    conditions: [],
    observations: [],
    medications: [],
    immunizations: [],
    events: [],
    appointments: [],
    allergies: [],
  }
}

export interface SourceMeta {
  id: string
  name: string
  kind: 'sample' | 'file' | 'portal'
  addedAt: string
  detail?: string
  counts: Record<string, number>
}

/* ------------------------------------------------------------------ */
/* What the patient adds themselves                                     */
/* ------------------------------------------------------------------ */

export type TrackerId = 'bp' | 'weight' | 'glucose' | 'steps' | 'sleep'

export interface TrackEntry {
  id: string
  tracker: TrackerId
  /** ISO date-time of the reading. */
  date: string
  value: number
  value2?: number
  note?: string
}

export interface Question {
  id: string
  topicId?: string
  text: string
  createdAt: string
}

export interface UserData {
  entries: TrackEntry[]
  /** Dose log. Key = `${medId}|${YYYY-MM-DD}|${slot}`; value = time taken, or false if un-ticked. */
  doses: Record<string, string | false>
  /** Alert id → date dismissed. */
  dismissed: Record<string, string>
  /** Routine id → date the patient says it was done. */
  routineDone: Record<string, string>
  questions: Question[]
  showChartTerms: boolean
}

export function emptyUserData(): UserData {
  return { entries: [], doses: {}, dismissed: {}, routineDone: {}, questions: [], showChartTerms: true }
}

/* ------------------------------------------------------------------ */
/* Shared vocabulary for "how is this going?"                           */
/* ------------------------------------------------------------------ */

/**
 * good      – in range / at goal
 * watch     – a little outside; keep an eye on it
 * attention – clearly outside; worth acting on or asking about
 * urgent    – the lab marked it critical
 * neutral   – nothing to compare against
 */
export type Level = 'good' | 'watch' | 'attention' | 'urgent' | 'neutral'

export const LEVEL_ORDER: Record<Level, number> = { urgent: 0, attention: 1, watch: 2, good: 3, neutral: 4 }

export function worstLevel(levels: Level[]): Level {
  const ranked = levels.filter((l) => l !== 'neutral').sort((a, b) => LEVEL_ORDER[a] - LEVEL_ORDER[b])
  return ranked[0] ?? 'neutral'
}

/** A range to aim for. Bounds are inclusive unless marked exclusive ("under 7"). */
export interface Target {
  low?: number
  high?: number
  exclusiveHigh?: boolean
  /** For two-part readings (blood pressure): limit for the second number. */
  high2?: number
}
