import {
  emptyRecord,
  type Allergy,
  type Appointment,
  type CareEvent,
  type Coding,
  type Condition,
  type HealthRecord,
  type Immunization,
  type Medication,
  type Observation,
  type Patient,
  type Sex,
} from '../domain/types'
import type {
  FhirAllergyIntolerance,
  FhirAppointment,
  FhirBundle,
  FhirCodeableConcept,
  FhirCondition,
  FhirDiagnosticReport,
  FhirDosage,
  FhirImmunization,
  FhirMedication,
  FhirMedicationDispense,
  FhirMedicationRequest,
  FhirMedicationStatement,
  FhirObservation,
  FhirPatient,
  FhirProcedure,
  FhirReference,
  FhirResource,
} from './types'

/**
 * FHIR R4 → the app's plain model.
 *
 * This is the single doorway for outside data. Whether a record arrives from a
 * patient-portal connection (SMART on FHIR), an exported file or the built-in
 * sample, it is a FHIR Bundle and goes through here.
 */

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isResource(value: unknown): value is FhirResource {
  return isObject(value) && typeof value.resourceType === 'string'
}

/** Accepts a Bundle, a list of Bundles/resources, or a single resource. */
export function collectResources(input: unknown): FhirResource[] {
  const out: FhirResource[] = []
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit)
    } else if (isResource(value)) {
      if (value.resourceType === 'Bundle') {
        for (const entry of (value as FhirBundle).entry ?? []) visit(entry.resource)
      } else {
        out.push(value)
      }
    }
  }
  visit(input)
  return out
}

export class NotFhirError extends Error {}

/** Parse the text of an uploaded file into FHIR resources. Supports JSON and NDJSON. */
export function parseFhirText(text: string): FhirResource[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    const lines = text.split(/\r?\n/).filter((line) => line.trim())
    try {
      parsed = lines.map((line) => JSON.parse(line) as unknown)
    } catch {
      throw new NotFhirError('This file isn’t readable as a health record. Look for a FHIR export ending in .json.')
    }
  }
  const resources = collectResources(parsed)
  if (resources.length === 0) {
    throw new NotFhirError('No health records were found in this file. It needs to be a FHIR export (a “Bundle”).')
  }
  return resources
}

function codings(concept: FhirCodeableConcept | undefined): Coding[] {
  return (concept?.coding ?? []).map((c) => ({ system: c.system, code: c.code, display: c.display }))
}

function conceptText(concept: FhirCodeableConcept | undefined): string {
  return concept?.text ?? concept?.coding?.find((c) => c.display)?.display ?? ''
}

function firstCode(concept: FhirCodeableConcept | undefined): string {
  return concept?.coding?.find((c) => c.code)?.code ?? ''
}

const UNIT_ALIASES: Record<string, string> = {
  'mm[Hg]': 'mmHg',
  '[lb_av]': 'lb',
  lbs: 'lb',
  '[in_i]': 'in',
  '/min': 'bpm',
  '{beats}/min': 'bpm',
  'beats/minute': 'bpm',
  '10*3/uL': 'K/µL',
  'K/uL': 'K/µL',
  'x10E3/uL': 'K/µL',
  '10^3/uL': 'K/µL',
  'thou/uL': 'K/µL',
  '10*6/uL': 'M/µL',
  'M/uL': 'M/µL',
  'x10E6/uL': 'M/µL',
  'mL/min/{1.73_m2}': 'mL/min',
  'mL/min/1.73m2': 'mL/min',
  'mL/min/1.73': 'mL/min',
  'mL/min/1.73 m2': 'mL/min',
  'm[IU]/L': 'mIU/L',
  'u[IU]/mL': 'mIU/L',
  'uIU/mL': 'mIU/L',
  'mU/L': 'mIU/L',
  '[IU]/L': 'U/L',
  'IU/L': 'U/L',
  'kg/m2': 'kg/m²',
  '[degF]': '°F',
  Cel: '°C',
  '{score}': '',
  '1': '',
}

export function tidyUnit(unit: string | undefined): string {
  if (!unit) return ''
  return UNIT_ALIASES[unit] ?? unit
}

function mapPatient(r: FhirPatient): Patient {
  const names = r.name ?? []
  const name = names.find((n) => n.use === 'official') ?? names[0]
  const given = name?.given?.[0] ?? ''
  const full = name?.text ?? [name?.given?.join(' '), name?.family].filter(Boolean).join(' ')
  const sex: Sex = r.gender === 'female' || r.gender === 'male' || r.gender === 'other' ? r.gender : 'unknown'
  return {
    id: r.id ?? 'patient',
    name: full || 'You',
    givenName: given || full.split(' ')[0] || 'there',
    birthDate: r.birthDate,
    sex,
  }
}

