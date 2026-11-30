import { describe, expect, it } from 'vitest'
import { collectResources, mergeRecords, normalizeResources, NotFhirError, parseFhirText, tidyUnit } from './normalize'
import { buildExampleFileBundle, buildSampleBundle } from './sample'

const NOW = new Date(2026, 10, 30, 9, 15)

describe('reading FHIR', () => {
  it('flattens bundles, nested bundles and bare resources', () => {
    const bundle = buildSampleBundle(NOW)
    expect(collectResources(bundle).length).toBe(bundle.entry!.length)
    expect(collectResources([bundle, { resourceType: 'Patient', id: 'x' }]).length).toBe(bundle.entry!.length + 1)
    expect(collectResources({ not: 'fhir' })).toEqual([])
  })

  it('parses JSON and NDJSON files, and rejects anything else with a readable message', () => {
    expect(parseFhirText(JSON.stringify(buildSampleBundle(NOW))).length).toBeGreaterThan(100)
    const ndjson = ['{"resourceType":"Patient","id":"a"}', '{"resourceType":"Condition","id":"b"}'].join('\n')
    expect(parseFhirText(ndjson).map((r) => r.resourceType)).toEqual(['Patient', 'Condition'])
    expect(() => parseFhirText('hello')).toThrow(NotFhirError)
    expect(() => parseFhirText('{"some":"json"}')).toThrow(NotFhirError)
  })

  it('tidies machine units into readable ones', () => {
    expect(tidyUnit('mm[Hg]')).toBe('mmHg')
    expect(tidyUnit('10*3/uL')).toBe('K/µL')
    expect(tidyUnit('mg/dL')).toBe('mg/dL')
    expect(tidyUnit(undefined)).toBe('')
  })
})

describe('the sample record', () => {
  const record = normalizeResources(collectResources(buildSampleBundle(NOW)), 'sample')

  it('reads the patient', () => {
    expect(record.patient).toMatchObject({ name: 'Maya Ellis', givenName: 'Maya', sex: 'female' })
  })

  it('reads the problem list with status and codes', () => {
    expect(record.conditions).toHaveLength(9)
    const diabetes = record.conditions.find((c) => c.id === 'cond-dm2')!
    expect(diabetes.category).toBe('problem-list')
    expect(diabetes.clinicalStatus).toBe('active')
    expect(diabetes.codings.map((c) => c.code)).toContain('E11.9')
    expect(record.conditions.find((c) => c.id === 'cond-pneumonia')!.clinicalStatus).toBe('resolved')
  })

  it('reads lab results with their reference range and flag', () => {
    const a1c = record.observations.filter((o) => o.codings.some((c) => c.code === '4548-4'))
    expect(a1c).toHaveLength(9)
    const newest = a1c.sort((a, b) => b.date.localeCompare(a.date))[0]
    expect(newest).toMatchObject({ value: 7.1, unit: '%', refHigh: 5.6, interpretation: 'H', category: 'laboratory' })
  })

  it('keeps both numbers of a blood pressure reading', () => {
    const bp = record.observations.find((o) => o.id === 'vital-bp-14')!
    expect(bp.components?.map((c) => c.value)).toEqual([132, 82])
    expect(bp.components?.[0].unit).toBe('mmHg')
  })

  it('attaches the last pharmacy fill to its prescription', () => {
    const lisinopril = record.medications.find((m) => m.id === 'rx-lisinopril-20')!
    expect(lisinopril).toMatchObject({ status: 'active', daysSupply: 90, refillsAllowed: 1, selfReported: false })
    expect(lisinopril.lastFilled).toBeDefined()
    expect(lisinopril.timing?.when).toEqual(['MORN'])
  })

  it('marks medicines the patient reported as self-reported', () => {
    const vitaminD = record.medications.find((m) => m.id === 'home-vitd')!
    expect(vitaminD.selfReported).toBe(true)
    expect(record.medications.find((m) => m.id === 'home-cetirizine')!.timing?.asNeeded).toBe(true)
  })

  it('reads vaccines, procedures, allergies and appointments', () => {
    expect(record.immunizations).toHaveLength(7)
    expect(record.events.map((e) => e.text)).toContain('Colonoscopy')
    expect(record.allergies[0]).toMatchObject({ text: 'Sulfa antibiotics', reaction: 'Hives' })
    expect(record.appointments[0]).toMatchObject({ status: 'booked', practitioner: 'Elena Ruiz, MD' })
  })
})

describe('combining sources', () => {
  it('keeps one copy of a result reported by two sources', () => {
    const a = normalizeResources(collectResources(buildSampleBundle(NOW)), 'a')
    const b = normalizeResources(collectResources(buildSampleBundle(NOW)), 'b')
    const merged = mergeRecords([a, b])
    expect(merged.observations).toHaveLength(a.observations.length)
    expect(merged.immunizations).toHaveLength(a.immunizations.length)
    expect(merged.patient?.name).toBe('Maya Ellis')
  })

  it('adds new records from a second source', () => {
    const main = normalizeResources(collectResources(buildSampleBundle(NOW)), 'main')
    const eye = normalizeResources(collectResources(buildExampleFileBundle(NOW)), 'eye')
    const merged = mergeRecords([main, eye])
    expect(merged.events).toHaveLength(main.events.length + 1)
    expect(merged.observations).toHaveLength(main.observations.length + 1)
  })
})

describe('messy real-world input', () => {
  it('skips refuted conditions and entered-in-error results', () => {
    const record = normalizeResources(
      [
        { resourceType: 'Condition', id: '1', code: { text: 'Asthma' }, verificationStatus: { coding: [{ code: 'refuted' }] } },
        { resourceType: 'Observation', id: '2', status: 'entered-in-error', code: { text: 'Glucose' }, effectiveDateTime: '2026-01-01', valueQuantity: { value: 90 } },
        { resourceType: 'Observation', id: '3', status: 'final', code: { text: 'Glucose' }, valueQuantity: { value: 90 } },
      ] as never,
      's',
    )
    expect(record.conditions).toHaveLength(0)
    expect(record.observations).toHaveLength(0)
  })

  it('treats a condition with an end date as resolved even without a status', () => {
    const record = normalizeResources(
      [{ resourceType: 'Condition', id: '1', code: { text: 'Sprained ankle' }, abatementDateTime: '2020-03-01' }] as never,
      's',
    )
    expect(record.conditions[0].clinicalStatus).toBe('resolved')
  })

  it('finds the medicine name through a reference', () => {
    const record = normalizeResources(
      [
        { resourceType: 'Medication', id: 'm1', code: { text: 'amLODIPine 5 mg tablet' } },
        { resourceType: 'MedicationRequest', id: 'r1', status: 'active', medicationReference: { reference: 'Medication/m1' } },
      ] as never,
      's',
    )
    expect(record.medications[0].text).toBe('amLODIPine 5 mg tablet')
  })
})
