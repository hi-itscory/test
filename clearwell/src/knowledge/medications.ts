/**
 * Plain-language dictionary for common medicines.
 *
 * Records name a drug product ("metFORMIN HCl 1000 MG Oral Tablet"); patients
 * want to know what it is for. Matching is by name because product codes in
 * real records vary by strength, brand and manufacturer.
 */

export interface MedDef {
  id: string
  match: RegExp
  /** Everyday name. */
  name: string
  /** What it does, in a short phrase. */
  purpose: string
  /** Topic ids this medicine is usually for, most likely first. */
  treats: string[]
  /** Metric ids this medicine is expected to move. */
  affects?: string[]
  /** One practical thing worth knowing. */
  tip?: string
}

export const MEDS: MedDef[] = [
  {
    id: 'metformin',
    match: /metformin|glucophage|glumetza|fortamet/i,
    name: 'Metformin',
    purpose: 'Lowers blood sugar',
    treats: ['diabetes-t2', 'prediabetes'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home'],
    tip: 'Taking it with food helps prevent an upset stomach.',
  },
  {
    id: 'semaglutide',
    match: /semaglutide|ozempic|wegovy|rybelsus/i,
    name: 'Semaglutide',
    purpose: 'Lowers blood sugar and appetite',
    treats: ['diabetes-t2', 'weight'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home', 'weight'],
    tip: 'Nausea is common at first and usually eases. Smaller meals help.',
  },
  {
    id: 'tirzepatide',
    match: /tirzepatide|mounjaro|zepbound/i,
    name: 'Tirzepatide',
    purpose: 'Lowers blood sugar and appetite',
    treats: ['diabetes-t2', 'weight'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home', 'weight'],
    tip: 'Nausea is common at first and usually eases. Smaller meals help.',
  },
  {
    id: 'glp1',
    match: /dulaglutide|trulicity|liraglutide|victoza|saxenda/i,
    name: 'GLP-1 medicine',
    purpose: 'Lowers blood sugar and appetite',
    treats: ['diabetes-t2', 'weight'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home', 'weight'],
  },
  {
    id: 'sglt2',
    match: /empagliflozin|jardiance|dapagliflozin|farxiga|canagliflozin|invokana/i,
    name: 'SGLT2 medicine',
    purpose: 'Lowers blood sugar and protects the heart and kidneys',
    treats: ['diabetes-t2', 'ckd', 'heart-failure'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home'],
    tip: 'Drink enough fluids, and pause it if you are too sick to eat or drink.',
  },
  {
    id: 'sulfonylurea',
    match: /glipizide|glimepiride|glyburide|glucotrol|amaryl/i,
    name: 'Sulfonylurea',
    purpose: 'Lowers blood sugar',
    treats: ['diabetes-t2'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home'],
    tip: 'It can cause low blood sugar, especially if you skip a meal.',
  },
  {
    id: 'dpp4',
    match: /sitagliptin|januvia|linagliptin|tradjenta|saxagliptin/i,
    name: 'DPP-4 medicine',
    purpose: 'Lowers blood sugar',
    treats: ['diabetes-t2'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home'],
  },
  {
    id: 'insulin',
    match: /insulin|lantus|basaglar|toujeo|tresiba|humalog|novolog|levemir|admelog/i,
    name: 'Insulin',
    purpose: 'Lowers blood sugar',
    treats: ['diabetes-t2'],
    affects: ['a1c', 'glucose-fasting', 'glucose-home'],
    tip: 'Know the signs of low blood sugar and keep fast-acting sugar nearby.',
  },
  {
    id: 'ace',
    match: /lisinopril|enalapril|ramipril|benazepril|quinapril|zestril|prinivil/i,
    name: 'ACE inhibitor',
    purpose: 'Lowers blood pressure and protects the kidneys',
    treats: ['hypertension', 'heart-failure', 'ckd', 'cad'],
    affects: ['bp'],
    tip: 'A dry, tickly cough is a known side effect — mention it if it bothers you.',
  },
  {
    id: 'arb',
    match: /losartan|valsartan|olmesartan|irbesartan|telmisartan|candesartan|cozaar|diovan/i,
    name: 'ARB',
    purpose: 'Lowers blood pressure and protects the kidneys',
    treats: ['hypertension', 'heart-failure', 'ckd'],
    affects: ['bp'],
  },
  {
    id: 'ccb',
    match: /amlodipine|nifedipine|norvasc|diltiazem|verapamil/i,
    name: 'Calcium channel blocker',
    purpose: 'Lowers blood pressure',
    treats: ['hypertension', 'afib'],
    affects: ['bp'],
    tip: 'Ankle swelling can happen — mention it if you notice it.',
  },
  {
    id: 'thiazide',
    match: /hydrochlorothiazide|chlorthalidone|\bhctz\b|indapamide/i,
    name: 'Water pill',
    purpose: 'Lowers blood pressure',
    treats: ['hypertension'],
    affects: ['bp'],
  },
  {
    id: 'beta-blocker',
    match: /metoprolol|atenolol|carvedilol|bisoprolol|propranolol|nebivolol|toprol|coreg/i,
    name: 'Beta blocker',
    purpose: 'Slows the heart and lowers blood pressure',
    treats: ['hypertension', 'afib', 'heart-failure', 'cad'],
    affects: ['bp'],
  },
  {
    id: 'statin',
    match: /atorvastatin|rosuvastatin|simvastatin|pravastatin|lovastatin|pitavastatin|lipitor|crestor|zocor/i,
    name: 'Statin',
    purpose: 'Lowers LDL cholesterol',
    treats: ['cholesterol', 'cad'],
    affects: ['ldl', 'chol-total', 'non-hdl'],
    tip: 'Tell your care team about new muscle aches that you can’t explain.',
  },
  {
    id: 'ezetimibe',
    match: /ezetimibe|zetia/i,
    name: 'Ezetimibe',
    purpose: 'Lowers LDL cholesterol',
    treats: ['cholesterol', 'cad'],
    affects: ['ldl', 'chol-total', 'non-hdl'],
  },
  {
    id: 'levothyroxine',
    match: /levothyroxine|synthroid|levoxyl|unithroid|euthyrox|tirosint/i,
    name: 'Levothyroxine',
    purpose: 'Replaces thyroid hormone',
    treats: ['hypothyroid'],
    affects: ['tsh'],
    tip: 'It absorbs best on an empty stomach, 30 to 60 minutes before breakfast, and apart from calcium or iron.',
  },
  {
    id: 'vitamin-d',
    match: /cholecalciferol|ergocalciferol|vitamin d/i,
    name: 'Vitamin D',
    purpose: 'Raises vitamin D',
    treats: ['vitamin-d', 'osteoporosis'],
    affects: ['vitd'],
  },
  {
    id: 'antihistamine',
    match: /cetirizine|loratadine|fexofenadine|levocetirizine|zyrtec|claritin|allegra/i,
    name: 'Antihistamine',
    purpose: 'Eases allergy symptoms',
    treats: ['allergies'],
  },
  {
    id: 'nasal-steroid',
    match: /fluticasone.*nasal|flonase|mometasone.*nasal|nasonex|triamcinolone.*nasal/i,
    name: 'Steroid nose spray',
    purpose: 'Calms allergy symptoms in the nose',
    treats: ['allergies'],
  },
  {
    id: 'rescue-inhaler',
    match: /albuterol|ventolin|proair|proventil|levalbuterol/i,
    name: 'Rescue inhaler',
    purpose: 'Quick relief for wheezing',
    treats: ['asthma', 'copd'],
  },
  {
    id: 'acid-reducer',
    match: /omeprazole|pantoprazole|esomeprazole|lansoprazole|famotidine|prilosec|nexium|protonix/i,
    name: 'Acid reducer',
    purpose: 'Lowers stomach acid',
    treats: ['gerd'],
  },
  {
    id: 'antidepressant',
    match: /sertraline|escitalopram|fluoxetine|citalopram|bupropion|venlafaxine|duloxetine|zoloft|lexapro|prozac/i,
    name: 'Antidepressant',
    purpose: 'Treats depression and anxiety',
    treats: ['depression', 'anxiety'],
    tip: 'It can take 4 to 6 weeks to feel the full effect. Don’t stop suddenly.',
  },
  {
    id: 'anticoagulant',
    match: /apixaban|rivaroxaban|dabigatran|warfarin|eliquis|xarelto|coumadin/i,
    name: 'Blood thinner',
    purpose: 'Helps prevent blood clots',
    treats: ['afib'],
    tip: 'Tell anyone treating you — including your dentist — that you take a blood thinner.',
  },
  {
    id: 'aspirin',
    match: /aspirin/i,
    name: 'Aspirin',
    purpose: 'Helps prevent blood clots',
    treats: ['cad'],
  },
  {
    id: 'allopurinol',
    match: /allopurinol|febuxostat|zyloprim/i,
    name: 'Allopurinol',
    purpose: 'Lowers uric acid to prevent gout',
    treats: ['gout'],
    affects: ['uric'],
  },
  {
    id: 'iron',
    match: /ferrous|iron (sulfate|gluconate)|polysaccharide iron/i,
    name: 'Iron',
    purpose: 'Builds iron and red blood cells',
    treats: ['anemia'],
    affects: ['hgb', 'ferritin'],
  },
  {
    id: 'antibiotic',
    match: /amoxicillin|azithromycin|doxycycline|cephalexin|ciprofloxacin|levofloxacin|nitrofurantoin|sulfamethoxazole|penicillin/i,
    name: 'Antibiotic',
    purpose: 'Treats a bacterial infection',
    treats: ['pneumonia'],
  },
  {
    id: 'nsaid',
    match: /ibuprofen|naproxen|meloxicam|celecoxib|diclofenac/i,
    name: 'Anti-inflammatory',
    purpose: 'Eases pain and swelling',
    treats: ['osteoarthritis'],
  },
  {
    id: 'acetaminophen',
    match: /acetaminophen|tylenol|paracetamol/i,
    name: 'Acetaminophen',
    purpose: 'Eases pain and fever',
    treats: [],
  },
]

export function findMedDef(text: string): MedDef | undefined {
  return MEDS.find((m) => m.match.test(text))
}