function mapCondition(r: FhirCondition, sourceId: string): Condition | null {
  const verification = firstCode(r.verificationStatus)
  if (verification === 'refuted' || verification === 'entered-in-error') return null
  const text = conceptText(r.code)
  if (!text) return null
  const abated = r.abatementDateTime ?? r.abatementPeriod?.start
  const status = firstCode(r.clinicalStatus)
  let clinicalStatus: Condition['clinicalStatus'] = 'unknown'
  if (['active', 'recurrence', 'relapse'].includes(status)) clinicalStatus = 'active'
  else if (['inactive', 'remission', 'resolved'].includes(status)) clinicalStatus = 'resolved'
  else clinicalStatus = abated ? 'resolved' : 'active'
  const categories = (r.category ?? []).map(firstCode)
  let category: Condition['category'] = 'unknown'
  if (categories.includes('problem-list-item')) category = 'problem-list'
  else if (categories.includes('health-concern')) category = 'health-concern'
  else if (categories.includes('encounter-diagnosis')) category = 'encounter'
  return {
    id: r.id ?? text,
    sourceId,
    codings: codings(r.code),
    text,
    clinicalStatus,
    category,
    onset: r.onsetDateTime ?? r.onsetPeriod?.start,
    abated,
    recorded: r.recordedDate,
  }
}

const SKIPPED_OBSERVATION_CATEGORIES = new Set(['survey', 'social-history', 'imaging', 'procedure', 'exam', 'therapy', 'activity'])

function mapObservation(r: FhirObservation, sourceId: string): Observation | null {
  if (r.status === 'entered-in-error' || r.status === 'cancelled') return null
  const date = r.effectiveDateTime ?? r.effectivePeriod?.start ?? r.effectiveInstant ?? r.issued
  const text = conceptText(r.code)
  if (!date || !text) return null

  const categories = (r.category ?? []).map(firstCode)
  if (categories.some((c) => SKIPPED_OBSERVATION_CATEGORIES.has(c))) return null
  const category: Observation['category'] = categories.includes('laboratory')
    ? 'laboratory'
    : categories.includes('vital-signs')
      ? 'vital-signs'
      : 'other'

  const components = (r.component ?? [])
    .filter((c) => typeof c.valueQuantity?.value === 'number')
    .map((c) => ({
      codings: codings(c.code),
      text: conceptText(c.code),
      value: c.valueQuantity?.value,
      unit: tidyUnit(c.valueQuantity?.unit ?? c.valueQuantity?.code),
    }))

  const value = r.valueQuantity?.value ?? r.valueInteger
  const valueText = r.valueString ?? (r.valueCodeableConcept ? conceptText(r.valueCodeableConcept) : undefined)
  if (value === undefined && !valueText && components.length === 0) return null

  const range = r.referenceRange?.[0]
  return {
    id: r.id ?? `${text}-${date}`,
    sourceId,
    codings: codings(r.code),
    text,
    category,
    date,
    value,
    unit: tidyUnit(r.valueQuantity?.unit ?? r.valueQuantity?.code),
    valueText,
    refLow: range?.low?.value,
    refHigh: range?.high?.value,
    refText: range?.text,
    interpretation: firstCode(r.interpretation?.[0]) || undefined,
    components: components.length ? components : undefined,
  }
}

type ResourceIndex = Map<string, FhirResource>

function resolve(ref: FhirReference | undefined, index: ResourceIndex): FhirResource | undefined {
  if (!ref?.reference) return undefined
  return index.get(ref.reference) ?? index.get(ref.reference.split('/').slice(-2).join('/'))
}

function medicationName(
  concept: FhirCodeableConcept | undefined,
  ref: FhirReference | undefined,
  index: ResourceIndex,
): { text: string; codings: Coding[] } {
  if (concept) return { text: conceptText(concept), codings: codings(concept) }
  const med = resolve(ref, index) as FhirMedication | undefined
  if (med?.code) return { text: conceptText(med.code), codings: codings(med.code) }
  return { text: ref?.display ?? '', codings: [] }
}

function mapDosage(dosage: FhirDosage | undefined): Pick<Medication, 'dosageText' | 'timing' | 'start' | 'end'> {
  if (!dosage) return {}
  const repeat = dosage.timing?.repeat
  return {
    dosageText: dosage.patientInstruction ?? dosage.text,
    start: repeat?.boundsPeriod?.start,
    end: repeat?.boundsPeriod?.end,
    timing: {
      frequency: repeat?.frequency,
      period: repeat?.period,
      periodUnit: repeat?.periodUnit,
      when: repeat?.when,
      timeOfDay: repeat?.timeOfDay,
      dayOfWeek: repeat?.dayOfWeek,
      asNeeded: dosage.asNeededBoolean === true || dosage.asNeededCodeableConcept !== undefined,
    },
  }
}

