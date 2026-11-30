import { describe, expect, it } from 'vitest'
import { metricDef } from '../knowledge/metrics'
import { assess, buildSeries, currentValue, describeTarget, latestDelta, resolveTarget, sentenceName, type GoalRef, type MetricSeries } from './metrics'
import { emptyRecord, type Observation, type TrackEntry } from './types'

const NOW = new Date(2026, 10, 30, 9, 15)

function lab(loinc: string, text: string, date: string, value: number, extra: Partial<Observation> = {}): Observation {
  return {
    id: `${loinc}-${date}`,
    sourceId: 's',
    codings: [{ system: 'http://loinc.org', code: loinc }],
    text,
    category: 'laboratory',
    date,
    value,
    unit: '',
    ...extra,
  }
}

function seriesOf(observations: Observation[], entries: TrackEntry[] = []): Map<string, MetricSeries> {
  return buildSeries({ ...emptyRecord(), observations }, entries)
}

describe('grouping results into series', () => {
  it('identifies a test by its LOINC code and sorts oldest first', () => {
    const series = seriesOf([lab('4548-4', 'HbA1c', '2026-11-18', 7.1), lab('4548-4', 'HbA1c', '2026-08-12', 7.5)]).get('a1c')!
    expect(series.friendly).toBe('Average blood sugar')
    expect(series.points.map((p) => p.value)).toEqual([7.5, 7.1])
  })

  it('falls back to the test name when there is no code', () => {
    const o = { ...lab('', 'Hemoglobin A1c', '2026-01-01', 6.2), codings: [] }
    expect(seriesOf([o]).has('a1c')).toBe(true)
  })

  it('keeps tests it does not recognise, under their own name', () => {
    const series = [...seriesOf([lab('99999-9', 'Zinc level', '2026-01-01', 80, { unit: 'ug/dL' })]).values()][0]
    expect(series).toMatchObject({ name: 'Zinc level', group: 'other', unit: 'ug/dL' })
  })

  it('converts kilograms to pounds so a series never mixes units', () => {
    const o = lab('29463-7', 'Body weight', '2026-01-01', 80, { unit: 'kg', category: 'vital-signs' })
    expect(seriesOf([o]).get('weight')!.points[0].value).toBeCloseTo(176.4, 1)
  })

  it('pairs systolic and diastolic readings sent as separate results', () => {
    const series = seriesOf([
      lab('8480-6', 'Systolic', '2026-01-01T08:00:00Z', 128, { category: 'vital-signs' }),
      lab('8462-4', 'Diastolic', '2026-01-01T08:00:00Z', 78, { category: 'vital-signs' }),
    ]).get('bp')!
    expect(series.points[0]).toMatchObject({ value: 128, value2: 78 })
  })

  it('merges home readings with clinic readings', () => {
    const entries: TrackEntry[] = [{ id: 'e1', tracker: 'weight', date: '2026-11-29T07:00:00Z', value: 183 }]
    const series = seriesOf([lab('29463-7', 'Body weight', '2026-11-16', 185, { unit: 'lb', category: 'vital-signs' })], entries).get('weight')!
    expect(series.points.map((p) => p.origin)).toEqual(['clinic', 'home'])
  })
})

describe('what a result is compared against', () => {
  const a1c = seriesOf([lab('4548-4', 'HbA1c', '2026-11-18', 7.1, { refHigh: 5.6, interpretation: 'H' })]).get('a1c')!
  const goal: GoalRef = { target: { high: 7, exclusiveHigh: true }, topicId: 'diabetes-t2', topicName: 'Type 2 diabetes' }

  it('uses the lab’s own range when there is no personal goal', () => {
    const resolved = resolveTarget(a1c, new Map(), 'female')!
    expect(resolved).toMatchObject({ basis: 'range', source: 'lab', target: { high: 5.6 } })
    expect(assess(a1c.points[0], resolved)).toMatchObject({ level: 'attention', label: 'High' })
  })

  it('prefers a personal goal over the lab’s range', () => {
    const resolved = resolveTarget(a1c, new Map([['a1c', goal]]), 'female')!
    expect(resolved.basis).toBe('goal')
    expect(assess(a1c.points[0], resolved)).toMatchObject({ level: 'watch', label: 'Just above goal' })
  })

  it('falls back to a typical range, by sex where it differs', () => {
    const hdl = seriesOf([lab('2085-9', 'HDL', '2026-01-01', 45)]).get('hdl')!
    expect(resolveTarget(hdl, new Map(), 'female')).toMatchObject({ source: 'typical', target: { low: 50 } })
    expect(resolveTarget(hdl, new Map(), 'male')).toMatchObject({ source: 'typical', target: { low: 40 } })
  })
})

