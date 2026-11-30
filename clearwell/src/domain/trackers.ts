import type { Target, TrackerId } from './types'

/** Things a patient can log themselves, between visits. */
export interface TrackerField {
  key: 'value' | 'value2'
  label: string
  min: number
  max: number
  step: number
  placeholder: string
}

export interface TrackerDef {
  id: TrackerId
  /** The metric series the readings are stored under. */
  metric: string
  name: string
  addLabel: string
  chart: 'range' | 'line' | 'bars'
  fields: TrackerField[]
  /** A starter goal used when no condition sets one. */
  defaultGoal?: { target: Target; note: string }
  /** Whether each reading is a daily total (one per day) or a moment in time. */
  daily: boolean
}

export const TRACKERS: TrackerDef[] = [
  {
    id: 'bp',
    metric: 'bp',
    name: 'Blood pressure',
    addLabel: 'Add a reading',
    chart: 'range',
    daily: false,
    fields: [
      { key: 'value', label: 'Top number (systolic)', min: 60, max: 260, step: 1, placeholder: '120' },
      { key: 'value2', label: 'Bottom number (diastolic)', min: 30, max: 160, step: 1, placeholder: '80' },
    ],
  },
  {
    id: 'glucose',
    metric: 'glucose-home',
    name: 'Morning blood sugar',
    addLabel: 'Add a reading',
    chart: 'line',
    daily: false,
    fields: [{ key: 'value', label: 'Blood sugar (mg/dL)', min: 20, max: 600, step: 1, placeholder: '110' }],
  },
  {
    id: 'weight',
    metric: 'weight',
    name: 'Weight',
    addLabel: 'Add a weigh-in',
    chart: 'line',
    daily: false,
    fields: [{ key: 'value', label: 'Weight (lb)', min: 50, max: 700, step: 0.1, placeholder: '180' }],
  },
  {
    id: 'steps',
    metric: 'steps',
    name: 'Steps',
    addLabel: 'Add a day',
    chart: 'bars',
    daily: true,
    fields: [{ key: 'value', label: 'Steps', min: 0, max: 100000, step: 100, placeholder: '6000' }],
    defaultGoal: { target: { low: 7000 }, note: 'A starter goal. Any increase from where you are now is a win.' },
  },
  {
    id: 'sleep',
    metric: 'sleep',
    name: 'Sleep',
    addLabel: 'Add a night',
    chart: 'bars',
    daily: true,
    fields: [{ key: 'value', label: 'Hours slept', min: 0, max: 24, step: 0.25, placeholder: '7' }],
    defaultGoal: { target: { low: 7 }, note: 'Most adults do best with 7 or more hours.' },
  },
]

export function trackerDef(id: string): TrackerDef | undefined {
  return TRACKERS.find((t) => t.id === id || t.metric === id)
}
