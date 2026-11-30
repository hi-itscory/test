import type { Target, TrackerId } from '../domain/types'

/**
 * The reframed problem list.
 *
 * A clinician's problem list is a set of billing-grade diagnoses
 * ("Type 2 diabetes mellitus without complications, E11.9"). A patient needs
 * the same facts organised differently: what is this, how is it going, what am
 * I doing about it, and what's next. Each TopicDef carries that framing for one
 * condition and says which numbers, medicines and check-ups belong to it.
 */

export type TopicIcon =
  | 'droplet'
  | 'heart'
  | 'activity'
  | 'gauge'
  | 'sun'
  | 'scale'
  | 'bean'
  | 'wind'
  | 'smile'
  | 'flame'
  | 'bone'
  | 'flower'
  | 'zap'
  | 'moon'
  | 'stethoscope'

export interface CodeRef {
  system: 'snomed' | 'cpt' | 'loinc' | 'cvx' | 'icd10'
  code: string
}

/** One way a check-up can be satisfied, and how long it then lasts. */
export interface RoutineOption {
  everyMonths: number
  codes?: CodeRef[]
  pattern?: RegExp
  /** Satisfied by having a result for this metric. */
  metric?: string
  /** Number of doses needed (vaccines given as a series). */
  doses?: number
  note?: string
}

export interface RoutineDef {
  id: string
  label: string
  why: string
  kind: 'test' | 'exam' | 'vaccine' | 'screening'
  options: RoutineOption[]
  /** A one-time series (e.g. shingles vaccine) rather than something repeated. */
  once?: boolean
}

export interface TopicMetric {
  metric: string
  goal?: Target
  goalNote?: string
  primary?: boolean
}

export interface TopicDef {
  id: string
  /** What a patient would call it. */
  name: string
  /** What "managing this" means, in a phrase. */
  focus: string
  about: string
  icon: TopicIcon
  match: { snomed?: string[]; icd10?: string[]; pattern?: RegExp; exclude?: RegExp }
  metrics?: TopicMetric[]
  routines?: RoutineDef[]
  trackers?: TrackerId[]
}

const snomed = (code: string): CodeRef => ({ system: 'snomed', code })
const cpt = (code: string): CodeRef => ({ system: 'cpt', code })

const GOAL_NOTE = 'A common goal for many adults. Yours may be different — your care team sets it with you.'