describe('judging a value', () => {
  const range = (low?: number, high?: number, exclusiveHigh?: boolean) =>
    ({ target: { low, high, exclusiveHigh }, basis: 'range', source: 'lab' }) as const

  it('treats the limits of a lab range as inside it', () => {
    expect(assess({ value: 99 }, range(70, 99)).level).toBe('good')
    expect(assess({ value: 70 }, range(70, 99)).level).toBe('good')
  })

  it('treats "under 7" as not including 7', () => {
    expect(assess({ value: 7 }, range(undefined, 7, true)).level).toBe('watch')
    expect(assess({ value: 6.9 }, range(undefined, 7, true)).level).toBe('good')
  })

  it('separates a little off from clearly off', () => {
    expect(assess({ value: 104 }, range(70, 99))).toMatchObject({ level: 'watch', label: 'Slightly high' })
    expect(assess({ value: 140 }, range(70, 99))).toMatchObject({ level: 'attention', label: 'High' })
    expect(assess({ value: 64 }, range(70, 99))).toMatchObject({ level: 'watch', label: 'Slightly low' })
    expect(assess({ value: 40 }, range(70, 99))).toMatchObject({ level: 'attention', label: 'Low' })
  })

  it('respects a lab’s critical flag', () => {
    expect(assess({ value: 6.4, flag: 'HH' }, range(3.5, 5.1)).level).toBe('urgent')
  })

  it('judges both numbers of a blood pressure reading', () => {
    const bpGoal = { target: { high: 130, high2: 80, exclusiveHigh: true }, basis: 'goal', source: 'goal' } as const
    expect(assess({ value: 126, value2: 78 }, bpGoal).level).toBe('good')
    expect(assess({ value: 126, value2: 84 }, bpGoal)).toMatchObject({ level: 'watch', label: 'Just above goal' })
    expect(assess({ value: 158, value2: 78 }, bpGoal).level).toBe('attention')
  })

  it('stays neutral when there is nothing to compare against', () => {
    expect(assess({ value: 184 }, undefined).level).toBe('neutral')
    expect(assess(undefined, undefined).level).toBe('neutral')
  })

  it('uses the lab’s flag when no range was sent', () => {
    expect(assess({ value: 12, flag: 'L' }, undefined)).toMatchObject({ level: 'attention', label: 'Low' })
    expect(assess({ value: 12, flag: 'N' }, undefined).level).toBe('good')
  })
})

describe('describing things in words', () => {
  const s = { unit: 'mg/dL', decimals: 0 }
  it('describes targets the way a person would', () => {
    expect(describeTarget({ low: 70, high: 99 }, s)).toBe('70–99 mg/dL')
    expect(describeTarget({ high: 100, exclusiveHigh: true }, s)).toBe('under 100 mg/dL')
    expect(describeTarget({ low: 60 }, { unit: 'mL/min', decimals: 0 })).toBe('60 mL/min or more')
    expect(describeTarget({ high: 7, exclusiveHigh: true }, { unit: '%', decimals: 1 })).toBe('under 7%')
    expect(describeTarget({ high: 130, high2: 80, exclusiveHigh: true }, { unit: 'mmHg', decimals: 0 })).toBe('under 130/80')
  })

  it('puts plain words first and the lab term in brackets', () => {
    expect(sentenceName({ friendly: 'Average blood sugar', name: 'A1c' })).toBe('Average blood sugar (A1c)')
    expect(sentenceName({ friendly: 'Vitamin D', name: 'Vitamin D, 25-OH' })).toBe('Vitamin D')
    expect(sentenceName({ friendly: 'Blood pressure', name: 'Blood pressure' })).toBe('Blood pressure')
  })
})

describe('change over time', () => {
  it('calls a move toward the target better, and away from it worse', () => {
    const series = seriesOf([lab('4548-4', 'A1c', '2026-08-12', 7.5), lab('4548-4', 'A1c', '2026-11-18', 7.1)]).get('a1c')!
    const goal = { target: { high: 7, exclusiveHigh: true }, basis: 'goal', source: 'goal' } as const
    expect(latestDelta(series, goal)).toMatchObject({ direction: 'down', tone: 'better' })
    const tsh = seriesOf([lab('3016-3', 'TSH', '2026-04-29', 3.92), lab('3016-3', 'TSH', '2026-11-18', 5.84)]).get('tsh')!
    expect(latestDelta(tsh, { target: { low: 0.45, high: 4.5 }, basis: 'range', source: 'lab' })).toMatchObject({ direction: 'up', tone: 'worse' })
  })

  it('stays neutral for movement inside the target', () => {
    const series = seriesOf([lab('2823-3', 'Potassium', '2026-08-12', 4.3), lab('2823-3', 'Potassium', '2026-11-18', 4.4)]).get('potassium')!
    expect(latestDelta(series, { target: { low: 3.5, high: 5.2 }, basis: 'range', source: 'lab' })?.tone).toBe('neutral')
  })
})

describe('the value shown as "now"', () => {
  const reading = (daysAgo: number, value: number, value2: number): TrackEntry => {
    const d = new Date(NOW)
    d.setDate(d.getDate() - daysAgo)
    return { id: `e${daysAgo}`, tracker: 'bp', date: d.toISOString(), value, value2 }
  }

  it('averages a week of home blood pressure readings', () => {
    const series = seriesOf([], [reading(1, 120, 76), reading(2, 130, 80), reading(4, 125, 78)]).get('bp')!
    expect(currentValue(series, NOW)).toMatchObject({ value: 125, value2: 78, basis: 'average', count: 3 })
  })

  it('uses the latest reading when there are too few to average', () => {
    const series = seriesOf([], [reading(1, 120, 76), reading(20, 150, 95)]).get('bp')!
    expect(currentValue(series, NOW)).toMatchObject({ value: 120, basis: 'latest' })
  })

  it('never averages lab results', () => {
    const series = seriesOf([lab('4548-4', 'A1c', '2026-11-27', 7.5), lab('4548-4', 'A1c', '2026-11-28', 7.1), lab('4548-4', 'A1c', '2026-11-29', 7.3)]).get('a1c')!
    expect(currentValue(series, NOW)).toMatchObject({ value: 7.3, basis: 'latest' })
  })
})

describe('the dictionary', () => {
  it('has a plain-language entry for the common tests', () => {
    for (const id of ['a1c', 'ldl', 'egfr', 'tsh', 'hgb', 'bp', 'weight']) {
      const def = metricDef(id)!
      expect(def.friendly.length).toBeGreaterThan(0)
      expect(def.about.length).toBeGreaterThan(20)
    }
  })
})
