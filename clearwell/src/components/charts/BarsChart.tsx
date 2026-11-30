import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { fmtDate } from '../../lib/dates'
import { fmtLoose } from '../../lib/format'
import { linear, niceTicks } from './scale'
import { useMeasure } from './useMeasure'

interface Props {
  points: { date: string; value: number }[]
  /** Daily goal: bars that reach it are drawn in the full accent, the rest in a lighter step. */
  goal?: number
  format: (value: number) => string
  unit: string
  height?: number
  label: string
}

/** One bar per day, growing from a zero baseline. */
export function BarsChart({ points, goal, format, unit, height = 200, label }: Props) {
  const [ref, width] = useMeasure<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)

  const layout = useMemo(() => {
    if (width === 0 || points.length === 0) return null
    const max = Math.max(...points.map((p) => p.value), goal ?? 0)
    const ticks = niceTicks(0, max * 1.05, 3)
    const widest = Math.max(...ticks.map((t) => fmtLoose(t, 1).length), goal === undefined ? 0 : fmtLoose(goal, 1).length)
    const left = Math.max(30, widest * 7 + 14)
    const right = 6
    const top = 14
    const bottom = 26
    const plotW = Math.max(width - left - right, 10)
    const plotH = Math.max(height - top - bottom, 10)
    const yAt = linear([0, ticks[ticks.length - 1]], [top + plotH, top])
    const slot = plotW / points.length
    const barW = Math.min(24, Math.max(2, slot - 2))
    const every = Math.max(1, Math.ceil(58 / slot))
    return { left, top, plotW, plotH, ticks, yAt, slot, barW, every }
  }, [width, height, points, goal])

  const indexAt = (clientX: number, target: HTMLElement): number | null => {
    if (!layout) return null
    const x = clientX - target.getBoundingClientRect().left - layout.left
    return Math.min(points.length - 1, Math.max(0, Math.floor(x / layout.slot)))
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => setActive(indexAt(e.clientX, e.currentTarget))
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

  if (points.length === 0) return <div className="empty small">Nothing logged yet.</div>

  const body = () => {
    if (!layout) return null
    const { left, top, plotW, plotH, ticks, yAt, slot, barW, every } = layout
    const baseline = top + plotH
    const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1
    const shownTicks = ticks.filter((t) => t > 0 && (goal === undefined || Math.abs(t - goal) > step * 0.55))
    const r = Math.min(4, barW / 2)
    const a = active === null ? null : points[active]
    const ax = active === null ? 0 : left + slot * active + slot / 2

    return (
      <>
        <svg width={width} height={height} role="img" aria-label={label}>
          {shownTicks.map((t) => (
            <g key={t}>
              <line x1={left} x2={left + plotW} y1={yAt(t)} y2={yAt(t)} stroke="var(--grid)" />
              <text x={left - 8} y={yAt(t) + 4} textAnchor="end">
                {fmtLoose(t, 1)}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = left + slot * i + (slot - barW) / 2
            const y = yAt(p.value)
            const h = Math.max(baseline - y, 0)
            const rr = Math.min(r, h)
            const met = goal === undefined || p.value >= goal
            return (
              <path
                key={p.date}
                d={`M${x},${baseline} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + barW - rr} Q${x + barW},${y} ${x + barW},${y + rr} V${baseline} Z`}
                fill={met ? 'var(--series)' : 'var(--accent-mute)'}
                opacity={active === null || active === i ? 1 : 0.5}
              />
            )
          })}
          {goal !== undefined && (
            <g>
              <line x1={left} x2={left + plotW} y1={yAt(goal)} y2={yAt(goal)} stroke="var(--ink-3)" />
              <text x={left - 8} y={yAt(goal) + 4} textAnchor="end" className="note">
                {fmtLoose(goal, 1)}
              </text>
            </g>
          )}
          <line x1={left} x2={left + plotW} y1={baseline} y2={baseline} stroke="var(--axis)" />
          {points.map((p, i) =>
            (points.length - 1 - i) % every === 0 ? (
              <text
                key={p.date}
                x={left + slot * i + slot / 2}
                y={baseline + 18}
                textAnchor={i === points.length - 1 && slot < 40 ? 'end' : 'middle'}
              >
                {fmtDate(p.date, 'short')}
              </text>
            ) : null,
          )}
        </svg>
        {a && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(ax, 64), width - 64), top: yAt(a.value) }} role="status">
            <b>
              {format(a.value)} {unit}
            </b>
            <span>{fmtDate(a.date, 'dayMonth')}</span>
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
      aria-label={`${label}. Use the left and right arrow keys to step through days.`}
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
