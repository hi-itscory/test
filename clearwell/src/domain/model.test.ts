import { describe, expect, it } from 'vitest'
import { collectResources, mergeRecords, normalizeResources } from '../fhir/normalize'
import { buildExampleFileBundle, buildSampleBundle } from '../fhir/sample'
import { buildSampleDoses, buildSampleEntries } from '../state/sampleUser'
import { buildModel } from './model'
import { emptyRecord, emptyUserData, type Condition, type HealthRecord, type UserData } from './types'

const NOW = new Date(2026, 10, 30, 9, 15)

function sampleRecord(): HealthRecord {
  return normalizeResources(collectResources(buildSampleBundle(NOW)), 'sample')
}

function sampleModel(user: UserData = emptyUserData(), record: HealthRecord = sampleRecord()) {
  return buildModel(record, user, NOW, { entries: buildSampleEntries(NOW), doses: (meds) => buildSampleDoses(meds, NOW) })
}

describe('the reframed problem list', () => {
  const model = sampleModel()
  const topic = (id: string) => model.topics.find((t) => t.id === id)!

  it('turns chart diagnoses into plain-language topics', () => {
    expect(model.topics.map((t) => t.name).sort()).toEqual(
      ['High blood pressure', 'High cholesterol', 'Low vitamin D', 'Seasonal allergies', 'Type 2 diabetes', 'Underactive thyroid', 'Weight'].sort(),
    )
    expect(topic('weight').chartNames).toEqual(['Obesity, unspecified'])
    expect(topic('diabetes-t2').chartCodes).toEqual(['ICD-10 E11.9', 'SNOMED 44054006'])
  })

  it('orders topics by what needs attention, not by diagnosis', () => {
    expect(model.topics.map((t) => t.level)).toEqual(['attention', 'watch', 'watch', 'good', 'good', 'neutral', 'neutral'])
    expect(model.topics[0].name).toBe('Underactive thyroid')
  })

  it('judges each topic by the numbers that belong to it', () => {
    expect(topic('diabetes-t2')).toMatchObject({ level: 'watch', statusLabel: 'Keep an eye on it' })
    expect(topic('cholesterol')).toMatchObject({ level: 'good', statusLabel: 'On track' })
    expect(topic('hypertension').level).toBe('good')
    expect(topic('hypothyroid').level).toBe('attention')
    expect(topic('allergies').statusLabel).toBe('Nothing to track')
  })

  it('summarises a topic in a sentence', () => {
    expect(topic('diabetes-t2').summary).toBe(
      'Average blood sugar (A1c) is 7.1% — just above goal; your goal is under 7%. Down 0.4 since Aug 12.',
    )
    expect(topic('weight').summary).toMatch(/^Weight is \d+ lb — down \d+ lb over the past 11 months\.$/)
  })

  it('links each topic to its medicines', () => {
    expect(topic('diabetes-t2').meds.map((m) => m.title).sort()).toEqual(['Metformin', 'Ozempic'])
    expect(topic('hypertension').meds.map((m) => m.title)).toEqual(['Lisinopril'])
    expect(topic('weight').meds.map((m) => m.title)).toEqual(['Ozempic'])
  })

  it('tracks the regular check-ups that go with a condition', () => {
    const states = Object.fromEntries(topic('diabetes-t2').routines.map((r) => [r.id, r.state]))
    expect(states).toEqual({ 'dm-a1c': 'done', 'dm-eye': 'overdue', 'dm-kidney': 'done', 'dm-foot': 'done' })
  })

  it('keeps resolved conditions as history', () => {
    expect(model.pastTopics.map((t) => t.name)).toEqual(['Pneumonia', 'Broken wrist'])
  })

  it('merges two chart entries for the same condition into one topic', () => {
    const record = sampleRecord()
    const extra: Condition = { ...record.conditions.find((c) => c.id === 'cond-dm2')!, id: 'dup', text: 'Type 2 diabetes mellitus with hyperglycemia', codings: [{ system: 'http://hl7.org/fhir/sid/icd-10-cm', code: 'E11.65' }] }
    const merged = sampleModel(emptyUserData(), { ...record, conditions: [...record.conditions, extra] })
    const diabetes = merged.topics.filter((t) => t.id === 'diabetes-t2')
    expect(diabetes).toHaveLength(1)
    expect(diabetes[0].chartNames).toHaveLength(2)
  })

  it('shows a condition it has no dictionary entry for, in the chart’s own words', () => {
    const record: HealthRecord = {
      ...emptyRecord(),
      conditions: [{ id: 'c', sourceId: 's', codings: [], text: 'Plantar fasciitis (disorder)', clinicalStatus: 'active', category: 'problem-list' }],
    }
    const model = buildModel(record, emptyUserData(), NOW)
    expect(model.topics[0]).toMatchObject({ name: 'Plantar fasciitis', level: 'neutral' })
  })
})

