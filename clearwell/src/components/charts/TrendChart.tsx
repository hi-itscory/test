import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { fmtDate } from '../../lib/dates'
import { fmtLoose } from '../../lib/format'
import { linear, niceTicks, time, timeTicks } from './scale'
import { useMeasure } from './useMeasure'

export interface ChartPoint {
  date: string
  value: number
  value2?: number
  origin?: 'lab' | 'clinic' | 'home'
}

/** The zone to aim for. `high2` is the limit for the second number of a two-part reading. */
export interface ChartBand {
  low?: number
  high?: number
  high2?: number
}

interface Props {
  points: ChartPoint[]
  /** line: one number over time. range: a floating bar from value2 up to value (blood pressure). */
  mode?: 'line' | 'range'
  band?: ChartBand
  annotations?: { date: string; label: string }[]
  format: (p: { value: number; value2?: number }) => string
  unit: string
  height?: number
  label: string
}

const DAY = 86_400_000
const ORIGIN_LABEL = { lab: '', clinic: ' · at a visit', home: ' · at home' }

export function TrendChart({ points, mode = 'line', band, annotations = [], format, unit, height = 220, label }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const layout = useMemo(() => {
    if (width === 0 || points.length === 0) return null
    const xs = points.map((p) => time(p.date))
    const firstX = Math.min(...xs)
    const lastX = Math.max(...xs)
    let x0 = firstX
    let x1 = lastX
    if (x0 === x1) {
      x0 -= 20 * DAY
      x1 += 20 * DAY
    } else {
      const pad = (x1 - x0) * 0.035
      x0 -= pad
      x1 += pad
    }

    const values = points.flatMap((p) => (p.value2 === undefined ? [p.value] : [p.value, p.value2]))
    let lo = Math.min(...values)
    let hi = Math.max(...values)
    for (const edge of [band?.low, band?.high, band?.high2]) {
      if (edge === undefined) continue
      lo = Math.min(lo, edge)
      hi = Math.max(hi, edge)
    }
    const span = hi - lo || Math.abs(hi) * 0.2 || 1
    // Keep a one-sided zone thick enough to read as a zone, not a line.
    if (mode === 'line' && band?.high !== undefined && band.low === undefined) lo = Math.min(lo, band.high - span * 0.3)
    if (mode === 'line' && band?.low !== undefined && band.high === undefined) hi = Math.max(hi, band.low + span * 0.3)
    const ticks = niceTicks(lo - span * 0.05, hi + span * 0.08, 4)
    const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1
    const tickDecimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2

    // Size the left margin to the widest axis label.
    const left = Math.max(30, Math.max(...ticks.map((t) => fmtLoose(t, tickDecimals).length)) * 7 + 14)
    const right = 14
    const plotW = Math.max(width - left - right, 10)
    const xAt = linear([x0, x1], [left, left + plotW])

    // Place annotation labels in up to two rows so neighbours don't overlap.
    const rows: number[] = [-Infinity, -Infinity]
    const notes = annotations
      .map((a) => ({ ...a, x: xAt(time(a.date)) }))
      .filter((a) => a.x >= left && a.x <= left + plotW)
      .sort((a, b) => a.x - b.x)
      .map((a) => {
        const w = a.label.length * 6.3 + 8
        const flip = a.x + w > left + plotW
        const start = flip ? a.x - w : a.x
        const row = rows.findIndex((end) => start > end + 6)
        if (row >= 0) rows[row] = start + w
        return { ...a, flip, row }
      })
    const noteRows = notes.some((n) => n.row === 1) ? 2 : notes.some((n) => n.row === 0) ? 1 : 0

    const top = 12 + noteRows * 15
    const bottom = 26
    const plotH = Math.max(height - top - bottom, 10)
    const yAt = linear([ticks[0], ticks[ticks.length - 1]], [top + plotH, top])

    return {
      left,
      right,
      top,
      bottom,
      plotW,
      plotH,
      xAt,
      yAt,
      ticks,
      step,
      tickDecimals,
      notes,
      // Ticks are placed between the first and last reading, not in the padding around them.
      xTicks: timeTicks(firstX === lastX ? x0 : firstX, firstX === lastX ? x1 : lastX, Math.max(2, Math.floor(plotW / 64))),
      px: points.map((p) => xAt(time(p.date))),
    }
  }, [width, height, points, band, annotations, mode])

  const nearest = (clientX: number, target: HTMLElement): number | null => {
    if (!layout) return null
    const x = clientX - target.getBoundingClientRect().left
    let best = 0
    for (let i = 1; i < layout.px.length; i++) {
      if (Math.abs(layout.px[i] - x) < Math.abs(layout.px[best] - x)) best = i
    }
    return best
  }

  const onMove = (e: PointerEvent<HTMLDivElement>) => setActive(nearest(e.clientX, e.currentTarget))
  const onLeave = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') setActive(null)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      // The first key press lands on the newest reading; after that, step through them.
      if (active === null) setActive(points.length - 1)
      else setActive(Math.min(points.length - 1, Math.max(0, active + (e.key === 'ArrowLeft' ? -1 : 1))))
    } else if (e.key === 'Escape') {
      setActive(null)
    }
  }

  if (points.length === 0) {
    return <div className="empty small">No readings yet.</div>
  }

  const body = () => {
    if (!layout) return null
    const { left, top, plotW, plotH, xAt, yAt, ticks, tickDecimals, notes, xTicks, px, step } = layout
    const plotRight = left + plotW
    const plotBottom = top + plotH
    const last = points.length - 1
    const dense = points.length > 40
    const goalLines = mode === 'range' ? [band?.high, band?.high2].filter((v): v is number => v !== undefined) : []
    const shownTicks = ticks.filter((t) => goalLines.every((g) => Math.abs(t - g) > step * 0.45))
    const barW = Math.min(9, Math.max(3, (plotW / points.length) * 0.55))

    const bandTop = band?.high !== undefined ? yAt(band.high) : top
    const bandBottom = band?.low !== undefined ? yAt(band.low) : plotBottom
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px[i].toFixed(1)},${yAt(p.value).toFixed(1)}`).join('')

    const a = active === null ? null : points[active]
    const ax = active === null ? 0 : px[active]
    // Put the end label on the side the line isn't arriving from, so the two never cross.
    const rising = last === 0 || points[last - 1].value <= points[last].value
    const endY = yAt(points[last].value)
    const endLabelAbove = rising ? endY - 12 > top + 4 : endY + 24 > plotBottom

    return (
      <>
        <svg width={width} height={height} role="img" aria-label={label}>
          {/* zone to aim for */}
          {mode === 'line' && band && (band.low !== undefined || band.high !== undefined) && (
            <g>
              <rect
                x={left}
                y={bandTop}
                width={plotW}
                height={Math.max(bandBottom - bandTop, 0)}
                fill="var(--good)"
                opacity={0.1}
              />
              {band.high !== undefined && (
                <line x1={left} x2={plotRight} y1={bandTop} y2={bandTop} stroke="var(--good)" strokeOpacity={0.55} />
              )}
              {band.low !== undefined && (
                <line x1={left} x2={plotRight} y1={bandBottom} y2={bandBottom} stroke="var(--good)" strokeOpacity={0.55} />
              )}
            </g>
          )}

          {/* grid and y axis */}
          {shownTicks.map((t) => (
            <g key={t}>
              <line x1={left} x2={plotRight} y1={yAt(t)} y2={yAt(t)} stroke="var(--grid)" />
              <text x={left - 8} y={yAt(t) + 4} textAnchor="end">
                {fmtLoose(t, tickDecimals)}
              </text>
            </g>
          ))}
          {goalLines.map((g) => (
            <g key={`goal-${g}`}>
              <line x1={left} x2={plotRight} y1={yAt(g)} y2={yAt(g)} stroke="var(--good)" strokeOpacity={0.7} strokeWidth={1.5} />
              <text x={left - 8} y={yAt(g) + 4} textAnchor="end" className="note">
                {fmtLoose(g, 0)}
              </text>
            </g>
          ))}
          <line x1={left} x2={plotRight} y1={plotBottom} y2={plotBottom} stroke="var(--axis)" />

          {/* x axis */}
          {xTicks.map((t) => {
            const x = xAt(t.at)
            return (
              <text key={t.at} x={x} y={plotBottom + 18} textAnchor={x < left + 16 ? 'start' : x > plotRight - 16 ? 'end' : 'middle'}>
                {t.label}
              </text>
            )
          })}

          {/* medicine changes */}
          {notes.map((n) => (
            <g key={`${n.date}-${n.label}`}>
              <line x1={n.x} x2={n.x} y1={n.row >= 0 ? 16 + n.row * 15 : top} y2={plotBottom} stroke="var(--ink-3)" strokeOpacity={0.55} />
              {n.row >= 0 && (
                <text x={n.flip ? n.x - 5 : n.x + 5} y={12 + n.row * 15} textAnchor={n.flip ? 'end' : 'start'} className="note">
                  {n.label}
                </text>
              )}
            </g>
          ))}

          {/* crosshair */}
          {a && <line x1={ax} x2={ax} y1={top} y2={plotBottom} stroke="var(--ink-3)" />}

          {/* data */}
          {mode === 'line' ? (
            <g>
              <path d={linePath} fill="none" stroke="var(--series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {points.map((p, i) =>
                dense && i !== last && i !== active ? null : (
                  <circle
                    key={i}
                    cx={px[i]}
                    cy={yAt(p.value)}
                    r={i === active ? 6 : i === last ? 5 : 4}
                    fill="var(--series)"
                    stroke="var(--surface)"
                    strokeWidth={2}
                  />
                ),
              )}
              {active === null && (
                <text
                  x={px[last]}
                  y={endLabelAbove ? endY - 12 : endY + 22}
                  textAnchor={px[last] > plotRight - 28 ? 'end' : 'middle'}
                  className="strong"
                >
                  {format(points[last])}
                </text>
              )}
            </g>
          ) : (
            <g>
              {points.map((p, i) => {
                const yTop = yAt(p.value)
                const yBottom = yAt(p.value2 ?? p.value)
                return (
                  <rect
                    key={i}
                    x={px[i] - barW / 2}
                    y={yTop}
                    width={barW}
                    height={Math.max(yBottom - yTop, barW)}
                    rx={barW / 2}
                    fill="var(--series)"
                    opacity={active === null || active === i ? 1 : 0.45}
                  />
                )
              })}
            </g>
          )}
        </svg>
        {a && (
          <div
            className="chart-tip"
            style={{ left: Math.min(Math.max(ax, 70), width - 70), top: yAt(a.value) }}
            role="status"
          >
            <b>
              {format(a)}
              {unit === '%' ? '%' : unit ? ` ${unit}` : ''}
            </b>
            <span>
              {fmtDate(a.date, 'medium')}
              {a.origin ? ORIGIN_LABEL[a.origin] : ''}
            </span>
          </div>
        )}
      </>
    )
  }

  return (
    <div
      ref={ref}
      className="chart"
      style={{ height }}
      tabIndex={0}
      aria-label={`${label}. Use the left and right arrow keys to step through readings.`}
      onPointerMove={onMove}
      onPointerDown={onMove}
      onPointerLeave={onLeave}
      onBlur={() => setActive(null)}
      onKeyDown={onKey}
    >
      {body()}
    </div>
  )
}
