import type { Sex } from '../domain/types'
import type { CodeRef, RoutineDef } from './topics'

/**
 * "Staying healthy": screenings and vaccines commonly recommended by age and
 * sex. A clinician's problem list has no place for these, yet they are among
 * the things patients most want to keep track of.
 *
 * The list is deliberately short and conservative. It is a reminder to ask,
 * not a clinical recommendation engine.
 */

export interface PreventionDef extends RoutineDef {
  applies: (who: { age: number; sex: Sex }) => boolean
}

const cvx = (...codes: string[]): CodeRef[] => codes.map((code) => ({ system: 'cvx', code }))
const snomed = (code: string): CodeRef => ({ system: 'snomed', code })
const cpt = (code: string): CodeRef => ({ system: 'cpt', code })
const loinc = (code: string): CodeRef => ({ system: 'loinc', code })

export const PREVENTION: PreventionDef[] = [
  {
    id: 'colon',
    label: 'Colon cancer screening',
    why: 'Recommended from age 45 to 75. A colonoscopy counts for 10 years; a stool test is repeated every 1 to 3 years.',
    kind: 'screening',
    applies: ({ age }) => age >= 45 && age <= 75,
    options: [
      {
        everyMonths: 120,
        codes: [snomed('73761001'), cpt('45378'), cpt('45380'), cpt('45385'), cpt('G0121'), cpt('G0105')],
        pattern: /colonoscopy/i,
        note: 'Colonoscopy',
      },
      { everyMonths: 36, pattern: /cologuard|stool dna|fit-dna/i, note: 'Stool DNA test' },
      { everyMonths: 12, pattern: /fecal immunochemical|\bfit\b|occult blood/i, note: 'Stool test (FIT)' },
    ],
  },
  {
    id: 'mammogram',
    label: 'Mammogram',
    why: 'Breast cancer screening is recommended every 2 years from age 40 to 74.',
    kind: 'screening',
    applies: ({ age, sex }) => sex === 'female' && age >= 40 && age <= 74,
    options: [
      {
        everyMonths: 24,
        codes: [snomed('71651007'), snomed('24623002'), cpt('77067'), cpt('77063'), loinc('24606-6')],
        pattern: /mammogra/i,
      },
    ],
  },
  {
    id: 'cervical',
    label: 'Cervical cancer screening',
    why: 'Recommended from age 21 to 65 — every 3 years with a Pap test, or every 5 years when HPV testing is included.',
    kind: 'screening',
    applies: ({ age, sex }) => sex === 'female' && age >= 21 && age <= 65,
    options: [
      { everyMonths: 60, pattern: /hpv|papillomavirus/i, note: 'HPV test' },
      { everyMonths: 36, pattern: /\bpap\b|cervical cytolog|cervical cancer screening/i, note: 'Pap test' },
    ],
  },
  {
    id: 'flu',
    label: 'Flu shot',
    why: 'A flu shot each fall lowers your chance of getting seriously ill from the flu.',
    kind: 'vaccine',
    applies: () => true,
    options: [
      {
        everyMonths: 12,
        codes: cvx('88', '135', '140', '141', '144', '150', '153', '155', '158', '161', '166', '168', '171', '185', '186', '197', '205'),
        pattern: /influenza|\bflu\b/i,
      },
    ],
  },
  {
    id: 'tetanus',
    label: 'Tetanus booster',
    why: 'A tetanus booster (Td or Tdap) is recommended every 10 years.',
    kind: 'vaccine',
    applies: ({ age }) => age >= 19,
    options: [{ everyMonths: 120, codes: cvx('09', '113', '115', '138', '139'), pattern: /\btd(ap)?\b|tetanus/i }],
  },
  {
    id: 'shingles',
    label: 'Shingles vaccine',
    why: 'Recommended at 50 and older — two doses, 2 to 6 months apart.',
    kind: 'vaccine',
    once: true,
    applies: ({ age }) => age >= 50,
    options: [{ everyMonths: 0, doses: 2, codes: cvx('187'), pattern: /zoster|shingrix|shingles/i }],
  },
]
