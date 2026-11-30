import { addDays, isoDate, startOfDay } from '../lib/dates'
import { SYSTEMS, type FhirBundle, type FhirCodeableConcept, type FhirResource } from './types'

/**
 * A synthetic patient record, written as the same FHIR R4 a patient portal
 * would send. Nothing here describes a real person or organisation.
 *
 * Dates are generated relative to "today" so the demo never goes stale: the
 * newest results are always about two weeks old.
 */

export const SAMPLE_SOURCE_NAME = 'Lakeside Family Health'
export const SAMPLE_CLINICIAN = 'Elena Ruiz, MD'
const WEEKDAY_CODES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

type Resource = FhirResource & Record<string, unknown>

function concept(text: string, ...codes: [system: string, code: string, display?: string][]): FhirCodeableConcept {
  return {
    text,
    coding: codes.map(([system, code, display]) => ({ system, code, display: display ?? text })),
  }
}

const category = (system: string, code: string) => [{ coding: [{ system, code }] }]
const LAB = category('http://terminology.hl7.org/CodeSystem/observation-category', 'laboratory')
const VITAL = category('http://terminology.hl7.org/CodeSystem/observation-category', 'vital-signs')
const PROBLEM = category('http://terminology.hl7.org/CodeSystem/condition-category', 'problem-list-item')
const PATIENT = { reference: 'Patient/sample-patient' }

interface LabSpec {
  id: string
  loinc: string
  name: string
  unit: string
  low?: number
  high?: number
  rangeText: string
  /** [days ago, value] pairs. */
  results: [number, number][]
}

// Draw days, newest first: 12, 110, 215, 330, 400, 590, 770, 960, 1140 days ago.
const LABS: LabSpec[] = [
  {
    id: 'a1c', loinc: '4548-4', name: 'Hemoglobin A1c', unit: '%', high: 5.6, rangeText: '4.0–5.6',
    results: [[1140, 7.6], [960, 7.9], [770, 7.7], [590, 8.0], [400, 8.3], [330, 8.4], [215, 7.9], [110, 7.5], [12, 7.1]],
  },
  {
    id: 'glucose', loinc: '1558-6', name: 'Glucose, fasting', unit: 'mg/dL', low: 70, high: 99, rangeText: '70–99',
    results: [[1140, 148], [960, 156], [770, 151], [590, 162], [400, 171], [330, 174], [215, 149], [110, 137], [12, 128]],
  },
  {
    id: 'chol', loinc: '2093-3', name: 'Cholesterol, total', unit: 'mg/dL', high: 199, rangeText: '<200',
    results: [[1140, 228], [960, 221], [770, 214], [590, 189], [400, 192], [215, 165], [12, 166]],
  },
  {
    id: 'ldl', loinc: '13457-7', name: 'LDL cholesterol, calculated', unit: 'mg/dL', high: 99, rangeText: '<100',
    results: [[1140, 142], [960, 138], [770, 131], [590, 109], [400, 112], [215, 86], [12, 88]],
  },
  {
    id: 'hdl', loinc: '2085-9', name: 'HDL cholesterol', unit: 'mg/dL', low: 50, rangeText: '>49',
    results: [[1140, 44], [960, 45], [770, 43], [590, 46], [400, 45], [215, 47], [12, 46]],
  },
  {
    id: 'trig', loinc: '2571-8', name: 'Triglycerides', unit: 'mg/dL', high: 149, rangeText: '<150',
    results: [[1140, 210], [960, 190], [770, 198], [590, 172], [400, 176], [215, 158], [12, 162]],
  },
  {
    id: 'creat', loinc: '2160-0', name: 'Creatinine', unit: 'mg/dL', low: 0.57, high: 1.0, rangeText: '0.57–1.00',
    results: [[1140, 0.82], [960, 0.84], [770, 0.83], [590, 0.86], [400, 0.88], [330, 0.87], [215, 0.9], [110, 0.89], [12, 0.92]],
  },
  {
    id: 'egfr', loinc: '98979-8', name: 'eGFR (CKD-EPI 2021)', unit: 'mL/min/1.73m2', low: 60, rangeText: '>59',
    results: [[1140, 87], [960, 84], [770, 85], [590, 81], [400, 79], [330, 80], [215, 76], [110, 77], [12, 74]],
  },
  {
    id: 'k', loinc: '2823-3', name: 'Potassium', unit: 'mmol/L', low: 3.5, high: 5.2, rangeText: '3.5–5.2',
    results: [[1140, 4.2], [960, 4.4], [770, 4.3], [590, 4.5], [400, 4.4], [330, 4.6], [215, 4.5], [110, 4.3], [12, 4.4]],
  },
  {
    id: 'na', loinc: '2951-2', name: 'Sodium', unit: 'mmol/L', low: 134, high: 144, rangeText: '134–144',
    results: [[1140, 139], [960, 140], [770, 138], [590, 141], [400, 139], [330, 140], [215, 139], [110, 138], [12, 139]],
  },
  {
    id: 'uacr', loinc: '9318-7', name: 'Albumin/creatinine ratio, urine', unit: 'mg/g', high: 29, rangeText: '0–29',
    results: [[770, 14], [400, 19], [12, 24]],
  },
  {
    id: 'alt', loinc: '1742-6', name: 'ALT (SGPT)', unit: 'U/L', high: 32, rangeText: '0–32',
    results: [[770, 28], [400, 34], [215, 31], [12, 29]],
  },
  {
    id: 'ast', loinc: '1920-8', name: 'AST (SGOT)', unit: 'U/L', high: 40, rangeText: '0–40',
    results: [[770, 22], [400, 26], [215, 24], [12, 23]],
  },
  {
    id: 'tsh', loinc: '3016-3', name: 'TSH', unit: 'm[IU]/L', low: 0.45, high: 4.5, rangeText: '0.450–4.500',
    results: [[1140, 2.31], [770, 2.64], [590, 2.12], [400, 3.18], [215, 3.92], [12, 5.84]],
  },
  {
    id: 'hgb', loinc: '718-7', name: 'Hemoglobin', unit: 'g/dL', low: 11.1, high: 15.9, rangeText: '11.1–15.9',
    results: [[770, 13.6], [400, 13.4], [215, 13.5], [12, 13.3]],
  },
  {
    id: 'wbc', loinc: '6690-2', name: 'WBC', unit: '10*3/uL', low: 3.4, high: 10.8, rangeText: '3.4–10.8',
    results: [[770, 6.4], [400, 7.1], [215, 6.8], [12, 6.6]],
  },
  {
    id: 'plt', loinc: '777-3', name: 'Platelets', unit: '10*3/uL', low: 150, high: 450, rangeText: '150–450',
    results: [[770, 255], [400, 270], [215, 262], [12, 248]],
  },
  {
    id: 'vitd', loinc: '62292-8', name: 'Vitamin D, 25-hydroxy', unit: 'ng/mL', low: 30, high: 100, rangeText: '30.0–100.0',
    results: [[400, 18], [215, 24], [12, 27]],
  },
]

