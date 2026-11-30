import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { AddReading } from '../components/AddReading'
import { MetricChart } from '../components/MetricChart'
import { Back, Footnote, LevelChip, SectionHead, Seg } from '../components/ui'
import { assess, formatPoint, unitSuffix } from '../domain/metrics'
import { trackerDef } from '../domain/trackers'
import { fmtDate } from '../lib/dates'
import { lowerFirst } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

type Span = '30' | '90' | '365' | 'all'
const ORIGIN = { home: 'At home', clinic: 'At a visit', lab: 'Lab' }

export function TrackDetail({ id }: { id: string }) {
  const { model, actions } = useApp()
  const [span, setSpan] = useState<Span>('30')
  const [adding, setAdding] = useState(false)
  const tracker = trackerDef(id)
  const view = model.views.get(tracker?.metric ?? id)
  const series = view?.series
  const def = series?.def
  const title = tracker?.name ?? series?.friendly ?? 'Tracking'
  const goal = view?.resolved?.goal
  const [showAll, setShowAll] = useState(false)
  const allRows = series ? [...series.points].reverse() : []
  const rows = showAll ? allRows : allRows.slice(0, 10)
  const bars = tracker?.chart === 'bars'

  return (
    <>
      <Back to="/track">Track</Back>
      <div className="page-head" style={{ paddingTop: 8 }}>
        <h1>{title}</h1>
        {def?.about && <p className="lede">{def.about}</p>}
      </div>

      <div className="split">
        <div>
          <section className="section" style={{ marginTop: 20 }}>
            <div className="card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                {view?.current && series ? (
                  <div className="figure">
                    <div className="figure-value">
                      {formatPoint(series, view.current)}
                      <span className="unit">{series.unit}</span>
                    </div>
                    <div className="figure-meta">
                      {view.assessment.level !== 'neutral' && <LevelChip level={view.assessment.level}>{view.assessment.label}</LevelChip>}
                      <span className="small muted">
                        {view.current.basis === 'average'
                          ? `Average of ${view.current.count} readings in the last 7 days`
                          : `Latest reading · ${fmtDate(view.current.date, 'medium')}`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="muted">Nothing logged yet. Add your first reading to start a trend.</p>
                )}
                {tracker && (
                  <button type="button" className="btn" onClick={() => setAdding(true)}>
                    <Plus size={18} aria-hidden="true" />
                    Add
                  </button>
                )}
              </div>
              {view?.targetText && (
                <div className="small muted">
                  {view.resolved?.basis === 'goal' ? 'Your goal' : 'Usual range'}: <strong style={{ color: 'var(--ink)' }}>{view.targetText}</strong>
                  {goal && goal.topicId !== 'habits' && (
                    <>
                      {' '}
                      · for{' '}
                      <Link to={`/health/${goal.topicId}`} style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        {lowerFirst(goal.topicName)}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>

          {view && series && series.points.length > 1 && (
            <section className="section">
              <div className="section-head">
                <h2>Over time</h2>
                <Seg
                  label="Time range"
                  value={span}
                  onChange={setSpan}
                  options={
                    bars
                      ? [
                          { value: '30', label: '30 days' },
                          { value: '90', label: '90 days' },
                        ]
                      : [
                          { value: '30', label: '30 days' },
                          { value: '90', label: '90 days' },
                          { value: '365', label: '1 year' },
                          { value: 'all', label: 'All' },
                        ]
                  }
                />
              </div>
              <div className="card">
                <MetricChart view={view} days={span === 'all' ? undefined : Number(span)} height={250} />
              </div>
            </section>
          )}
        </div>

        <div>
          {goal?.note && (
            <section className="section" style={{ marginTop: 20 }}>
              <SectionHead title="About your goal" />
              <div className="card prose">
                <p>{goal.note}</p>
                {def?.high && <p>{def.high}</p>}
              </div>
            </section>
          )}

          {series && rows.length > 0 && (
            <section className="section">
              <SectionHead title="Recent readings" hint={`${series.points.length} in all`} />
              <div className="card">
                <table className="table">
                  <tbody>
                    {rows.map((p) => {
                      const a = assess(p, view?.resolved)
                      return (
                        <tr key={`${p.date}-${p.value}-${p.entryId ?? ''}`}>
                          <td>
                            {fmtDate(p.date, 'dayMonth')}
                            <div className="tiny faint">{ORIGIN[p.origin]}</div>
                          </td>
                          <td className="num">
                            {formatPoint(series, p)}
                            <span className="faint" style={{ fontWeight: 500 }}>{unitSuffix(series.unit)}</span>
                          </td>
                          <td style={{ textAlign: 'right', width: 1, paddingLeft: 10 }}>
                            {a.level !== 'neutral' && <span className={`dot lv-${a.level}`} title={a.label} aria-label={a.label} role="img" />}
                          </td>
                          <td style={{ width: 1, paddingLeft: 6 }}>
                            {p.entryId && !p.entryId.startsWith('s-') && (
                              <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => actions.removeEntry(p.entryId!)} aria-label="Delete this reading">
                                <Trash2 size={15} />
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {allRows.length > 10 && (
                  <button type="button" className="more" style={{ marginTop: 12 }} onClick={() => setShowAll((v) => !v)}>
                    {showAll ? 'Show fewer' : `Show all ${allRows.length}`}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
      {tracker && <AddReading tracker={tracker} open={adding} onClose={() => setAdding(false)} />}
      <Footnote />
    </>
  )
}