export const TOPICS: TopicDef[] = [
  {
    id: 'diabetes-t2',
    name: 'Type 2 diabetes',
    focus: 'Keeping blood sugar in a healthy range',
    about:
      'With type 2 diabetes, your body has trouble using insulin, so sugar builds up in your blood. Keeping blood sugar, blood pressure and cholesterol near your goals protects your eyes, kidneys, nerves and heart.',
    icon: 'droplet',
    match: {
      snomed: ['44054006'],
      icd10: ['E11'],
      pattern: /type (2|ii) diabetes|diabetes mellitus,? type (2|ii)|\bt2dm\b/i,
    },
    metrics: [
      { metric: 'a1c', goal: { high: 7, exclusiveHigh: true }, goalNote: GOAL_NOTE, primary: true },
      { metric: 'glucose-fasting', goal: { low: 80, high: 130 }, goalNote: 'A common before-meal goal for adults with diabetes.' },
      { metric: 'glucose-home', goal: { low: 80, high: 130 }, goalNote: 'A common before-meal goal for adults with diabetes.' },
      { metric: 'uacr' },
      { metric: 'egfr' },
    ],
    routines: [
      {
        id: 'dm-a1c',
        label: 'A1c blood test',
        why: 'Usually checked every 3 to 6 months to see whether your plan is working.',
        kind: 'test',
        options: [{ everyMonths: 6, metric: 'a1c' }],
      },
      {
        id: 'dm-eye',
        label: 'Diabetes eye exam',
        why: 'A yearly look at the back of the eye catches diabetes-related changes early, while they are treatable.',
        kind: 'exam',
        options: [
          {
            everyMonths: 12,
            codes: [snomed('134395001'), cpt('92250'), cpt('92227'), cpt('92228'), cpt('2022F'), cpt('2024F'), cpt('2026F')],
            pattern: /retin|diabetic eye|dilated eye|eye exam/i,
          },
        ],
      },
      {
        id: 'dm-kidney',
        label: 'Kidney urine test',
        why: 'A yearly urine test looks for early signs of strain on the kidneys.',
        kind: 'test',
        options: [{ everyMonths: 12, metric: 'uacr' }],
      },
      {
        id: 'dm-foot',
        label: 'Foot exam',
        why: 'A yearly foot check looks for changes in feeling or circulation.',
        kind: 'exam',
        options: [{ everyMonths: 12, codes: [snomed('401191002'), cpt('2028F')], pattern: /foot exam/i }],
      },
    ],
    trackers: ['glucose', 'weight', 'steps'],
  },
  {
    id: 'prediabetes',
    name: 'Prediabetes',
    focus: 'Keeping blood sugar from creeping up',
    about:
      'Your blood sugar is higher than usual but not in the diabetes range. Movement, food choices and modest weight loss can bring it back down — many people never go on to develop diabetes.',
    icon: 'droplet',
    match: { snomed: ['15777000', '714628002'], icd10: ['R73.03', 'R73.0'], pattern: /pre-?diabet|impaired fasting glucose/i },
    metrics: [
      { metric: 'a1c', goal: { high: 5.7, exclusiveHigh: true }, primary: true },
      { metric: 'glucose-fasting' },
    ],
    routines: [
      {
        id: 'predm-a1c',
        label: 'A1c blood test',
        why: 'Checked about once a year to see which way things are heading.',
        kind: 'test',
        options: [{ everyMonths: 12, metric: 'a1c' }],
      },
    ],
    trackers: ['weight', 'steps'],
  },
  {
    id: 'hypertension',
    name: 'High blood pressure',
    focus: 'Keeping blood pressure in a safe range',
    about:
      'High blood pressure usually has no symptoms, but over the years it strains your heart, brain, kidneys and blood vessels. Medicine, movement, less salt and checking at home all help bring it down.',
    icon: 'heart',
    match: {
      snomed: ['38341003', '59621000'],
      icd10: ['I10', 'I11', 'I12', 'I13'],
      pattern: /hypertensi|high blood pressure/i,
      exclude: /pulmonary|ocular|portal|intracranial|gestational|white coat/i,
    },
    metrics: [
      {
        metric: 'bp',
        goal: { high: 130, high2: 80, exclusiveHigh: true },
        goalNote: 'Under 130/80 is a common goal. Yours may be different — your care team sets it with you.',
        primary: true,
      },
    ],
    trackers: ['bp'],
  },
  {
    id: 'cholesterol',
    name: 'High cholesterol',
    focus: 'Lowering cholesterol to protect your heart',
    about:
      'Too much LDL (“bad”) cholesterol can build up in artery walls and raise the risk of heart attack and stroke. Medicine, food choices and activity bring it down.',
    icon: 'activity',
    match: { snomed: ['55822004', '13644009'], icd10: ['E78'], pattern: /hyperlipid|hypercholesterol|dyslipid|high cholesterol/i },
    metrics: [
      {
        metric: 'ldl',
        goal: { high: 100, exclusiveHigh: true },
        goalNote: 'Under 100 is a common goal; some people aim lower. Your care team sets it with you.',
        primary: true,
      },
      { metric: 'hdl' },
      { metric: 'trig' },
      { metric: 'chol-total' },
    ],
    routines: [
      {
        id: 'lipid-test',
        label: 'Cholesterol blood test',
        why: 'Checked about once a year to make sure treatment is still working.',
        kind: 'test',
        options: [{ everyMonths: 12, metric: 'ldl' }],
      },
    ],
  },
  {
    id: 'hypothyroid',
    name: 'Underactive thyroid',
    focus: 'Keeping thyroid hormone at the right level',
    about:
      'Your thyroid isn’t making enough hormone, which can slow your body down — tiredness, feeling cold, weight changes. A daily thyroid pill replaces what’s missing, and the TSH blood test shows whether the dose is right.',
    icon: 'gauge',
    match: { snomed: ['40930008'], icd10: ['E03', 'E02', 'E89.0'], pattern: /hypothyroid/i },
    metrics: [{ metric: 'tsh', primary: true }, { metric: 'ft4' }],
    routines: [
      {
        id: 'tsh-test',
        label: 'Thyroid blood test (TSH)',
        why: 'Checked about once a year, and 6 to 8 weeks after any dose change.',
        kind: 'test',
        options: [{ everyMonths: 12, metric: 'tsh' }],
      },
    ],
  },
  {
    id: 'vitamin-d',
    name: 'Low vitamin D',
    focus: 'Bringing vitamin D back up',
    about:
      'Vitamin D helps your body absorb calcium and keeps bones and muscles strong. Low levels are common and are usually treated with a daily supplement.',
    icon: 'sun',
    match: { snomed: ['34713006'], icd10: ['E55'], pattern: /vitamin d (deficien|insufficien)|hypovitaminosis d/i },
    metrics: [{ metric: 'vitd', primary: true }],
  },
  {
    id: 'weight',
    name: 'Weight',
    focus: 'Working toward a weight that’s healthy for you',
    about:
      'Your chart lists weight as a health factor because it affects blood pressure, blood sugar, joints and sleep. Small, steady changes add up — and the trend matters more than any single weigh-in.',
    icon: 'scale',
    match: {
      snomed: ['414916001', '162864005', '408512008'],
      icd10: ['E66', 'Z68.3', 'Z68.4'],
      pattern: /obes|overweight|body mass index (3|4)\d/i,
    },
    metrics: [{ metric: 'weight', primary: true }, { metric: 'bmi' }],
    trackers: ['weight', 'steps'],
  },
  {
    id: 'ckd',
    name: 'Chronic kidney disease',
    focus: 'Protecting your kidneys',
    about:
      'Your kidneys are filtering less well than they should. Keeping blood pressure and blood sugar at goal, and avoiding medicines that are hard on the kidneys, helps slow things down.',
    icon: 'bean',
    match: {
      snomed: ['709044004', '431855005', '431856006', '433144002', '431857002', '433146000'],
      icd10: ['N18'],
      pattern: /chronic kidney disease|\bckd\b/i,
    },
    metrics: [{ metric: 'egfr', primary: true }, { metric: 'uacr' }, { metric: 'potassium' }, { metric: 'creatinine' }],
    routines: [
      {
        id: 'ckd-blood',
        label: 'Kidney blood test',
        why: 'Checked at least once a year to follow your kidney function.',
        kind: 'test',
        options: [{ everyMonths: 12, metric: 'egfr' }],
      },
      {
        id: 'ckd-urine',
        label: 'Kidney urine test',
        why: 'Checked at least once a year to look for protein in the urine.',
        kind: 'test',
        options: [{ everyMonths: 12, metric: 'uacr' }],
      },
    ],
    trackers: ['bp'],
  },
  {
    id: 'cad',
    name: 'Coronary artery disease',
    focus: 'Protecting your heart',
    about:
      'The arteries that feed your heart have narrowed. Medicines, activity, not smoking, and keeping cholesterol and blood pressure low all protect against a heart attack.',
    icon: 'heart',
    match: { snomed: ['53741008'], icd10: ['I25'], pattern: /coronary (artery|heart) disease|ischemic heart disease/i },
    metrics: [
      { metric: 'ldl', goal: { high: 70, exclusiveHigh: true }, goalNote: 'Under 70 is a common goal with heart disease.', primary: true },
      { metric: 'bp', goal: { high: 130, high2: 80, exclusiveHigh: true } },
    ],
  },
  {
    id: 'heart-failure',
    name: 'Heart failure',
    focus: 'Helping your heart pump comfortably',
    about:
      'Your heart isn’t pumping as strongly as it should, so fluid can build up. Daily weights, medicines and watching salt help you stay ahead of it.',
    icon: 'heart',
    match: { snomed: ['84114007', '88805009'], icd10: ['I50'], pattern: /heart failure/i },
    metrics: [{ metric: 'weight', primary: true }, { metric: 'bp' }],
    trackers: ['weight', 'bp'],
  },
  {
    id: 'afib',
    name: 'Irregular heartbeat (AFib)',
    focus: 'Keeping your heart rhythm and stroke risk in check',
    about:
      'In atrial fibrillation the top chambers of the heart beat out of rhythm. Treatment aims to control the heart rate and prevent blood clots.',
    icon: 'activity',
    match: { snomed: ['49436004'], icd10: ['I48'], pattern: /atrial fibrillation/i },
    metrics: [{ metric: 'hr', primary: true }],
  },
  {
    id: 'anemia',
    name: 'Anemia',
    focus: 'Building your red blood cells back up',
    about:
      'You have fewer red blood cells, or less hemoglobin, than usual, which can leave you tired or short of breath. Treatment depends on the cause — low iron is the most common.',
    icon: 'droplet',
    match: { snomed: ['271737000', '87522002'], icd10: ['D50', 'D51', 'D52', 'D53', 'D64'], pattern: /an(a)?emia/i },
    metrics: [{ metric: 'hgb', primary: true }, { metric: 'ferritin' }],
  },
  {
    id: 'gout',
    name: 'Gout',
    focus: 'Preventing flares',
    about: 'Uric acid crystals in a joint cause sudden pain and swelling. Keeping uric acid low prevents flares.',
    icon: 'bone',
    match: { snomed: ['90560007'], icd10: ['M10'], pattern: /\bgout/i },
    metrics: [{ metric: 'uric', goal: { high: 6, exclusiveHigh: true }, goalNote: 'Under 6 is the usual goal to prevent flares.', primary: true }],
  },
  {
    id: 'asthma',
    name: 'Asthma',
    focus: 'Breathing easily',
    about:
      'Your airways are sensitive and can tighten, causing wheezing, coughing or shortness of breath. A controller inhaler prevents symptoms; a rescue inhaler relieves them.',
    icon: 'wind',
    match: { snomed: ['195967001'], icd10: ['J45'], pattern: /asthma/i },
  },
  {
    id: 'copd',
    name: 'COPD',
    focus: 'Protecting your breathing',
    about: 'Long-term damage to the lungs makes it harder to move air in and out. Inhalers, staying active and not smoking help most.',
    icon: 'wind',
    match: { snomed: ['13645005'], icd10: ['J44'], pattern: /chronic obstructive|\bcopd\b|emphysema/i },
  },
  {
    id: 'depression',
    name: 'Depression',
    focus: 'Looking after your mood',
    about:
      'Depression is a medical condition that affects mood, energy, sleep and interest in things. It is common and treatable — with therapy, medicine or both.',
    icon: 'smile',
    match: { snomed: ['35489007', '370143000', '36923009'], icd10: ['F32', 'F33'], pattern: /depress/i },
  },
  {
    id: 'anxiety',
    name: 'Anxiety',
    focus: 'Feeling steadier day to day',
    about: 'Worry or fear that is hard to switch off and gets in the way of daily life. Therapy, medicine and daily habits all help.',
    icon: 'smile',
    match: { snomed: ['197480006', '21897009'], icd10: ['F41'], pattern: /anxiety/i },
  },
  {
    id: 'gerd',
    name: 'Acid reflux',
    focus: 'Keeping heartburn under control',
    about: 'Stomach acid flows back up toward your throat, causing heartburn. Meal timing, food choices and acid-lowering medicine help.',
    icon: 'flame',
    match: { snomed: ['235595009'], icd10: ['K21'], pattern: /reflux|\bgerd\b/i },
  },
  {
    id: 'osteoarthritis',
    name: 'Osteoarthritis',
    focus: 'Keeping your joints moving comfortably',
    about: 'The cushioning in a joint has worn down, causing pain and stiffness. Staying active and strong is the main treatment.',
    icon: 'bone',
    match: { snomed: ['396275006', '239873007', '239872002'], icd10: ['M15', 'M16', 'M17', 'M18', 'M19'], pattern: /osteoarthr/i },
  },
  {
    id: 'osteoporosis',
    name: 'Thinning bones (osteoporosis)',
    focus: 'Keeping your bones strong',
    about: 'Your bones have become less dense and break more easily. Medicine, calcium, vitamin D and weight-bearing exercise protect them.',
    icon: 'bone',
    match: { snomed: ['64859006'], icd10: ['M81', 'M80'], pattern: /osteoporosis/i },
  },
  {
    id: 'allergies',
    name: 'Seasonal allergies',
    focus: 'Keeping allergy symptoms in check',
    about: 'Your immune system overreacts to pollen, dust or pets, causing sneezing, a runny nose and itchy eyes.',
    icon: 'flower',
    match: {
      snomed: ['61582004', '367498001', '232353008'],
      icd10: ['J30'],
      pattern: /allergic rhinitis|hay fever|seasonal allerg/i,
    },
  },
  {
    id: 'migraine',
    name: 'Migraines',
    focus: 'Having fewer, shorter headaches',
    about: 'Strong headaches, often with nausea or sensitivity to light. Knowing your triggers and treating early both help.',
    icon: 'zap',
    match: { snomed: ['37796009'], icd10: ['G43'], pattern: /migraine/i },
  },
  {
    id: 'sleep-apnea',
    name: 'Sleep apnea',
    focus: 'Sleeping and breathing well at night',
    about: 'Your breathing pauses during sleep, leaving you tired and straining your heart. CPAP or other treatments keep the airway open.',
    icon: 'moon',
    match: { snomed: ['78275009', '73430006'], icd10: ['G47.3'], pattern: /sleep apn/i },
    trackers: ['sleep'],
  },
  {
    id: 'pneumonia',
    name: 'Pneumonia',
    focus: 'A lung infection',
    about: 'An infection in the lungs, usually treated with antibiotics and rest.',
    icon: 'wind',
    match: { snomed: ['233604007'], icd10: ['J18', 'J15', 'J13'], pattern: /pneumonia/i },
  },
  {
    id: 'wrist-fracture',
    name: 'Broken wrist',
    focus: 'A healed injury',
    about: 'A break in the forearm bone near the wrist.',
    icon: 'bone',
    match: { icd10: ['S52.5', 'S62'], pattern: /fracture.*(radius|wrist)|(radius|wrist).*fracture/i },
  },
]

export function topicDef(id: string): TopicDef | undefined {
  return TOPICS.find((t) => t.id === id)
}

const ICD10 = /icd-?10/i
const SNOMED = /snomed/i

export function findTopicDef(codings: { system?: string; code?: string }[], text: string): TopicDef | undefined {
  for (const def of TOPICS) {
    for (const coding of codings) {
      if (!coding.code) continue
      const system = coding.system ?? ''
      if (SNOMED.test(system) && def.match.snomed?.includes(coding.code)) return def
      if (ICD10.test(system) && def.match.icd10?.some((prefix) => coding.code!.toUpperCase().startsWith(prefix))) return def
    }
  }
  if (!text) return undefined
  return TOPICS.find((def) => def.match.pattern?.test(text) && !def.match.exclude?.test(text))
}

/** Tidy a chart diagnosis for display when we have no plain-language entry for it. */
export function tidyChartName(text: string): string {
  return text
    .replace(/\s*\((disorder|finding|situation|procedure|morphologic abnormality)\)\s*$/i, '')
    .replace(/,\s*unspecified.*$/i, '')
    .trim()
}
