import {
  Activity,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronRight,
  FlaskConical,
  Minus,
  Moon,
  Pill,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import type { Alert, AlertKind, AlertTone } from '../domain/alerts'
import { SLOT_LABEL, SLOTS, type Dose, type Slot } from '../domain/meds'
import { formatPoint, unitSuffix } from '../domain/metrics'
import type { RoutineStatus } from '../domain/routines'
import type { MetricView } from '../domain/topics'
import type { Level } from '../domain/types'
import { daysBetween, fmtSmartDate, isoDate } from '../lib/dates'
import { lowerFirst } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'
import { RangeBar, Ring, Sparkline } from './charts/small'
import { metricRoute, rangeLabel, routineStateText, sparkPoints } from './describe'
import { LevelChip, Sheet } from './ui'

/* ------------------------------------------------------------------ Stat tile */

export function StatTile({ view }: { view: MetricView }) {
  const { model } = useApp()
  const { series, current, assessment, resolved } = view
  if (!current) return null
  return (
    <Link to={metricRoute(series)} className="card stat" aria-label={rangeLabel(view)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <div className="stat-label">
          {series.friendly}
          {series.friendly !== series.name && <small className="term">{series.name}</small>}
        </div>
        <Sparkline points={sparkPoints(series, model.now)} band={resolved?.target} width={68} height={30} />
      </div>
      <div className="stat-value">
        {formatPoint(series, current)}
        {series.unit && <span className="unit">{series.unit}</span>}
      </div>
      <div className="stat-foot">
        <LevelChip level={assessment.level}>{assessment.level === 'neutral' ? 'Tracking' : assessment.label}</LevelChip>
      </div>
      <div className="tiny faint">
        {current.basis === 'average' ? '7-day home average' : fmtSmartDate(current.date, model.now)}
      </div>
    </Link>
  )
}

/* ------------------------------------------------------------------ Lab row */

export function MetricRow({ view }: { view: MetricView }) {
  const { model } = useApp()
  const { series, current, assessment, resolved } = view
  const latestText = series.textResults[series.textResults.length - 1]
  const isNew = current ? daysBetween(current.date, model.now) <= 7 : false
  return (
    <Link to={metricRoute(series)} className="row" aria-label={rangeLabel(view)}>
      <div className="row-main">
        <div className="row-title">{series.friendly}</div>
        <div className="row-sub">
          {series.friendly !== series.name && <span className="term">{series.name} · </span>}
          {current ? fmtSmartDate(current.date, model.now) : latestText ? fmtSmartDate(latestText.date, model.now) : ''}
          {isNew && <span style={{ color: 'var(--accent)', fontWeight: 650 }}> · New</span>}
        </div>
        {current && resolved && series.def?.kind !== 'bp' && (
          <div style={{ maxWidth: 260, marginTop: 4 }}>
            <RangeBar value={current.value} target={resolved.target} bare label="" />
          </div>
        )}
      </div>
      <div style={{ textAlign: 'right', flex: 'none' }}>
        {current ? (
          <>
            <div className="row-title nums" style={{ fontSize: 18 }}>
              {formatPoint(series, current)}
              <span className="faint" style={{ fontSize: 12.5, fontWeight: 600 }}>
                {unitSuffix(series.unit)}
              </span>
            </div>
            <div style={{ marginTop: 4 }}>
              <LevelChip level={assessment.level}>{assessment.label}</LevelChip>
            </div>
          </>
        ) : (
          <div className="row-sub">{latestText?.text}</div>
        )}
      </div>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
  )
}

/* ------------------------------------------------------------------ Alerts */

const KIND_ICON: Record<AlertKind, LucideIcon> = {
  result: FlaskConical,
  refill: Pill,
  routine: CalendarCheck,
  visit: CalendarDays,
  tracking: Activity,
  progress: Sparkles,
}

const TONE_LEVEL: Record<AlertTone, Level | 'accent'> = { do: 'attention', know: 'accent', good: 'good' }

export function AlertIcon({ alert }: { alert: Alert }) {
  const Icon = KIND_ICON[alert.kind]
  return (
    <span className={`tile-icon small lv-${TONE_LEVEL[alert.tone]}`} aria-hidden="true">
      <Icon size={18} strokeWidth={2} />
    </span>
  )
}

/** One-line version for the home screen. */
export function AlertRow({ alert }: { alert: Alert }) {
  return (
    <Link to={alert.to} className="card alert compact">
      <AlertIcon alert={alert} />
      <div>
        <h3>{alert.title}</h3>
        <p>{alert.body}</p>
      </div>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
  )
}

/* ------------------------------------------------------------------ Today's doses */

const SLOT_ICON: Record<Slot, LucideIcon> = { morning: Sunrise, midday: Sun, evening: Sunset, bedtime: Moon }

export function DoseList({ doses }: { doses: Dose[] }) {
  const { actions } = useApp()
  if (doses.length === 0) {
    return <p className="muted small" style={{ padding: '4px 20px 18px' }}>Nothing scheduled for today.</p>
  }
  return (
    <div style={{ paddingBottom: 8 }}>
      {SLOTS.filter((slot) => doses.some((d) => d.slot === slot)).map((slot) => {
        const Icon = SLOT_ICON[slot]
        return (
          <div key={slot}>
            <div className="slot-head">
              <Icon size={15} aria-hidden="true" />
              {SLOT_LABEL[slot]}
            </div>
            {doses
              .filter((d) => d.slot === slot)
              .map((d) => (
                <div key={d.key} className={`dose${d.taken ? ' done' : ''}`}>
                  <button
                    type="button"
                    className="check"
                    aria-pressed={d.taken}
                    aria-label={`${d.med.title} ${d.med.strength ?? ''}, ${SLOT_LABEL[slot].toLowerCase()}: ${d.taken ? 'taken' : 'not taken yet'}`}
                    onClick={() => actions.toggleDose(d.key, !d.taken)}
                  >
                    <Check size={17} strokeWidth={3} aria-hidden="true" />
                  </button>
                  <Link to={`/meds/${d.med.id}`} className="row-main">
                    <div className="row-title">
                      {d.med.title} <span className="faint" style={{ fontWeight: 500 }}>{d.med.strength}</span>
                    </div>
                    <div className="row-sub">
                      {d.med.purpose || d.med.scheduleText}
                      {d.med.schedule.kind === 'weekly' && ' · once a week'}
                    </div>
                  </Link>
                </div>
              ))}
          </div>
        )
      })}
    </div>
  )
}

export function DoseRing({ doses, size = 46 }: { doses: Dose[]; size?: number }) {
  const taken = doses.filter((d) => d.taken).length
  return (
    <Ring value={doses.length ? taken / doses.length : 0} size={size} label={`${taken} of ${doses.length} doses taken today`}>
      {taken}/{doses.length}
    </Ring>
  )
}

/* ------------------------------------------------------------------ Routine care rows */

const ROUTINE_MARK: Record<RoutineStatus['state'], LucideIcon> = {
  done: Check,
  'due-soon': CalendarDays,
  overdue: TriangleAlert,
  'no-record': Minus,
}

export function RoutineRow({ routine }: { routine: RoutineStatus }) {
  const { model, actions } = useApp()
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(isoDate(model.now))
  const Mark = ROUTINE_MARK[routine.state]
  const needsAction = routine.state !== 'done'
  return (
    <div className="todo">
      <span className={`todo-mark ${routine.state}`} aria-hidden="true">
        <Mark size={15} strokeWidth={2.6} />
      </span>
      <div className="row-main">
        <div className="row-title">{routine.def.label}</div>
        <div className="row-sub">
          {routine.lastDone
            ? `Last ${routine.def.kind === 'vaccine' ? 'given' : 'done'} ${fmtSmartDate(routine.lastDone, model.now)}${
                routine.lastNote ? ` (${lowerFirst(routine.lastNote)})` : ''
              }${routine.doneBy === 'you' ? ' — added by you' : ''}`
            : 'Nothing in your connected records. You may have had it somewhere else.'}
        </div>
        {needsAction && <div className="row-sub" style={{ marginTop: 4 }}>{routine.def.why}</div>}
        {needsAction && (
          <div style={{ marginTop: 8 }}>
            <button type="button" className="btn small quiet" onClick={() => setOpen(true)}>
              I’ve had this done
            </button>
          </div>
        )}
        {routine.doneBy === 'you' && (
          <button type="button" className="more" style={{ marginTop: 6 }} onClick={() => actions.setRoutineDone(routine.id, null)}>
            Remove my date
          </button>
        )}
      </div>
      <div className="todo-side">
        <LevelChip
          level={routine.state === 'done' ? 'good' : routine.state === 'overdue' ? 'attention' : routine.state === 'due-soon' ? 'watch' : 'neutral'}
        >
          {routineStateText(routine, model.now)}
        </LevelChip>
      </div>
      <Sheet title={routine.def.label} open={open} onClose={() => setOpen(false)}>
        <p className="muted">
          Records don’t always follow you between clinics. If you’ve had this done, add the date and Clearwell will count
          it.
        </p>
        <div className="field">
          <label htmlFor={`done-${routine.id}`}>When was it done?</label>
          <input
            id={`done-${routine.id}`}
            className="input"
            type="date"
            max={isoDate(model.now)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn block"
          disabled={!date}
          onClick={() => {
            actions.setRoutineDone(routine.id, date)
            setOpen(false)
          }}
        >
          Save
        </button>
      </Sheet>
    </div>
  )
}