// [days ago, systolic, diastolic, weight lb, heart rate]
const VISITS: [number, number, number, number, number][] = [
  [14, 132, 82, 185, 74],
  [112, 134, 84, 189, 76],
  [217, 136, 84, 194, 72],
  [332, 142, 88, 198, 78],
  [402, 144, 90, 197, 76],
  [592, 138, 86, 195, 74],
  [772, 140, 88, 196, 75],
]

const HEIGHT_IN = 65

export function buildSampleBundle(now: Date): FhirBundle {
  const today = startOfDay(now)
  const ago = (days: number) => isoDate(addDays(today, -days))
  const at = (days: number, hour: number, minute = 0) => {
    const d = addDays(today, -days)
    d.setHours(hour, minute, 0, 0)
    return d.toISOString()
  }
  const resources: Resource[] = []

  resources.push({
    resourceType: 'Patient',
    id: 'sample-patient',
    name: [{ use: 'official', family: 'Ellis', given: ['Maya'] }],
    gender: 'female',
    birthDate: ago(Math.round(54.4 * 365.25)),
  })

  /* ---- Problem list ---- */
  const condition = (
    id: string,
    code: FhirCodeableConcept,
    onsetDaysAgo: number,
    resolvedDaysAgo?: number,
  ): Resource => ({
    resourceType: 'Condition',
    id,
    subject: PATIENT,
    category: PROBLEM,
    clinicalStatus: {
      coding: [
        {
          system: 'http://terminology.hl7.org/CodeSystem/condition-clinical',
          code: resolvedDaysAgo === undefined ? 'active' : 'resolved',
        },
      ],
    },
    verificationStatus: {
      coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'confirmed' }],
    },
    code,
    onsetDateTime: ago(onsetDaysAgo),
    recordedDate: ago(onsetDaysAgo),
    ...(resolvedDaysAgo === undefined ? {} : { abatementDateTime: ago(resolvedDaysAgo) }),
  })

  resources.push(
    condition(
      'cond-dm2',
      concept('Type 2 diabetes mellitus without complications', [SYSTEMS.icd10, 'E11.9'], [SYSTEMS.snomed, '44054006', 'Diabetes mellitus type 2 (disorder)']),
      2700,
    ),
    condition(
      'cond-htn',
      concept('Essential (primary) hypertension', [SYSTEMS.icd10, 'I10'], [SYSTEMS.snomed, '59621000', 'Essential hypertension (disorder)']),
      3300,
    ),
    condition(
      'cond-lipid',
      concept('Mixed hyperlipidemia', [SYSTEMS.icd10, 'E78.2'], [SYSTEMS.snomed, '55822004', 'Hyperlipidemia (disorder)']),
      2900,
    ),
    condition(
      'cond-thyroid',
      concept('Hypothyroidism, unspecified', [SYSTEMS.icd10, 'E03.9'], [SYSTEMS.snomed, '40930008', 'Hypothyroidism (disorder)']),
      5200,
    ),
    condition(
      'cond-vitd',
      concept('Vitamin D deficiency, unspecified', [SYSTEMS.icd10, 'E55.9'], [SYSTEMS.snomed, '34713006', 'Vitamin D deficiency (disorder)']),
      400,
    ),
    condition(
      'cond-weight',
      concept('Obesity, unspecified', [SYSTEMS.icd10, 'E66.9'], [SYSTEMS.snomed, '414916001', 'Obesity (disorder)']),
      2900,
    ),
    condition(
      'cond-allergy',
      concept('Allergic rhinitis due to pollen', [SYSTEMS.icd10, 'J30.1'], [SYSTEMS.snomed, '61582004', 'Allergic rhinitis (disorder)']),
      4100,
    ),
    condition(
      'cond-pneumonia',
      concept('Pneumonia, unspecified organism', [SYSTEMS.icd10, 'J18.9'], [SYSTEMS.snomed, '233604007', 'Pneumonia (disorder)']),
      1380,
      1350,
    ),
    condition(
      'cond-wrist',
      concept('Closed fracture of distal end of right radius', [SYSTEMS.icd10, 'S52.501A']),
      2650,
      2560,
    ),
  )

  /* ---- Lab results ---- */
  for (const lab of LABS) {
    for (const [days, value] of lab.results) {
      const flag = lab.high !== undefined && value > lab.high ? 'H' : lab.low !== undefined && value < lab.low ? 'L' : 'N'
      resources.push({
        resourceType: 'Observation',
        id: `lab-${lab.id}-${days}`,
        status: 'final',
        category: LAB,
        code: concept(lab.name, [SYSTEMS.loinc, lab.loinc]),
        subject: PATIENT,
        effectiveDateTime: ago(days),
        valueQuantity: { value, unit: lab.unit, system: SYSTEMS.ucum, code: lab.unit },
        interpretation: [
          { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation', code: flag }] },
        ],
        referenceRange: [
          {
            ...(lab.low === undefined ? {} : { low: { value: lab.low, unit: lab.unit } }),
            ...(lab.high === undefined ? {} : { high: { value: lab.high, unit: lab.unit } }),
            text: lab.rangeText,
          },
        ],
      })
    }
  }

  /* ---- Vital signs recorded at visits ---- */
  for (const [days, sys, dia, weight, pulse] of VISITS) {
    const vital = (id: string, code: FhirCodeableConcept, rest: Record<string, unknown>): Resource => ({
      resourceType: 'Observation',
      id: `vital-${id}-${days}`,
      status: 'final',
      category: VITAL,
      code,
      subject: PATIENT,
      effectiveDateTime: ago(days),
      ...rest,
    })
    resources.push(
      vital('bp', concept('Blood pressure', [SYSTEMS.loinc, '85354-9', 'Blood pressure panel']), {
        component: [
          {
            code: concept('Systolic blood pressure', [SYSTEMS.loinc, '8480-6']),
            valueQuantity: { value: sys, unit: 'mm[Hg]', system: SYSTEMS.ucum, code: 'mm[Hg]' },
          },
          {
            code: concept('Diastolic blood pressure', [SYSTEMS.loinc, '8462-4']),
            valueQuantity: { value: dia, unit: 'mm[Hg]', system: SYSTEMS.ucum, code: 'mm[Hg]' },
          },
        ],
      }),
      vital('weight', concept('Body weight', [SYSTEMS.loinc, '29463-7']), {
        valueQuantity: { value: weight, unit: '[lb_av]', system: SYSTEMS.ucum, code: '[lb_av]' },
      }),
      vital('hr', concept('Heart rate', [SYSTEMS.loinc, '8867-4']), {
        valueQuantity: { value: pulse, unit: '/min', system: SYSTEMS.ucum, code: '/min' },
      }),
      vital('bmi', concept('Body mass index (BMI)', [SYSTEMS.loinc, '39156-5']), {
        valueQuantity: {
          value: Math.round(((weight * 703) / (HEIGHT_IN * HEIGHT_IN)) * 10) / 10,
          unit: 'kg/m2',
          system: SYSTEMS.ucum,
          code: 'kg/m2',
        },
      }),
    )
  }

  /* ---- Medicines ---- */
  interface RxSpec {
    id: string
    code: FhirCodeableConcept
    status: 'active' | 'stopped' | 'completed'
    startDaysAgo: number
    endDaysAgo?: number
    instruction: string
    repeat?: Record<string, unknown>
    reason?: string
    supply?: { quantity: number; days: number; refills: number; filledDaysAgo: number }
  }

  const prescriptions: RxSpec[] = [
    {
      id: 'rx-metformin',
      code: concept('metformin hydrochloride 1000 MG Oral Tablet', [SYSTEMS.rxnorm, '861004']),
      status: 'active',
      startDaysAgo: 2700,
      instruction: 'Take 1 tablet by mouth twice a day with meals.',
      repeat: { frequency: 2, period: 1, periodUnit: 'd', when: ['CM', 'CV'] },
      reason: 'Type 2 diabetes',
      supply: { quantity: 180, days: 90, refills: 2, filledDaysAgo: 58 },
    },
    {
      id: 'rx-semaglutide',
      code: { text: 'semaglutide 1 MG/dose pen injector [Ozempic]' },
      status: 'active',
      startDaysAgo: 300,
      instruction: 'Inject 1 mg under the skin once a week, on the same day each week.',
      repeat: { frequency: 1, period: 1, periodUnit: 'wk', dayOfWeek: [WEEKDAY_CODES[today.getDay()]] },
      reason: 'Type 2 diabetes',
      supply: { quantity: 1, days: 28, refills: 3, filledDaysAgo: 17 },
    },
    {
      id: 'rx-lisinopril-20',
      code: concept('lisinopril 20 MG Oral Tablet', [SYSTEMS.rxnorm, '314077']),
      status: 'active',
      startDaysAgo: 330,
      instruction: 'Take 1 tablet by mouth every morning.',
      repeat: { frequency: 1, period: 1, periodUnit: 'd', when: ['MORN'] },
      reason: 'High blood pressure',
      supply: { quantity: 90, days: 90, refills: 1, filledDaysAgo: 85 },
    },
    {
      id: 'rx-atorvastatin-40',
      code: concept('atorvastatin 40 MG Oral Tablet', [SYSTEMS.rxnorm, '617311']),
      status: 'active',
      startDaysAgo: 390,
      instruction: 'Take 1 tablet by mouth at bedtime.',
      repeat: { frequency: 1, period: 1, periodUnit: 'd', when: ['HS'] },
      reason: 'High cholesterol',
      supply: { quantity: 90, days: 90, refills: 3, filledDaysAgo: 40 },
    },
    {
      id: 'rx-levothyroxine',
      code: concept('levothyroxine sodium 0.075 MG Oral Tablet', [SYSTEMS.rxnorm, '966222']),
      status: 'active',
      startDaysAgo: 5200,
      instruction: 'Take 1 tablet by mouth every morning on an empty stomach, 30 to 60 minutes before breakfast.',
      repeat: { frequency: 1, period: 1, periodUnit: 'd', when: ['ACM'] },
      reason: 'Hypothyroidism',
      supply: { quantity: 90, days: 90, refills: 2, filledDaysAgo: 30 },
    },
    {
      id: 'rx-lisinopril-10',
      code: concept('lisinopril 10 MG Oral Tablet', [SYSTEMS.rxnorm, '314076']),
      status: 'stopped',
      startDaysAgo: 3300,
      endDaysAgo: 330,
      instruction: 'Take 1 tablet by mouth every morning.',
      repeat: { frequency: 1, period: 1, periodUnit: 'd', when: ['MORN'] },
      reason: 'High blood pressure',
    },
    {
      id: 'rx-atorvastatin-20',
      code: concept('atorvastatin 20 MG Oral Tablet', [SYSTEMS.rxnorm, '617310']),
      status: 'stopped',
      startDaysAgo: 760,
      endDaysAgo: 390,
      instruction: 'Take 1 tablet by mouth at bedtime.',
      repeat: { frequency: 1, period: 1, periodUnit: 'd', when: ['HS'] },
      reason: 'High cholesterol',
    },
    {
      id: 'rx-amoxicillin',
      code: { text: 'amoxicillin 500 MG Oral Capsule' },
      status: 'completed',
      startDaysAgo: 1380,
      endDaysAgo: 1373,
      instruction: 'Take 2 capsules by mouth three times a day for 7 days.',
      repeat: { frequency: 3, period: 1, periodUnit: 'd' },
      reason: 'Pneumonia',
    },
  ]

  for (const rx of prescriptions) {
    resources.push({
      resourceType: 'MedicationRequest',
      id: rx.id,
      status: rx.status,
      intent: 'order',
      medicationCodeableConcept: rx.code,
      subject: PATIENT,
      authoredOn: ago(rx.startDaysAgo),
      requester: { display: SAMPLE_CLINICIAN },
      reasonCode: rx.reason ? [{ text: rx.reason }] : undefined,
      dosageInstruction: [
        {
          text: rx.instruction,
          timing: {
            repeat: {
              ...rx.repeat,
              boundsPeriod: {
                start: ago(rx.startDaysAgo),
                ...(rx.endDaysAgo === undefined ? {} : { end: ago(rx.endDaysAgo) }),
              },
            },
          },
        },
      ],
      dispenseRequest: rx.supply
        ? {
            quantity: { value: rx.supply.quantity },
            expectedSupplyDuration: { value: rx.supply.days, unit: 'days', system: SYSTEMS.ucum, code: 'd' },
            numberOfRepeatsAllowed: rx.supply.refills,
          }
        : undefined,
    })
    if (rx.supply) {
      resources.push({
        resourceType: 'MedicationDispense',
        id: `fill-${rx.id}`,
        status: 'completed',
        medicationCodeableConcept: rx.code,
        subject: PATIENT,
        authorizingPrescription: [{ reference: `MedicationRequest/${rx.id}` }],
        whenHandedOver: ago(rx.supply.filledDaysAgo),
        quantity: { value: rx.supply.quantity },
        daysSupply: { value: rx.supply.days, unit: 'days', system: SYSTEMS.ucum, code: 'd' },
      })
    }
  }

  // Things the patient takes without a prescription, as reported at a visit.
  resources.push(
    {
      resourceType: 'MedicationStatement',
      id: 'home-vitd',
      status: 'active',
      medicationCodeableConcept: { text: 'cholecalciferol (vitamin D3) 2000 UNT Oral Capsule' },
      subject: PATIENT,
      effectivePeriod: { start: ago(395) },
      dosage: [
        {
          text: 'Take 1 capsule by mouth once a day.',
          timing: { repeat: { frequency: 1, period: 1, periodUnit: 'd', when: ['MORN'] } },
        },
      ],
    },
    {
      resourceType: 'MedicationStatement',
      id: 'home-cetirizine',
      status: 'active',
      medicationCodeableConcept: { text: 'cetirizine hydrochloride 10 MG Oral Tablet' },
      subject: PATIENT,
      effectivePeriod: { start: ago(1500) },
      dosage: [{ text: 'Take 1 tablet by mouth once a day as needed for allergy symptoms.', asNeededBoolean: true }],
    },
  )

  /* ---- Vaccines ---- */
  const vaccine = (id: string, code: FhirCodeableConcept, days: number): Resource => ({
    resourceType: 'Immunization',
    id,
    status: 'completed',
    vaccineCode: code,
    patient: PATIENT,
    occurrenceDateTime: ago(days),
  })
  const flu = concept('Influenza, seasonal, injectable, preservative free', [SYSTEMS.cvx, '140'])
  resources.push(
    vaccine('imm-flu-1', flu, 45),
    vaccine('imm-flu-2', flu, 410),
    vaccine('imm-flu-3', flu, 780),
    vaccine('imm-covid', { text: 'COVID-19 vaccine, mRNA' }, 410),
    vaccine('imm-zoster-2', concept('Zoster vaccine, recombinant', [SYSTEMS.cvx, '187']), 430),
    vaccine('imm-zoster-1', concept('Zoster vaccine, recombinant', [SYSTEMS.cvx, '187']), 500),
    vaccine('imm-tdap', concept('Tdap', [SYSTEMS.cvx, '115']), 2600),
  )

  /* ---- Screenings and exams ---- */
  const procedure = (id: string, code: FhirCodeableConcept, days: number): Resource => ({
    resourceType: 'Procedure',
    id,
    status: 'completed',
    code,
    subject: PATIENT,
    performedDateTime: ago(days),
  })
  resources.push(
    procedure('proc-foot', concept('Diabetic foot examination', [SYSTEMS.snomed, '401191002']), 14),
    procedure('proc-eye', concept('Diabetic retinopathy screening', [SYSTEMS.snomed, '134395001']), 425),
    procedure('proc-mammo', concept('Screening mammography, bilateral', [SYSTEMS.snomed, '71651007', 'Mammography (procedure)']), 790),
    procedure('proc-cervical', { text: 'Cervical cancer screening, Pap and HPV co-test' }, 1300),
    procedure('proc-colonoscopy', concept('Colonoscopy', [SYSTEMS.snomed, '73761001']), 1900),
  )

  /* ---- Allergy ---- */
  resources.push({
    resourceType: 'AllergyIntolerance',
    id: 'allergy-sulfa',
    clinicalStatus: {
      coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: 'active' }],
    },
    code: { text: 'Sulfa antibiotics' },
    patient: PATIENT,
    reaction: [{ manifestation: [{ text: 'Hives' }] }],
  })

  /* ---- Next visit ---- */
  resources.push({
    resourceType: 'Appointment',
    id: 'appt-followup',
    status: 'booked',
    description: 'Diabetes follow-up visit',
    start: at(-18, 9, 40),
    end: at(-18, 10, 10),
    patientInstruction: 'Bring your home blood pressure readings and your medicine list.',
    participant: [
      { actor: { reference: 'Practitioner/sample-pcp', display: SAMPLE_CLINICIAN } },
      { actor: { reference: 'Location/sample-clinic', display: SAMPLE_SOURCE_NAME } },
      { actor: PATIENT },
    ],
  })

  return {
    resourceType: 'Bundle',
    type: 'collection',
    entry: resources.map((resource) => ({ fullUrl: `urn:sample:${resource.resourceType}/${resource.id}`, resource })),
  }
}

