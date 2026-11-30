import { describe, expect, it } from 'vitest'
import { adherence, buildMeds, describeSchedule, doseKey, dosesOn, parseMedName, scheduleOf, slotsOn } from './meds'
import type { Medication } from './types'

const NOW = new Date(2026, 10, 30, 9, 15) // a Monday

function med(text: string, extra: Partial<Medication> = {}): Medication {
  return { id: text, sourceId: 's', codings: [], text, status: 'active', selfReported: false, ...extra }
}

describe('medicine names', () => {
  it('pulls the name, strength and form out of a product description', () => {
    expect(parseMedName('metformin hydrochloride 1000 MG Oral Tablet')).toEqual({ name: 'Metformin', brand: undefined, strength: '1000 mg', form: 'tablet' })
    expect(parseMedName('levothyroxine sodium 0.075 MG Oral Tablet')).toMatchObject({ name: 'Levothyroxine', strength: '75 mcg' })
  })

  it('recognises brand names in brackets or capitals', () => {
    expect(parseMedName('semaglutide 1 MG/dose pen injector [Ozempic]')).toMatchObject({ name: 'Semaglutide', brand: 'Ozempic', strength: '1 mg/dose', form: 'pen injector' })
    expect(parseMedName('metFORMIN (GLUCOPHAGE) 500 mg tablet')).toMatchObject({ name: 'Metformin', brand: 'Glucophage', strength: '500 mg' })
  })

  it('prefers the everyday name for vitamins', () => {
    expect(parseMedName('cholecalciferol (vitamin D3) 2000 UNT Oral Capsule')).toMatchObject({ name: 'Vitamin D3', strength: '2,000 units' })
  })

  it('copes with extended-release prefixes', () => {
    expect(parseMedName('24 HR metformin hydrochloride 500 MG Extended Release Oral Tablet').name).toBe('Metformin')
  })
})

describe('schedules', () => {
  it('reads structured timing', () => {
    expect(scheduleOf(med('a', { timing: { frequency: 2, period: 1, periodUnit: 'd', when: ['CM', 'CV'] } }))).toEqual({ kind: 'daily', slots: ['morning', 'evening'] })
    expect(scheduleOf(med('a', { timing: { frequency: 1, period: 1, periodUnit: 'd', when: ['HS'] } })).slots).toEqual(['bedtime'])
    expect(scheduleOf(med('a', { timing: { frequency: 3, period: 1, periodUnit: 'd' } })).slots).toEqual(['morning', 'midday', 'evening'])
    expect(scheduleOf(med('a', { timing: { frequency: 1, period: 8, periodUnit: 'h' } })).slots).toHaveLength(3)
  })

  it('reads weekly medicines and their day', () => {
    expect(scheduleOf(med('a', { timing: { frequency: 1, period: 1, periodUnit: 'wk', dayOfWeek: ['mon'] } }))).toMatchObject({ kind: 'weekly', weekday: 1 })
  })

  it('falls back to the written instructions', () => {
    expect(scheduleOf(med('a', { dosageText: 'Take 1 tablet twice daily' })).slots).toEqual(['morning', 'evening'])
    expect(scheduleOf(med('a', { dosageText: 'Take one tablet at bedtime' })).slots).toEqual(['bedtime'])
    expect(scheduleOf(med('a', { dosageText: 'Use 2 puffs every 4 hours as needed for wheezing' })).kind).toBe('as-needed')
    expect(scheduleOf(med('a')).kind).toBe('other')
  })

  it('describes a schedule in words', () => {
    expect(describeSchedule({ kind: 'daily', slots: ['morning', 'evening'] })).toBe('Twice a day · morning, evening')
    expect(describeSchedule({ kind: 'weekly', slots: ['morning'], weekday: 1 })).toBe('Once a week · Mondays')
    expect(describeSchedule({ kind: 'as-needed', slots: [] })).toBe('Only when needed')
  })
})

describe('the medicine list', () => {
  it('collapses renewals of the same medicine, keeping the earliest start', () => {
    const { active } = buildMeds(
      [
        med('lisinopril 20 MG Oral Tablet', { id: 'new', start: '2026-06-01' }),
        med('lisinopril 20 MG Oral Tablet', { id: 'old', start: '2025-06-01' }),
      ],
      NOW,
    )
    expect(active).toHaveLength(1)
    expect(active[0]).toMatchObject({ id: 'new', since: '2025-06-01' })
  })

  it('keeps an earlier strength in the history', () => {
    const { active, past } = buildMeds(
      [
        med('atorvastatin 40 MG Oral Tablet', { start: '2025-11-05' }),
        med('atorvastatin 20 MG Oral Tablet', { status: 'stopped', start: '2024-10-31', end: '2025-11-05' }),
      ],
      NOW,
    )
    expect(active.map((m) => m.strength)).toEqual(['40 mg'])
    expect(past.map((m) => m.strength)).toEqual(['20 mg'])
  })

  it('estimates days of supply left from the last fill', () => {
    const { active } = buildMeds([med('lisinopril 20 MG Oral Tablet', { lastFilled: '2026-09-06', daysSupply: 90, refillsAllowed: 1 })], NOW)
    expect(active[0].supply).toMatchObject({ daysLeft: 5, runsOut: '2026-12-05', refillsLeft: 1 })
  })

  it('explains what a known medicine is for', () => {
    const { active } = buildMeds([med('atorvastatin 40 MG Oral Tablet')], NOW)
    expect(active[0].purpose).toBe('Lowers LDL cholesterol')
    expect(active[0].def?.treats).toContain('cholesterol')
  })
})

describe('doses', () => {
  const daily = buildMeds([med('metformin 1000 MG Oral Tablet', { id: 'met', timing: { frequency: 2, period: 1, periodUnit: 'd' } })], NOW).active
  const weekly = buildMeds([med('semaglutide pen [Ozempic]', { id: 'sema', timing: { frequency: 1, period: 1, periodUnit: 'wk', dayOfWeek: ['mon'] } })], NOW).active

  it('lists a daily medicine every day and a weekly one only on its day', () => {
    expect(slotsOn(daily[0], NOW)).toEqual(['morning', 'evening'])
    expect(slotsOn(weekly[0], NOW)).toEqual(['morning'])
    expect(slotsOn(weekly[0], new Date(2026, 11, 1))).toEqual([])
  })

  it('does not schedule doses before the medicine was started', () => {
    const started = buildMeds([med('lisinopril 20 MG Oral Tablet', { start: '2026-11-29', timing: { frequency: 1, period: 1, periodUnit: 'd' } })], NOW).active[0]
    expect(slotsOn(started, new Date(2026, 10, 28))).toEqual([])
    expect(slotsOn(started, NOW)).toEqual(['morning'])
  })

  it('reports what has been taken', () => {
    const log = { [doseKey('met', NOW, 'morning')]: NOW.toISOString() }
    const doses = dosesOn(daily, NOW, log)
    expect(doses.map((d) => d.taken)).toEqual([true, false])
    expect(adherence(daily, log, NOW, 2)).toEqual([
      { date: '2026-11-29', scheduled: 2, taken: 0 },
      { date: '2026-11-30', scheduled: 2, taken: 1 },
    ])
  })

  it('lets a patient un-tick a dose', () => {
    const key = doseKey('met', NOW, 'morning')
    expect(dosesOn(daily, NOW, { [key]: false })[0].taken).toBe(false)
  })
})