function medStatus(status: string | undefined): Medication['status'] | null {
  switch (status) {
    case 'active':
    case 'on-hold':
    case 'intended':
      return 'active'
    case 'completed':
      return 'completed'
    case 'stopped':
    case 'cancelled':
    case 'not-taken':
      return 'stopped'
    case 'entered-in-error':
    case 'draft':
      return null
    default:
      return 'unknown'
  }
}

function mapMedicationRequest(r: FhirMedicationRequest, sourceId: string, index: ResourceIndex): Medication | null {
  const status = medStatus(r.status)
  if (!status) return null
  const { text, codings: medCodings } = medicationName(r.medicationCodeableConcept, r.medicationReference, index)
  if (!text) return null
  const dosage = mapDosage(r.dosageInstruction?.[0])
  return {
    id: r.id ?? text,
    sourceId,
    codings: medCodings,
    text,
    status,
    selfReported: false,
    start: dosage.start ?? r.authoredOn,
    end: dosage.end ?? (status === 'active' ? undefined : r.dispenseRequest?.validityPeriod?.end),
    dosageText: dosage.dosageText,
    timing: dosage.timing,
    prescriber: r.requester?.display,
    reason: conceptText(r.reasonCode?.[0]) || undefined,
    daysSupply: r.dispenseRequest?.expectedSupplyDuration?.value,
    quantity: r.dispenseRequest?.quantity?.value,
    refillsAllowed: r.dispenseRequest?.numberOfRepeatsAllowed,
  }
}

function mapMedicationStatement(r: FhirMedicationStatement, sourceId: string, index: ResourceIndex): Medication | null {
  const status = medStatus(r.status)
  if (!status) return null
  const { text, codings: medCodings } = medicationName(r.medicationCodeableConcept, r.medicationReference, index)
  if (!text) return null
  const dosage = mapDosage(r.dosage?.[0])
  return {
    id: r.id ?? text,
    sourceId,
    codings: medCodings,
    text,
    status,
    selfReported: true,
    start: r.effectivePeriod?.start ?? r.effectiveDateTime ?? dosage.start ?? r.dateAsserted,
    end: r.effectivePeriod?.end ?? dosage.end,
    dosageText: dosage.dosageText,
    timing: dosage.timing,
    reason: conceptText(r.reasonCode?.[0]) || undefined,
  }
}

function mapAppointment(r: FhirAppointment, sourceId: string): Appointment | null {
  if (!r.start) return null
  let status: Appointment['status'] = 'unknown'
  if (['booked', 'pending', 'proposed', 'arrived', 'checked-in', 'waitlist'].includes(r.status ?? '')) status = 'booked'
  else if (r.status === 'fulfilled') status = 'done'
  else if (['cancelled', 'noshow', 'entered-in-error'].includes(r.status ?? '')) status = 'cancelled'
  const actors = (r.participant ?? []).map((p) => p.actor).filter((a): a is FhirReference => a !== undefined)
  const practitioner = actors.find((a) => a.reference?.startsWith('Practitioner'))?.display
  const location = actors.find((a) => a.reference?.startsWith('Location'))?.display
  return {
    id: r.id ?? r.start,
    sourceId,
    start: r.start,
    end: r.end,
    title: r.description ?? conceptText(r.serviceType?.[0]) ?? conceptText(r.appointmentType) ?? 'Appointment',
    practitioner,
    location,
    status,
    instructions: r.patientInstruction,
  }
}