/**
 * A second, small record from a different (also fictional) clinic. Importing
 * it shows two sources merging: the eye exam it contains clears the
 * "eye exam overdue" reminder raised from the first record.
 */
export const EXAMPLE_FILE_SOURCE_NAME = 'Northgate Eye Care'

export function buildExampleFileBundle(now: Date): FhirBundle {
  const today = startOfDay(now)
  const ago = (days: number) => isoDate(addDays(today, -days))
  const resources: Resource[] = [
    {
      resourceType: 'Patient',
      id: 'eye-patient',
      name: [{ use: 'official', family: 'Ellis', given: ['Maya'] }],
      gender: 'female',
    },
    {
      resourceType: 'Procedure',
      id: 'eye-screening',
      status: 'completed',
      code: concept('Diabetic retinopathy screening', [SYSTEMS.snomed, '134395001']),
      subject: { reference: 'Patient/eye-patient' },
      performedDateTime: ago(20),
    },
    {
      resourceType: 'Observation',
      id: 'eye-result',
      status: 'final',
      category: category('http://terminology.hl7.org/CodeSystem/observation-category', 'laboratory'),
      code: { text: 'Retinal photo result' },
      subject: { reference: 'Patient/eye-patient' },
      effectiveDateTime: ago(20),
      valueString: 'No signs of diabetic eye disease',
    },
  ]
  return {
    resourceType: 'Bundle',
    type: 'collection',
    entry: resources.map((resource) => ({ fullUrl: `urn:example:${resource.resourceType}/${resource.id}`, resource })),
  }
}
