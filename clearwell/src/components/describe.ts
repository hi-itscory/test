import { formatPoint, sentenceName, unitSuffix, type MetricSeries } from '../domain/metrics'
import type { RoutineStatus } from '../domain/routines'
import type { MetricView } from '../domain/topics'
import { daysBetween, fmtSmartDate, relativeDay, spanOfDays } from '../lib/dates'

/** Small wording and routing helpers shared by the screens. */

export function metricRoute(series: MetricSeries): string {
  return series.group === 'vitals' || series.group === 'activity' ? `/track/${series.id}` : `/labs/${series.id}`
}

/** Points for a sparkline: recent history, with blood pressure reduced to its top number. */
export function sparkPoints(series: MetricSeries, now: Date): { date: string; value: number }[] {
  const home = series.points.some((p) => p.origin === 'home')
  const pts = home ? series.points.filter((p) => daysBetween(p.date, now) <= 30) : series.points.slice(-8)
  return pts.map((p) => ({ date: p.date, value: p.value }))
}

export function rangeLabel(view: MetricView): string {
  const { series, current, assessment, targetText, resolved } = view
  if (!current) return 'No result'
  const where = resolved ? `; ${resolved.basis === 'goal' ? 'goal' : 'usual range'} ${targetText}` : ''
  return `${sentenceName(series)}: ${formatPoint(series, current)}${unitSuffix(series.unit)}, ${assessment.label.toLowerCase()}${where}`
}

export function routineStateText(r: RoutineStatus, now: Date): string {
  const series = r.dosesNeeded !== undefined && r.dosesNeeded > 1
  switch (r.state) {
    case 'done':
      if (r.def.once) return 'Complete'
      return r.due ? `Next due ${fmtSmartDate(r.due, now)}` : 'Up to date'
    case 'due-soon':
      if (series && (r.dosesDone ?? 0) < (r.dosesNeeded ?? 0)) return `${r.dosesDone} of ${r.dosesNeeded} doses`
      return `Due ${relativeDay(r.due!, now)}`
    case 'overdue':
      return `Overdue by ${spanOfDays(daysBetween(r.due!, now))}`
    default:
      return 'No record found'
  }
}