export function normalizeResources(resources: FhirResource[], sourceId: string): HealthRecord {
  const record = emptyRecord()
  const index: ResourceIndex = new Map()
  for (const r of resources) if (r.id) index.set(`${r.resourceType}/${r.id}`, r)

  const dispenses: FhirMedicationDispense[] = []

  for (const r of resources) {
    switch (r.resourceType) {
      case 'Patient':
        record.patient ??= mapPatient(r as FhirPatient)
        break
      case 'Condition': {
        const c = mapCondition(r as FhirCondition, sourceId)
        if (c) record.conditions.push(c)
        break
      }
      case 'Observation': {
        const o = mapObservation(r as FhirObservation, sourceId)
        if (o) record.observations.push(o)
        break
      }
      case 'MedicationRequest': {
        const m = mapMedicationRequest(r as FhirMedicationRequest, sourceId, index)
        if (m) record.medications.push(m)
        break
      }
      case 'MedicationStatement': {
        const m = mapMedicationStatement(r as FhirMedicationStatement, sourceId, index)
        if (m) record.medications.push(m)
        break
      }
      case 'MedicationDispense':
        dispenses.push(r as FhirMedicationDispense)
        break
      case 'Immunization': {
        const i = r as FhirImmunization
        const text = conceptText(i.vaccineCode)
        if (i.status !== 'not-done' && i.status !== 'entered-in-error' && i.occurrenceDateTime && text) {
          const item: Immunization = {
            id: i.id ?? `${text}-${i.occurrenceDateTime}`,
            sourceId,
            codings: codings(i.vaccineCode),
            text,
            date: i.occurrenceDateTime,
          }
          record.immunizations.push(item)
        }
        break
      }
      case 'Procedure': {
        const p = r as FhirProcedure
        const date = p.performedDateTime ?? p.performedPeriod?.start
        const text = conceptText(p.code)
        if (date && text && p.status !== 'not-done' && p.status !== 'entered-in-error') {
          const item: CareEvent = { id: p.id ?? `${text}-${date}`, sourceId, codings: codings(p.code), text, date }
          record.events.push(item)
        }
        break
      }
      case 'DiagnosticReport': {
        const d = r as FhirDiagnosticReport
        const date = d.effectiveDateTime ?? d.effectivePeriod?.start ?? d.issued
        const text = conceptText(d.code)
        if (date && text && d.status !== 'entered-in-error' && d.status !== 'cancelled') {
          const item: CareEvent = { id: d.id ?? `${text}-${date}`, sourceId, codings: codings(d.code), text, date }
          record.events.push(item)
        }
        break
      }
      case 'Appointment': {
        const a = mapAppointment(r as FhirAppointment, sourceId)
        if (a) record.appointments.push(a)
        break
      }
      case 'AllergyIntolerance': {
        const a = r as FhirAllergyIntolerance
        const text = conceptText(a.code)
        const status = firstCode(a.clinicalStatus)
        const verification = firstCode(a.verificationStatus)
        if (text && status !== 'inactive' && status !== 'resolved' && verification !== 'refuted' && verification !== 'entered-in-error') {
          const item: Allergy = {
            id: a.id ?? text,
            sourceId,
            text,
            reaction: conceptText(a.reaction?.[0]?.manifestation?.[0]) || undefined,
          }
          record.allergies.push(item)
        }
        break
      }
      default:
        break
    }
  }

  // Pharmacy fills tell us when a prescription was last picked up.
  for (const d of dispenses) {
    const when = d.whenHandedOver ?? d.whenPrepared
    if (!when || d.status === 'entered-in-error' || d.status === 'cancelled') continue
    const rxId = d.authorizingPrescription?.[0]?.reference?.split('/').pop()
    const name = medicationName(d.medicationCodeableConcept, d.medicationReference, index).text.toLowerCase()
    const med =
      record.medications.find((m) => rxId !== undefined && m.id === rxId) ??
      record.medications.find((m) => m.status === 'active' && name !== '' && m.text.toLowerCase() === name)
    if (!med) continue
    if (!med.lastFilled || when > med.lastFilled) {
      med.lastFilled = when
      med.daysSupply = d.daysSupply?.value ?? med.daysSupply
      med.quantity = d.quantity?.value ?? med.quantity
    }
  }

  return record
}

function codeKey(codings: Coding[], text: string): string {
  const coded = codings.find((c) => c.code)
  return coded ? `${coded.system ?? ''}|${coded.code}` : text.toLowerCase()
}

function dedupe<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const k = key(item)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Combine several sources into one record. The same result reported twice appears once. */
export function mergeRecords(records: HealthRecord[]): HealthRecord {
  const merged = emptyRecord()
  for (const r of records) {
    merged.patient ??= r.patient
    merged.conditions.push(...r.conditions)
    merged.observations.push(...r.observations)
    merged.medications.push(...r.medications)
    merged.immunizations.push(...r.immunizations)
    merged.events.push(...r.events)
    merged.appointments.push(...r.appointments)
    merged.allergies.push(...r.allergies)
  }
  merged.observations = dedupe(
    merged.observations,
    (o) => `${codeKey(o.codings, o.text)}|${o.date}|${o.value ?? o.valueText ?? o.components?.map((c) => c.value).join('/')}`,
  )
  merged.immunizations = dedupe(merged.immunizations, (i) => `${codeKey(i.codings, i.text)}|${i.date.slice(0, 10)}`)
  merged.events = dedupe(merged.events, (e) => `${codeKey(e.codings, e.text)}|${e.date.slice(0, 10)}`)
  merged.allergies = dedupe(merged.allergies, (a) => a.text.toLowerCase())
  merged.appointments = dedupe(merged.appointments, (a) => `${a.start}|${a.title}`)
  return merged
}

export function countRecord(record: HealthRecord): Record<string, number> {
  return {
    conditions: record.conditions.length,
    results: record.observations.length,
    medicines: record.medications.length,
    vaccines: record.immunizations.length,
    visits: record.appointments.length + record.events.length,
  }
}