describe('goals versus lab ranges', () => {
  const model = sampleModel()

  it('compares A1c with the diabetes goal rather than the lab’s range', () => {
    const a1c = model.views.get('a1c')!
    expect(a1c.resolved?.basis).toBe('goal')
    expect(a1c.assessment.label).toBe('Just above goal')
    expect(a1c.targetText).toBe('under 7%')
  })

  it('does not alarm about a fasting glucose the lab flags but that meets the diabetes goal', () => {
    const glucose = model.views.get('glucose-fasting')!
    expect(glucose.series.points.at(-1)?.flag).toBe('H')
    expect(glucose.assessment).toMatchObject({ level: 'good', label: 'At goal' })
  })

  it('uses the lab’s range for everything else', () => {
    expect(model.views.get('tsh')!.assessment).toMatchObject({ level: 'attention', label: 'High' })
    expect(model.views.get('potassium')!.assessment.label).toBe('In range')
  })

  it('counts the latest results by how they stand', () => {
    expect(model.labCounts).toMatchObject({ good: 13, watch: 4, attention: 1, urgent: 0 })
  })

  it('marks when a medicine was started or changed, for charts', () => {
    expect(model.annotations('ldl').map((a) => a.label)).toEqual(['Started atorvastatin', 'Atorvastatin 40 mg'])
    expect(model.annotations('a1c').map((a) => a.label)).toContain('Started Ozempic')
  })
})

describe('staying healthy', () => {
  const model = sampleModel()
  const state = (id: string) => model.prevention.find((r) => r.id === id)

  it('offers the screenings and vaccines that fit the person’s age and sex', () => {
    expect(model.prevention.map((r) => r.id)).toEqual(['colon', 'mammogram', 'cervical', 'flu', 'tetanus', 'shingles'])
  })

  it('works out what is done and what is due from the record', () => {
    expect(state('colon')).toMatchObject({ state: 'done', lastNote: 'Colonoscopy' })
    expect(state('mammogram')?.state).toBe('overdue')
    expect(state('shingles')).toMatchObject({ state: 'done', dosesDone: 2 })
  })

  it('lets the patient record care that happened elsewhere', () => {
    const model = sampleModel({ ...emptyUserData(), routineDone: { mammogram: '2026-10-20' } })
    expect(model.prevention.find((r) => r.id === 'mammogram')).toMatchObject({ state: 'done', doneBy: 'you' })
  })

  it('does not suggest sex-specific screening where it does not apply', () => {
    const record = sampleRecord()
    const model = buildModel({ ...record, patient: { ...record.patient!, sex: 'male' } }, emptyUserData(), NOW)
    expect(model.prevention.map((r) => r.id)).not.toContain('mammogram')
  })
})

describe('alerts', () => {
  const model = sampleModel()
  const titles = (tone: string) => model.alerts.filter((a) => a.tone === tone).map((a) => a.title)

  it('puts what needs doing first', () => {
    expect(titles('do')).toEqual([
      'Time to refill lisinopril',
      'Thyroid signal (TSH) is high',
      'Diabetes eye exam is overdue',
      'Mammogram is overdue',
    ])
  })

  it('reports good news as well as problems', () => {
    expect(titles('good')).toContain('Blood pressure is at goal')
    expect(titles('good')).toContain('Average blood sugar (A1c) is heading the right way')
  })

  it('does not raise an alert for every slightly-off result', () => {
    expect(model.alerts.some((a) => a.title.includes('HDL') || a.title.includes('Triglycerides'))).toBe(false)
  })

  it('reminds about the next visit', () => {
    expect(titles('know')).toEqual(['Diabetes follow-up visit in 3 weeks'])
  })

  it('stays dismissed until the underlying data changes', () => {
    const id = model.alerts.find((a) => a.kind === 'refill')!.id
    const after = sampleModel({ ...emptyUserData(), dismissed: { [id]: NOW.toISOString() } })
    expect(after.alerts.some((a) => a.id === id)).toBe(false)
    expect(after.dismissedAlerts.map((a) => a.id)).toEqual([id])
  })

  it('clears the eye-exam reminder once a second source shows the exam was done', () => {
    const eye = normalizeResources(collectResources(buildExampleFileBundle(NOW)), 'eye')
    const merged = sampleModel(emptyUserData(), mergeRecords([sampleRecord(), eye]))
    expect(merged.alerts.some((a) => a.title === 'Diabetes eye exam is overdue')).toBe(false)
    expect(merged.topics.find((t) => t.id === 'diabetes-t2')!.routines.find((r) => r.id === 'dm-eye')!.state).toBe('done')
  })
})

describe('medicines today', () => {
  const model = sampleModel()

  it('builds today’s schedule from the prescriptions', () => {
    expect(model.today.map((d) => `${d.slot}:${d.med.title}`)).toEqual([
      'morning:Levothyroxine',
      'morning:Lisinopril',
      'morning:Metformin',
      'morning:Ozempic',
      'morning:Vitamin D3',
      'evening:Metformin',
      'bedtime:Atorvastatin',
    ])
  })

  it('leaves as-needed medicines off the schedule', () => {
    expect(model.meds.find((m) => m.name === 'Cetirizine')?.schedule.kind).toBe('as-needed')
    expect(model.today.some((d) => d.med.name === 'Cetirizine')).toBe(false)
  })

  it('applies the patient’s own ticks over the sample history', () => {
    const key = model.today.find((d) => d.slot === 'evening')!.key
    const after = sampleModel({ ...emptyUserData(), doses: { [key]: NOW.toISOString() } })
    expect(after.today.find((d) => d.key === key)?.taken).toBe(true)
  })
})

describe('with nothing connected', () => {
  it('builds an empty model without failing', () => {
    const model = buildModel(emptyRecord(), emptyUserData(), NOW)
    expect(model.topics).toEqual([])
    expect(model.labs).toEqual([])
    expect(model.alerts).toEqual([])
    expect(model.trackers).toHaveLength(5)
  })
})
