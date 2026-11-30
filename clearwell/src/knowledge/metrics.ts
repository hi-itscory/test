import type { Sex, Target } from '../domain/types'

/**
 * Plain-language dictionary for lab tests and vital signs.
 *
 * Records identify a test by LOINC code; this maps the code (or, failing that,
 * the test name) to words a patient would use. Ranges here are typical adult
 * values and are only a fallback — the range printed by the patient's own lab
 * always wins.
 */

export type GroupId =
  | 'blood-sugar'
  | 'heart'
  | 'kidney'
  | 'liver'
  | 'blood'
  | 'thyroid'
  | 'vitamins'
  | 'vitals'
  | 'activity'
  | 'other'

export interface Group {
  id: GroupId
  label: string
  blurb: string
}

export const LAB_GROUPS: Group[] = [
  { id: 'blood-sugar', label: 'Blood sugar', blurb: 'How your body is handling sugar' },
  { id: 'heart', label: 'Cholesterol', blurb: 'Fats in your blood that affect your heart' },
  { id: 'kidney', label: 'Kidneys & body salts', blurb: 'How well your kidneys filter, and your salt balance' },
  { id: 'liver', label: 'Liver', blurb: 'Signs of how your liver is doing' },
  { id: 'thyroid', label: 'Thyroid', blurb: 'The gland that sets your body’s pace' },
  { id: 'blood', label: 'Blood counts', blurb: 'The cells that carry oxygen, fight infection and clot' },
  { id: 'vitamins', label: 'Vitamins & minerals', blurb: 'Nutrients your body needs' },
  { id: 'other', label: 'Other results', blurb: 'Everything else in your record' },
]

export interface MetricDef {
  id: string
  loinc: string[]
  /** Fallback when a record has no LOINC code. */
  pattern?: RegExp
  /** The name on a lab report, e.g. "A1c". */
  name: string
  /** What a patient would call it, e.g. "Average blood sugar". */
  friendly: string
  group: GroupId
  unit: string
  decimals: number
  about: string
  high?: string
  low?: string
  range?: Target
  rangeBySex?: Partial<Record<Sex, Target>>
  /** Which direction is generally the healthier one. Leave unset when "in range" is the aim. */
  better?: 'lower' | 'higher'
  kind?: 'bp'
}

