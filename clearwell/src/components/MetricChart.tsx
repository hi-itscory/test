import { useMemo } from 'react'
import { formatPoint, sentenceName } from '../domain/metrics'
import type { MetricView } from '../domain/topics'
import { trackerDef } from '../domain/trackers'
import { addDays, daysBetween, isoDate, parseDate, startOfDay } from '../lib/dates'
import { fmtNumber } from '../lib/format'
import { useApp } from '../state/store'
import { BarsChart } from './charts/BarsChart'
import { TrendChart } from './charts/TrendChart'

interface Props {
  view: MetricView
  /** How far back to show, in days. Omit for everything. */
  days?: number
  height?: number
}

/**
 * Picks the right chart for a number:
 *   blood pressure → floating bars (top number to bottom number)
 *   daily totals (steps, sleep) → bars from zero
 *   everything else → a line over time, with the target zone shaded
 */
export function MetricChart({ view, days, height }: Props) {
  const { model } = useApp()
  const { series, resolved, targetText } = view
  const tracker = trackerDef(series.id)
  const kind = tracker?.chart ?? 'line'

  const points = useMemo(
    () => (days === undefined ? series.points : series.points.filter((p) => daysBetween(p.date, model.now) <= days)),
    [series.points, days, model.now],
  )
  const annotations = useMemo(() => model.annotations(series.id), [model, series.id])
  const name = sentenceName(series)
  const target = resolved?.target
  const targetLabel = resolved ? `${resolved.basis === 'goal' ? 'Your goal' : 'Usual range'}: ${targetText}` : undefined

  if (kind === 'bars') {
    // One bar per calendar day, including days with nothing logged.
    const span = days ?? 30
    const byDay = new Map(points.map((p) => [isoDate(parseDate(p.date)), p.value]))
    const daily = Array.from({ length: span }, (_, i) => {
      const day = isoDate(addDays(startOfDay(model.now), i - span + 1))
      return { date: day, value: byDay.get(day) ?? 0 }
    })
    const goal = target?.low
    return (
      <figure style={{ margin: 0 }}>
        <BarsChart
          points={daily}
          goal={goal}
          format={(v) => fmtNumber(v, series.decimals)}
          unit={series.unit}
          height={height ?? 200}
          label={`${name}, last ${span} days`}
        />
        {goal !== undefined && (
          <figcaption className="chart-caption">
            <span className="key">
              <i className="bar" /> Reached your goal
            </span>
            <span className="key">
              <i className="bar mute" /> Below goal
            </span>
            <span className="key">
              <i className="line" /> Goal: {fmtNumber(goal, 0)} {series.unit}
            </span>
          </figcaption>
        )}
      </figure>
    )
  }

  const firstDate = points[0]?.date
  const shownNotes = firstDate ? annotations.filter((a) => parseDate(a.date) >= parseDate(firstDate)) : []
  return (
    <figure style={{ margin: 0 }}>
      <TrendChart
        points={points}
        mode={kind === 'range' ? 'range' : 'line'}
        band={target}
        annotations={annotations}
        format={(p) => formatPoint(series, p)}
        unit={series.unit}
        height={height ?? 230}
        label={`${name} over time${targetLabel ? `. ${targetLabel}` : ''}`}
      />
      {(targetLabel || shownNotes.length > 0) && (
        <figcaption className="chart-caption">
          {targetLabel && (
            <span className="key">
              <i className={kind === 'range' ? 'line' : 'band'} style={kind === 'range' ? { background: 'var(--good)' } : undefined} />
              {targetLabel}
            </span>
          )}
          {shownNotes.length > 0 && (
            <span className="key">
              <i className="mark" /> Medicine started or changed
            </span>
          )}
        </figcaption>
      )}
    </figure>
  )
}
