import type { Question } from '../types/Question';

export const questionBank: Question[] = [
  // Cardiovascular
  {
    id: 1,
    topic: 'Cardiovascular',
    question: 'A 55-year-old male presents with chest pain. His lipid panel shows total cholesterol 280 mg/dL, LDL 180 mg/dL, HDL 35 mg/dL, and triglycerides 250 mg/dL. Which medication should be initiated first?',
    options: [
      'Fibrate',
      'Niacin',
      'Statin',
      'Fish oil',
    ],
    correctAnswer: 2,
    explanation: 'Statins are first-line therapy for elevated LDL cholesterol and reducing cardiovascular risk. This patient has significantly elevated LDL (>160 mg/dL) which is the primary target for therapy.',
    difficulty: 'medium',
  },
  {
    id: 2,
    topic: 'Cardiovascular',
    question: 'A 68-year-old woman with newly diagnosed hypertension (BP 148/92) also has type 2 diabetes. Which antihypertensive is most appropriate?',
    options: [
      'Hydrochlorothiazide',
      'Lisinopril',
      'Amlodipine',
      'Metoprolol',
    ],
    correctAnswer: 1,
    explanation: 'ACE inhibitors (like lisinopril) are first-line for hypertension in diabetic patients due to renal protective effects and reduction in proteinuria.',
    difficulty: 'easy',
  },

  // Respiratory
  {
    id: 3,
    topic: 'Respiratory',
    question: 'A 45-year-old smoker presents with chronic cough and dyspnea. Spirometry shows FEV1/FVC ratio of 0.65 and post-bronchodilator FEV1 of 60% predicted. What is the diagnosis?',
    options: [
      'Asthma',
      'COPD',
      'Restrictive lung disease',
      'Bronchiectasis',
    ],
    correctAnswer: 1,
    explanation: 'COPD is diagnosed by post-bronchodilator FEV1/FVC <0.70. The FEV1 of 60% indicates moderate COPD (GOLD stage 2).',
    difficulty: 'medium',
  },
  {
    id: 4,
    topic: 'Respiratory',
    question: 'A 7-year-old child has recurrent wheezing, nocturnal cough 3 times per week, and uses albuterol 4 times per week. What is the appropriate asthma classification?',
    options: [
      'Intermittent',
      'Mild persistent',
      'Moderate persistent',
      'Severe persistent',
    ],
    correctAnswer: 1,
    explanation: 'Mild persistent asthma is characterized by symptoms >2 days/week but not daily, nighttime awakenings 3-4 times/month, and SABA use >2 days/week.',
    difficulty: 'medium',
  },

  // Diabetes/Endocrine
  {
    id: 5,
    topic: 'Endocrinology',
    question: 'A 35-year-old woman with type 2 diabetes on metformin has an A1C of 8.5%. She is planning pregnancy. What medication change is most appropriate?',
    options: [
      'Add a GLP-1 agonist',
      'Add a DPP-4 inhibitor',
      'Switch to insulin',
      'Add pioglitazone',
    ],
    correctAnswer: 2,
    explanation: 'Insulin is the preferred medication for diabetes management during pregnancy. Metformin may be continued, but most oral agents should be avoided. GLP-1 agonists and DPP-4 inhibitors are not recommended in pregnancy.',
    difficulty: 'hard',
  },
  {
    id: 6,
    topic: 'Endocrinology',
    question: 'A 42-year-old woman complains of fatigue, weight gain, and constipation. TSH is 12 mIU/L (normal 0.4-4.0), free T4 is low. What is the most appropriate treatment?',
    options: [
      'Liothyronine (T3)',
      'Levothyroxine (T4)',
      'Combination T3/T4',
      'No treatment, recheck in 3 months',
    ],
    correctAnswer: 1,
    explanation: 'Levothyroxine (T4) is the treatment of choice for hypothyroidism. Starting dose is typically 1.6 mcg/kg/day for younger patients without cardiac disease.',
    difficulty: 'easy',
  },

  // Infectious Disease
  {
    id: 7,
    topic: 'Infectious Disease',
    question: 'A 25-year-old man presents with dysuria and urethral discharge. Gram stain shows gram-negative intracellular diplococci. What is the appropriate treatment?',
    options: [
      'Doxycycline alone',
      'Ceftriaxone alone',
      'Ceftriaxone plus azithromycin',
      'Ciprofloxacin',
    ],
    correctAnswer: 2,
    explanation: 'Gonococcal urethritis requires ceftriaxone 500mg IM. Dual therapy with azithromycin is recommended to also cover possible chlamydia co-infection and reduce resistance.',
    difficulty: 'medium',
  },
  {
    id: 8,
    topic: 'Infectious Disease',
    question: 'A 4-year-old with fever, sore throat, and sandpaper-like rash is diagnosed with scarlet fever. What is the causative organism?',
    options: [
      'Staphylococcus aureus',
      'Group A Streptococcus',
      'Streptococcus pneumoniae',
      'Measles virus',
    ],
    correctAnswer: 1,
    explanation: 'Scarlet fever is caused by Group A Streptococcus (Streptococcus pyogenes) producing erythrogenic toxin. Treatment is with penicillin or amoxicillin.',
    difficulty: 'easy',
  },

  // Musculoskeletal
  {
    id: 9,
    topic: 'Musculoskeletal',
    question: 'A 65-year-old woman has a T-score of -2.8 on DEXA scan. Which medication is first-line for treatment?',
    options: [
      'Raloxifene',
      'Teriparatide',
      'Alendronate',
      'Calcitonin',
    ],
    correctAnswer: 2,
    explanation: 'Bisphosphonates (like alendronate) are first-line therapy for osteoporosis. They reduce fracture risk and are well-tolerated. Teriparatide is reserved for severe cases or bisphosphonate failure.',
    difficulty: 'easy',
  },
  {
    id: 10,
    topic: 'Musculoskeletal',
    question: 'A 30-year-old man has acute onset of severe pain in his first MTP joint. Joint aspiration shows needle-shaped negatively birefringent crystals. What is the diagnosis?',
    options: [
      'Pseudogout',
      'Gout',
      'Septic arthritis',
      'Rheumatoid arthritis',
    ],
    correctAnswer: 1,
    explanation: 'Gout presents with monosodium urate crystals that are needle-shaped and negatively birefringent under polarized light. First MTP joint involvement is classic (podagra).',
    difficulty: 'easy',
  },

  // Dermatology
  {
    id: 11,
    topic: 'Dermatology',
    question: 'A 22-year-old presents with silver-scaled plaques on extensor surfaces of elbows and knees. What is the most likely diagnosis?',
    options: [
      'Eczema',
      'Psoriasis',
      'Lichen planus',
      'Tinea corporis',
    ],
    correctAnswer: 1,
    explanation: 'Psoriasis typically presents with well-demarcated, erythematous plaques with silvery scales on extensor surfaces. The Auspitz sign (pinpoint bleeding when scales are removed) may be present.',
    difficulty: 'easy',
  },
  {
    id: 12,
    topic: 'Dermatology',
    question: 'A 55-year-old farmer has a non-healing ulcer on his lower lip with raised, pearly borders. Biopsy shows palisading basal cells. What is the diagnosis?',
    options: [
      'Squamous cell carcinoma',
      'Basal cell carcinoma',
      'Melanoma',
      'Actinic keratosis',
    ],
    correctAnswer: 1,
    explanation: 'Basal cell carcinoma is characterized by pearly, translucent papules with telangiectasias and rolled borders. Histology shows palisading basal cells. It is the most common skin cancer.',
    difficulty: 'medium',
  },

  // Gastroenterology
  {
    id: 13,
    topic: 'Gastroenterology',
    question: 'A 45-year-old with epigastric pain tests positive for H. pylori. What is the appropriate treatment regimen?',
    options: [
      'PPI alone for 8 weeks',
      'PPI + amoxicillin for 14 days',
      'PPI + clarithromycin + amoxicillin for 14 days',
      'H2 blocker + metronidazole for 7 days',
    ],
    correctAnswer: 2,
    explanation: 'Triple therapy with PPI, clarithromycin, and amoxicillin for 14 days is standard H. pylori eradication therapy. Quadruple therapy may be used if resistance is suspected.',
    difficulty: 'medium',
  },
  {
    id: 14,
    topic: 'Gastroenterology',
    question: 'A 60-year-old man with no family history of colon cancer is due for colorectal cancer screening. What is recommended?',
    options: [
      'Colonoscopy every 10 years starting at age 50',
      'Flexible sigmoidoscopy every 5 years',
      'Annual fecal occult blood test',
      'CT colonography every 5 years',
    ],
    correctAnswer: 0,
    explanation: 'Colonoscopy every 10 years starting at age 45-50 is the gold standard for colorectal cancer screening in average-risk individuals. Other options are acceptable alternatives.',
    difficulty: 'easy',
  },

  // Women\'s Health
  {
    id: 15,
    topic: 'Women\'s Health',
    question: 'A 28-year-old woman presents with dysmenorrhea unresponsive to NSAIDs. Pelvic exam reveals tender nodularity in the cul-de-sac. What is the most likely diagnosis?',
    options: [
      'Uterine fibroids',
      'Endometriosis',
      'Pelvic inflammatory disease',
      'Ovarian cyst',
    ],
    correctAnswer: 1,
    explanation: 'Endometriosis classically presents with dysmenorrhea, dyspareunia, and infertility. Physical exam may reveal tender nodularity in the posterior cul-de-sac. Laparoscopy is diagnostic.',
    difficulty: 'medium',
  },
  {
    id: 16,
    topic: 'Women\'s Health',
    question: 'A 32-year-old woman is at 28 weeks gestation and has gestational diabetes. What is the first-line treatment?',
    options: [
      'Metformin',
      'Glyburide',
      'Insulin',
      'Diet and exercise modification',
    ],
    correctAnswer: 3,
    explanation: 'Diet and exercise modifications are first-line for gestational diabetes. If glycemic control is not achieved, insulin is preferred. Metformin and glyburide may be used but are not first-line.',
    difficulty: 'medium',
  },

  // Pediatrics
  {
    id: 17,
    topic: 'Pediatrics',
    question: 'A 6-month-old infant has not received any vaccines. Which vaccine is contraindicated?',
    options: [
      'DTaP',
      'IPV',
      'MMR',
      'Hepatitis B',
    ],
    correctAnswer: 2,
    explanation: 'MMR is a live vaccine given at 12-15 months. It is contraindicated before 12 months of age. DTaP, IPV, and Hepatitis B can all be given starting at 2 months or earlier (Hep B at birth).',
    difficulty: 'easy',
  },
  {
    id: 18,
    topic: 'Pediatrics',
    question: 'A 3-year-old has a barking cough and stridor. Temperature is 38°C. What is the most appropriate treatment?',
    options: [
      'Albuterol nebulizer',
      'Dexamethasone',
      'Epinephrine nebulizer and dexamethasone',
      'Antibiotics',
    ],
    correctAnswer: 1,
    explanation: 'Croup (laryngotracheobronchitis) is treated with corticosteroids like dexamethasone. Nebulized epinephrine is reserved for moderate to severe cases with significant stridor at rest.',
    difficulty: 'medium',
  },

  // Mental Health
  {
    id: 19,
    topic: 'Mental Health',
    question: 'A 28-year-old woman presents with depressed mood, weight loss, and insomnia for 6 weeks. She has no history of mania. What is the first-line pharmacologic treatment?',
    options: [
      'Tricyclic antidepressant',
      'SSRI',
      'MAOI',
      'Benzodiazepine',
    ],
    correctAnswer: 1,
    explanation: 'SSRIs are first-line treatment for major depressive disorder due to efficacy and favorable side effect profile compared to older antidepressants.',
    difficulty: 'easy',
  },
  {
    id: 20,
    topic: 'Mental Health',
    question: 'A 35-year-old man with schizophrenia on haloperidol develops muscle rigidity, fever, and elevated CK. What is the diagnosis?',
    options: [
      'Serotonin syndrome',
      'Neuroleptic malignant syndrome',
      'Acute dystonia',
      'Tardive dyskinesia',
    ],
    correctAnswer: 1,
    explanation: 'Neuroleptic malignant syndrome (NMS) is a life-threatening reaction to antipsychotics characterized by rigidity, hyperthermia, altered mental status, and autonomic instability. Treatment includes stopping the drug and supportive care.',
    difficulty: 'medium',
  },

  // Geriatrics
  {
    id: 21,
    topic: 'Geriatrics',
    question: 'An 80-year-old woman has recurrent falls. Which medication class most increases fall risk?',
    options: [
      'ACE inhibitors',
      'Statins',
      'Benzodiazepines',
      'Proton pump inhibitors',
    ],
    correctAnswer: 2,
    explanation: 'Benzodiazepines significantly increase fall risk in elderly patients due to sedation, impaired balance, and cognitive effects. They should be avoided in the elderly per Beers Criteria.',
    difficulty: 'easy',
  },
  {
    id: 22,
    topic: 'Geriatrics',
    question: 'A 75-year-old man scores 20/30 on MMSE. He has difficulty with recent memory and managing finances. What is the most likely diagnosis?',
    options: [
      'Normal aging',
      'Mild cognitive impairment',
      'Mild dementia',
      'Delirium',
    ],
    correctAnswer: 2,
    explanation: 'MMSE score of 20-24 indicates mild dementia. Functional impairment (difficulty managing finances) distinguishes dementia from mild cognitive impairment.',
    difficulty: 'medium',
  },

  // Preventive Medicine
  {
    id: 23,
    topic: 'Preventive Medicine',
    question: 'A 52-year-old woman asks about breast cancer screening. She has no family history. What is the USPSTF recommendation?',
    options: [
      'Annual mammography starting at age 40',
      'Biennial mammography starting at age 50',
      'Annual mammography starting at age 45',
      'Mammography only if high risk',
    ],
    correctAnswer: 1,
    explanation: 'USPSTF recommends biennial screening mammography for women aged 50-74. For ages 40-49, it is a shared decision based on individual risk and preferences.',
    difficulty: 'medium',
  },
  {
    id: 24,
    topic: 'Preventive Medicine',
    question: 'A 60-year-old male smoker (40 pack-years) asks about lung cancer screening. What is recommended?',
    options: [
      'No screening recommended',
      'Annual chest X-ray',
      'Annual low-dose CT scan',
      'Sputum cytology',
    ],
    correctAnswer: 2,
    explanation: 'USPSTF recommends annual low-dose CT screening for adults aged 50-80 with 20+ pack-year smoking history who currently smoke or quit within the past 15 years.',
    difficulty: 'medium',
  },

  // Nephrology/Urology
  {
    id: 25,
    topic: 'Nephrology',
    question: 'A 65-year-old man with BPH has post-void residual of 350 mL. What is the most appropriate initial treatment?',
    options: [
      'Observation',
      'Alpha-blocker (tamsulosin)',
      '5-alpha reductase inhibitor (finasteride)',
      'Immediate TURP',
    ],
    correctAnswer: 1,
    explanation: 'Alpha-blockers like tamsulosin are first-line for symptomatic BPH. They relax smooth muscle and provide rapid symptom relief. 5-alpha reductase inhibitors are added for larger prostates.',
    difficulty: 'medium',
  },
  {
    id: 26,
    topic: 'Nephrology',
    question: 'A patient has CKD with GFR of 25 mL/min. What stage is this?',
    options: [
      'Stage 2',
      'Stage 3a',
      'Stage 3b',
      'Stage 4',
    ],
    correctAnswer: 3,
    explanation: 'CKD Stage 4 is defined as GFR 15-29 mL/min/1.73m². This represents severe reduction in kidney function and requires nephrology referral.',
    difficulty: 'easy',
  },

  // Hematology
  {
    id: 27,
    topic: 'Hematology',
    question: 'A patient has microcytic anemia with elevated RDW, low ferritin, and low serum iron. What is the diagnosis?',
    options: [
      'Thalassemia',
      'Anemia of chronic disease',
      'Iron deficiency anemia',
      'Sideroblastic anemia',
    ],
    correctAnswer: 2,
    explanation: 'Iron deficiency anemia presents with microcytosis, low ferritin (<30), low serum iron, elevated TIBC, and elevated RDW. Thalassemia would have normal/elevated ferritin and low RDW.',
    difficulty: 'medium',
  },
  {
    id: 28,
    topic: 'Hematology',
    question: 'A patient on warfarin has INR of 6.5 with minor bleeding. What is the appropriate management?',
    options: [
      'Continue warfarin, no intervention',
      'Hold warfarin, give oral vitamin K',
      'Hold warfarin, give IV vitamin K and FFP',
      'Hold warfarin, give 4-factor PCC',
    ],
    correctAnswer: 1,
    explanation: 'For INR 4.5-10 with minor bleeding, hold warfarin and give oral vitamin K 2.5-5mg. IV vitamin K and reversal agents are reserved for major bleeding or INR >10 with high bleeding risk.',
    difficulty: 'hard',
  },

  // Ophthalmology/ENT
  {
    id: 29,
    topic: 'Ophthalmology',
    question: 'A 68-year-old diabetic reports gradual vision loss. Fundoscopy shows cotton-wool spots and dot-blot hemorrhages. What is the diagnosis?',
    options: [
      'Hypertensive retinopathy',
      'Diabetic retinopathy',
      'Age-related macular degeneration',
      'Retinal detachment',
    ],
    correctAnswer: 1,
    explanation: 'Diabetic retinopathy is characterized by microaneurysms, dot-blot hemorrhages, hard exudates, and cotton-wool spots (nerve fiber layer infarcts). Regular screening is essential.',
    difficulty: 'easy',
  },
  {
    id: 30,
    topic: 'ENT',
    question: 'A 45-year-old has episodic vertigo lasting hours, tinnitus, and hearing loss. What is the most likely diagnosis?',
    options: [
      'BPPV',
      'Vestibular neuritis',
      'Meniere\'s disease',
      'Acoustic neuroma',
    ],
    correctAnswer: 2,
    explanation: 'Meniere\'s disease presents with episodic vertigo (lasting minutes to hours), fluctuating hearing loss, tinnitus, and aural fullness. BPPV episodes last seconds to minutes.',
    difficulty: 'medium',
  },
];

export const topics = Array.from(new Set(questionBank.map(q => q.topic))).sort();