export const METRICS: MetricDef[] = [
  /* ---- Blood sugar ---- */
  {
    id: 'a1c',
    loinc: ['4548-4', '17856-6', '41995-2'],
    pattern: /a1c|glycated h(a)?emoglobin|glycohemoglobin/i,
    name: 'A1c',
    friendly: 'Average blood sugar',
    group: 'blood-sugar',
    unit: '%',
    decimals: 1,
    about:
      'Your average blood sugar over the past 2 to 3 months. Unlike a finger-stick, it isn’t thrown off by what you ate today.',
    high: 'A higher number means blood sugar has been running higher on average.',
    range: { high: 5.7, exclusiveHigh: true },
    better: 'lower',
  },
  {
    id: 'glucose-fasting',
    loinc: ['1558-6'],
    pattern: /fasting glucose|glucose.*fasting/i,
    name: 'Fasting glucose',
    friendly: 'Fasting blood sugar',
    group: 'blood-sugar',
    unit: 'mg/dL',
    decimals: 0,
    about: 'The sugar in your blood after not eating for at least 8 hours — a snapshot of one moment.',
    high: 'One high reading can happen after a meal, illness or stress; the pattern over time matters more.',
    low: 'Low blood sugar can cause shakiness, sweating or confusion.',
    range: { low: 70, high: 99 },
    better: 'lower',
  },
  {
    id: 'glucose',
    loinc: ['2345-7', '2339-0'],
    pattern: /^glucose\b/i,
    name: 'Glucose',
    friendly: 'Blood sugar',
    group: 'blood-sugar',
    unit: 'mg/dL',
    decimals: 0,
    about: 'The sugar in your blood at the moment the sample was taken.',
    high: 'It runs higher after eating, so it matters whether you were fasting.',
    low: 'Low blood sugar can cause shakiness, sweating or confusion.',
    range: { low: 70, high: 99 },
    better: 'lower',
  },

  /* ---- Cholesterol ---- */
  {
    id: 'ldl',
    loinc: ['13457-7', '18262-6', '2089-1'],
    pattern: /\bldl\b/i,
    name: 'LDL',
    friendly: '“Bad” cholesterol',
    group: 'heart',
    unit: 'mg/dL',
    decimals: 0,
    about: 'The cholesterol that can build up in artery walls. Lowering it lowers the risk of heart attack and stroke.',
    high: 'Higher LDL over many years raises heart and stroke risk.',
    range: { high: 100, exclusiveHigh: true },
    better: 'lower',
  },
  {
    id: 'hdl',
    loinc: ['2085-9'],
    pattern: /\bhdl\b/i,
    name: 'HDL',
    friendly: '“Good” cholesterol',
    group: 'heart',
    unit: 'mg/dL',
    decimals: 0,
    about: 'The cholesterol that helps carry extra cholesterol away from your arteries. Here, higher is better.',
    low: 'Regular activity and not smoking help raise it.',
    range: { low: 40 },
    rangeBySex: { female: { low: 50 }, male: { low: 40 } },
    better: 'higher',
  },
  {
    id: 'trig',
    loinc: ['2571-8'],
    pattern: /triglyceride/i,
    name: 'Triglycerides',
    friendly: 'Blood fats',
    group: 'heart',
    unit: 'mg/dL',
    decimals: 0,
    about: 'A type of fat in your blood. It rises after meals and with sugar, alcohol and extra weight.',
    high: 'It can be higher if you weren’t fasting before the test.',
    range: { high: 150, exclusiveHigh: true },
    better: 'lower',
  },
  {
    id: 'chol-total',
    loinc: ['2093-3'],
    pattern: /total cholesterol|cholesterol,? total|^cholesterol\b/i,
    name: 'Total cholesterol',
    friendly: 'Total cholesterol',
    group: 'heart',
    unit: 'mg/dL',
    decimals: 0,
    about: 'All the cholesterol in your blood added together. LDL and HDL tell you more than the total does.',
    range: { high: 200, exclusiveHigh: true },
    better: 'lower',
  },
  {
    id: 'non-hdl',
    loinc: ['43396-1'],
    pattern: /non[- ]?hdl/i,
    name: 'Non-HDL cholesterol',
    friendly: 'All “bad” cholesterol',
    group: 'heart',
    unit: 'mg/dL',
    decimals: 0,
    about: 'Total cholesterol minus the “good” HDL — everything that can clog arteries.',
    range: { high: 130, exclusiveHigh: true },
    better: 'lower',
  },

  /* ---- Kidneys & body salts ---- */
  {
    id: 'egfr',
    loinc: ['98979-8', '62238-1', '33914-3', '48642-3', '48643-1', '77147-7', '88293-6', '88294-4'],
    pattern: /\begfr\b|glomerular filtration/i,
    name: 'eGFR',
    friendly: 'Kidney function',
    group: 'kidney',
    unit: 'mL/min',
    decimals: 0,
    about:
      'An estimate of how well your kidneys filter your blood, worked out from your creatinine, age and sex. Higher is better.',
    low: '60 or above is usually considered fine when there are no other signs of kidney trouble.',
    range: { low: 60 },
    better: 'higher',
  },
  {
    id: 'creatinine',
    loinc: ['2160-0', '38483-4'],
    pattern: /^creatinine\b(?!.*urine)/i,
    name: 'Creatinine',
    friendly: 'Kidney waste marker',
    group: 'kidney',
    unit: 'mg/dL',
    decimals: 2,
    about: 'A waste product from your muscles that your kidneys clear. It is used to calculate kidney function (eGFR).',
    high: 'It can rise when the kidneys are filtering less, and with dehydration or a lot of muscle.',
    range: { low: 0.6, high: 1.3 },
    rangeBySex: { female: { low: 0.5, high: 1.1 }, male: { low: 0.7, high: 1.3 } },
  },
  {
    id: 'uacr',
    loinc: ['9318-7', '14959-1'],
    pattern: /albumin\s*\/\s*creat|microalbumin.*creat|\buacr\b/i,
    name: 'UACR',
    friendly: 'Protein in urine',
    group: 'kidney',
    unit: 'mg/g',
    decimals: 0,
    about: 'Checks for small amounts of protein leaking into your urine — one of the earliest signs of strain on the kidneys.',
    high: 'It is usually repeated to confirm, because exercise, fever or infection can raise it for a while.',
    range: { high: 30, exclusiveHigh: true },
    better: 'lower',
  },
  {
    id: 'bun',
    loinc: ['3094-0', '6299-2'],
    pattern: /\bbun\b|urea nitrogen/i,
    name: 'BUN',
    friendly: 'Urea (kidney waste marker)',
    group: 'kidney',
    unit: 'mg/dL',
    decimals: 0,
    about: 'Another waste product your kidneys clear. It also shifts with how much protein you eat and how hydrated you are.',
    range: { low: 7, high: 20 },
  },
  {
    id: 'potassium',
    loinc: ['2823-3', '6298-4'],
    pattern: /potassium(?!.*urine)/i,
    name: 'Potassium',
    friendly: 'Potassium',
    group: 'kidney',
    unit: 'mmol/L',
    decimals: 1,
    about: 'A body salt your heart and muscles need to work properly. Some blood pressure medicines can raise or lower it.',
    range: { low: 3.5, high: 5.1 },
  },
  {
    id: 'sodium',
    loinc: ['2951-2', '2947-0'],
    pattern: /sodium(?!.*urine)/i,
    name: 'Sodium',
    friendly: 'Sodium',
    group: 'kidney',
    unit: 'mmol/L',
    decimals: 0,
    about: 'A body salt that reflects your balance of salt and water — not how much salt you eat.',
    range: { low: 135, high: 145 },
  },
  {
    id: 'chloride',
    loinc: ['2075-0'],
    pattern: /chloride/i,
    name: 'Chloride',
    friendly: 'Chloride',
    group: 'kidney',
    unit: 'mmol/L',
    decimals: 0,
    about: 'A body salt that travels with sodium and helps keep fluids balanced.',
    range: { low: 98, high: 107 },
  },
  {
    id: 'co2',
    loinc: ['2028-9', '1963-8'],
    pattern: /carbon dioxide|bicarbonate|\bco2\b/i,
    name: 'CO₂ (bicarbonate)',
    friendly: 'Acid balance',
    group: 'kidney',
    unit: 'mmol/L',
    decimals: 0,
    about: 'Shows the balance of acid in your blood, which your kidneys and lungs keep steady.',
    range: { low: 22, high: 29 },
  },
  {
    id: 'calcium',
    loinc: ['17861-6'],
    pattern: /^calcium\b/i,
    name: 'Calcium',
    friendly: 'Calcium',
    group: 'kidney',
    unit: 'mg/dL',
    decimals: 1,
    about: 'A mineral for bones, nerves and muscles. Blood levels are tightly controlled by your body.',
    range: { low: 8.6, high: 10.2 },
  },

  /* ---- Liver ---- */
  {
    id: 'alt',
    loinc: ['1742-6', '1743-4'],
    pattern: /\balt\b|alanine aminotransferase|sgpt/i,
    name: 'ALT',
    friendly: 'Liver enzyme (ALT)',
    group: 'liver',
    unit: 'U/L',
    decimals: 0,
    about: 'An enzyme that leaks into the blood when liver cells are irritated — by fat in the liver, alcohol or some medicines.',
    range: { high: 40 },
    better: 'lower',
  },
  {
    id: 'ast',
    loinc: ['1920-8', '30239-8'],
    pattern: /\bast\b|aspartate aminotransferase|sgot/i,
    name: 'AST',
    friendly: 'Liver enzyme (AST)',
    group: 'liver',
    unit: 'U/L',
    decimals: 0,
    about: 'An enzyme found in the liver and in muscle. It is read together with ALT.',
    range: { high: 40 },
    better: 'lower',
  },
  {
    id: 'alp',
    loinc: ['6768-6'],
    pattern: /alkaline phosphatase/i,
    name: 'Alkaline phosphatase',
    friendly: 'Liver & bone enzyme',
    group: 'liver',
    unit: 'U/L',
    decimals: 0,
    about: 'An enzyme from the liver’s bile ducts and from bone.',
    range: { low: 44, high: 147 },
  },
  {
    id: 'bilirubin',
    loinc: ['1975-2'],
    pattern: /bilirubin/i,
    name: 'Bilirubin',
    friendly: 'Bilirubin',
    group: 'liver',
    unit: 'mg/dL',
    decimals: 1,
    about: 'A yellow pigment made when old red blood cells are recycled. The liver clears it.',
    range: { high: 1.2 },
  },
  {
    id: 'albumin',
    loinc: ['1751-7'],
    pattern: /^albumin\b(?!.*creat)/i,
    name: 'Albumin',
    friendly: 'Blood protein',
    group: 'liver',
    unit: 'g/dL',
    decimals: 1,
    about: 'The main protein in your blood, made by the liver. It reflects liver health and nutrition.',
    range: { low: 3.5, high: 5.0 },
  },
  {
    id: 'protein',
    loinc: ['2885-2'],
    pattern: /total protein|protein,? total/i,
    name: 'Total protein',
    friendly: 'Total protein',
    group: 'liver',
    unit: 'g/dL',
    decimals: 1,
    about: 'All the protein in your blood added together.',
    range: { low: 6.0, high: 8.3 },
  },

  /* ---- Thyroid ---- */
  {
    id: 'tsh',
    loinc: ['3016-3', '11580-8', '11579-0'],
    pattern: /\btsh\b|thyrotropin|thyroid stimulating/i,
    name: 'TSH',
    friendly: 'Thyroid signal',
    group: 'thyroid',
    unit: 'mIU/L',
    decimals: 2,
    about:
      'The signal your brain sends to tell your thyroid to work. It moves the opposite way to thyroid hormone, so it is the main test for checking a thyroid dose.',
    high: 'A high TSH usually means the thyroid is underactive, or that a thyroid medicine dose is too low.',
    low: 'A low TSH usually means there is more thyroid hormone than your body needs.',
    range: { low: 0.4, high: 4.5 },
  },
  {
    id: 'ft4',
    loinc: ['3024-7'],
    pattern: /free t4|thyroxine.*free|t4,? free/i,
    name: 'Free T4',
    friendly: 'Thyroid hormone',
    group: 'thyroid',
    unit: 'ng/dL',
    decimals: 2,
    about: 'The amount of thyroid hormone available for your body to use.',
    range: { low: 0.8, high: 1.8 },
  },

  /* ---- Blood counts ---- */
  {
    id: 'hgb',
    loinc: ['718-7'],
    pattern: /h(a)?emoglobin(?!.*a1c)/i,
    name: 'Hemoglobin',
    friendly: 'Oxygen-carrying protein',
    group: 'blood',
    unit: 'g/dL',
    decimals: 1,
    about: 'The protein in red blood cells that carries oxygen. A low level is called anemia.',
    low: 'Low hemoglobin can cause tiredness and shortness of breath.',
    range: { low: 12.0, high: 17.5 },
    rangeBySex: { female: { low: 12.0, high: 15.5 }, male: { low: 13.5, high: 17.5 } },
  },
  {
    id: 'hct',
    loinc: ['4544-3', '20570-8'],
    pattern: /h(a)?ematocrit/i,
    name: 'Hematocrit',
    friendly: 'Share of blood that is red cells',
    group: 'blood',
    unit: '%',
    decimals: 0,
    about: 'The share of your blood made up of red blood cells. It tracks closely with hemoglobin.',
    range: { low: 36, high: 53 },
    rangeBySex: { female: { low: 36, high: 46 }, male: { low: 41, high: 53 } },
  },
  {
    id: 'wbc',
    loinc: ['6690-2', '26464-8'],
    pattern: /\bwbc\b|white blood cell|leukocytes/i,
    name: 'White blood cells',
    friendly: 'Infection fighters',
    group: 'blood',
    unit: 'K/µL',
    decimals: 1,
    about: 'The cells of your immune system. The count rises with infection or inflammation.',
    range: { low: 4.0, high: 11.0 },
  },
  {
    id: 'plt',
    loinc: ['777-3', '26515-7'],
    pattern: /platelet/i,
    name: 'Platelets',
    friendly: 'Clotting cells',
    group: 'blood',
    unit: 'K/µL',
    decimals: 0,
    about: 'Tiny cells that help your blood clot when you are cut.',
    range: { low: 150, high: 450 },
  },
  {
    id: 'rbc',
    loinc: ['789-8', '26453-1'],
    pattern: /\brbc\b|red blood cell|erythrocytes/i,
    name: 'Red blood cells',
    friendly: 'Red blood cell count',
    group: 'blood',
    unit: 'M/µL',
    decimals: 2,
    about: 'The number of oxygen-carrying cells in your blood.',
    range: { low: 3.9, high: 5.9 },
    rangeBySex: { female: { low: 3.9, high: 5.2 }, male: { low: 4.3, high: 5.9 } },
  },
  {
    id: 'mcv',
    loinc: ['787-2', '30428-7'],
    pattern: /\bmcv\b|mean corpuscular volume/i,
    name: 'MCV',
    friendly: 'Red cell size',
    group: 'blood',
    unit: 'fL',
    decimals: 0,
    about: 'The average size of your red blood cells, which helps explain the cause of anemia.',
    range: { low: 80, high: 100 },
  },

  /* ---- Vitamins & minerals ---- */
  {
    id: 'vitd',
    loinc: ['62292-8', '1989-3'],
    pattern: /vitamin d|25-?hydroxy/i,
    name: 'Vitamin D, 25-OH',
    friendly: 'Vitamin D',
    group: 'vitamins',
    unit: 'ng/mL',
    decimals: 0,
    about: 'Vitamin D helps your body absorb calcium and keeps bones and muscles strong. Your skin makes it from sunlight.',
    low: 'Low levels are common, especially in winter, and are usually treated with a daily supplement.',
    range: { low: 30, high: 100 },
  },
  {
    id: 'b12',
    loinc: ['2132-9'],
    pattern: /\bb-?12\b|cobalamin/i,
    name: 'Vitamin B12',
    friendly: 'Vitamin B12',
    group: 'vitamins',
    unit: 'pg/mL',
    decimals: 0,
    about: 'A vitamin your nerves and red blood cells need. Long-term metformin use can lower it.',
    range: { low: 200, high: 900 },
  },
  {
    id: 'ferritin',
    loinc: ['2276-4'],
    pattern: /ferritin/i,
    name: 'Ferritin',
    friendly: 'Iron stores',
    group: 'vitamins',
    unit: 'ng/mL',
    decimals: 0,
    about: 'Shows how much iron your body has in storage.',
    range: { low: 15, high: 400 },
    rangeBySex: { female: { low: 15, high: 150 }, male: { low: 30, high: 400 } },
  },
  {
    id: 'uric',
    loinc: ['3084-1'],
    pattern: /uric acid|urate/i,
    name: 'Uric acid',
    friendly: 'Uric acid',
    group: 'other',
    unit: 'mg/dL',
    decimals: 1,
    about: 'A waste product that can form crystals in joints and cause gout when it runs high.',
    range: { low: 2.4, high: 7.0 },
    better: 'lower',
  },
  {
    id: 'psa',
    loinc: ['2857-1'],
    pattern: /\bpsa\b|prostate specific/i,
    name: 'PSA',
    friendly: 'Prostate marker',
    group: 'other',
    unit: 'ng/mL',
    decimals: 1,
    about: 'A protein made by the prostate. It can rise with an enlarged prostate, inflammation or prostate cancer.',
    range: { high: 4.0 },
    better: 'lower',
  },

  /* ---- Vital signs ---- */
  {
    id: 'bp',
    loinc: ['85354-9', '55284-4'],
    pattern: /blood pressure/i,
    name: 'Blood pressure',
    friendly: 'Blood pressure',
    group: 'vitals',
    unit: 'mmHg',
    decimals: 0,
    about:
      'The force of blood against your artery walls. The top number is the pressure when your heart beats; the bottom is when it rests between beats.',
    high: 'One high reading is common. The average of several home readings is what counts.',
    range: { high: 120, high2: 80, exclusiveHigh: true },
    better: 'lower',
    kind: 'bp',
  },
  {
    id: 'weight',
    loinc: ['29463-7', '3141-9'],
    pattern: /body weight|^weight\b/i,
    name: 'Weight',
    friendly: 'Weight',
    group: 'vitals',
    unit: 'lb',
    decimals: 0,
    about: 'Day-to-day weight bounces around with water and meals. The trend over weeks is what matters.',
  },
  {
    id: 'bmi',
    loinc: ['39156-5'],
    pattern: /body mass index|\bbmi\b/i,
    name: 'BMI',
    friendly: 'Body mass index',
    group: 'vitals',
    unit: '',
    decimals: 1,
    about: 'A rough measure that compares weight to height. It says nothing about muscle, body shape or fitness.',
    range: { low: 18.5, high: 24.9 },
  },
  {
    id: 'hr',
    loinc: ['8867-4'],
    pattern: /heart rate|pulse/i,
    name: 'Heart rate',
    friendly: 'Resting heart rate',
    group: 'vitals',
    unit: 'bpm',
    decimals: 0,
    about: 'How many times your heart beats in a minute while you are resting.',
    range: { low: 60, high: 100 },
  },
  {
    id: 'height',
    loinc: ['8302-2'],
    pattern: /body height|^height\b/i,
    name: 'Height',
    friendly: 'Height',
    group: 'vitals',
    unit: 'in',
    decimals: 0,
    about: 'Your height as measured at a visit.',
  },
  {
    id: 'spo2',
    loinc: ['2708-6', '59408-5'],
    pattern: /oxygen saturation|spo2/i,
    name: 'Oxygen saturation',
    friendly: 'Oxygen level',
    group: 'vitals',
    unit: '%',
    decimals: 0,
    about: 'How much oxygen your blood is carrying, measured with a clip on your finger.',
    range: { low: 95 },
    better: 'higher',
  },

  /* ---- Tracked at home only ---- */
  {
    id: 'glucose-home',
    loinc: [],
    name: 'Morning blood sugar',
    friendly: 'Morning blood sugar',
    group: 'activity',
    unit: 'mg/dL',
    decimals: 0,
    about: 'Your finger-stick or sensor reading first thing in the morning, before eating.',
    range: { low: 70, high: 99 },
    better: 'lower',
  },
  {
    id: 'steps',
    loinc: [],
    name: 'Steps',
    friendly: 'Steps',
    group: 'activity',
    unit: 'steps',
    decimals: 0,
    about: 'Steps per day. Any movement counts — more days near your goal matters more than one big day.',
    better: 'higher',
  },
  {
    id: 'sleep',
    loinc: [],
    name: 'Sleep',
    friendly: 'Sleep',
    group: 'activity',
    unit: 'hr',
    decimals: 1,
    about: 'Hours of sleep per night. Most adults do best with 7 or more.',
    better: 'higher',
  },
]

const BY_ID = new Map(METRICS.map((m) => [m.id, m]))
const BY_LOINC = new Map<string, MetricDef>()
for (const m of METRICS) for (const code of m.loinc) BY_LOINC.set(code, m)

export const BP_SYSTOLIC = '8480-6'
export const BP_DIASTOLIC = '8462-4'

export function metricDef(id: string): MetricDef | undefined {
  return BY_ID.get(id)
}

export function findMetricDef(loincCodes: string[], text: string): MetricDef | undefined {
  for (const code of loincCodes) {
    const hit = BY_LOINC.get(code)
    if (hit) return hit
  }
  if (!text) return undefined
  return METRICS.find((m) => m.pattern?.test(text))
}

export function typicalRange(def: MetricDef, sex: Sex | undefined): Target | undefined {
  return (sex && def.rangeBySex?.[sex]) ?? def.range
}
