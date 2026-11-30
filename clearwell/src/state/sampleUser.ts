import { addDays, isoDate, startOfDay } from '../lib/dates'
import { seeded, seededNormal } from '../lib/prng'
import { doseKey, slotsOn, SLOT_HOUR, type DoseLog, type MedView } from '../domain/meds'
import type { TrackEntry } from '../domain/types'

/**
 * Home readings and a dose history for the sample patient, so the tracking
 * and medicine screens have something to show. Each value depends only on its
 * calendar date, so the same day always shows the same number.
 */

const DAYS = 60

function stamp(day: Date, hour: number, minute: number): string {
  const d = new Date(day)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

export function buildSampleEntries(now: Date): TrackEntry[] {
  const today = startOfDay(now)
  const entries: TrackEntry[] = []

  for (let back = DAYS; back >= 1; back--) {
    const day = addDays(today, -back)
    const key = isoDate(day)
    const progress = 1 - back / DAYS // 0 → 1 as we approach today
    const weekend = day.getDay() === 0 || day.getDay() === 6

    // Blood pressure most mornings, drifting down as the new dose settles in.
    if (seeded(`bp-on:${key}`) < 0.8) {
      entries.push({
        id: `s-bp-${key}`,
        tracker: 'bp',
        date: stamp(day, 7, 30),
        value: Math.round(133 - 8 * progress + 5 * seededNormal(`bp-s:${key}`)),
        value2: Math.round(83 - 5 * progress + 3 * seededNormal(`bp-d:${key}`)),
      })
    }

    // Morning blood sugar a few times a week.
    if (seeded(`glu-on:${key}`) < 0.55) {
      entries.push({
        id: `s-glu-${key}`,
        tracker: 'glucose',
        date: stamp(day, 7, 10),
        value: Math.round(135 - 14 * progress + 8 * seededNormal(`glu:${key}`)),
      })
    }

    // A weigh-in every few days.
    if (back % 3 === 0) {
      entries.push({
        id: `s-wt-${key}`,
        tracker: 'weight',
        date: stamp(day, 7, 0),
        value: Math.round((189.6 - 6.2 * progress + 0.3 * seededNormal(`wt:${key}`)) * 10) / 10,
      })
    }

    entries.push({
      id: `s-steps-${key}`,
      tracker: 'steps',
      date: stamp(day, 21, 0),
      value: Math.max(1500, Math.round((6300 + 900 * progress + (weekend ? 1200 : 0) + 1700 * seededNormal(`steps:${key}`)) / 10) * 10),
    })

    entries.push({
      id: `s-sleep-${key}`,
      tracker: 'sleep',
      date: stamp(day, 7, 0),
      value: Math.round(Math.min(9.5, Math.max(4.5, 6.8 + (weekend ? 0.5 : 0) + 0.7 * seededNormal(`sleep:${key}`))) * 4) / 4,
    })
  }
  return entries
}

/** A realistic dose history: nearly every dose taken, a few misses, and this morning's done. */
export function buildSampleDoses(meds: MedView[], now: Date): DoseLog {
  const today = startOfDay(now)
  const log: DoseLog = {}
  for (const med of meds) {
    for (let back = 35; back >= 0; back--) {
      const day = addDays(today, -back)
      for (const slot of slotsOn(med, day)) {
        const key = doseKey(med.id, day, slot)
        const taken =
          back === 0
            ? slot === 'morning' && now.getHours() >= 7
            : back <= 7 || seeded(`dose:${key}`) < 0.93
        if (taken) log[key] = stamp(day, Math.max(SLOT_HOUR[slot] - 2, 7), 5)
      }
    }
  }
  return log
}
