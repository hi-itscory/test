import { Info } from 'lucide-react'
import { useState } from 'react'
import { RangeBar } from '../components/charts/small'
import { MetricChart } from '../components/MetricChart'
import { rangeLabel } from '../components/describe'
import { Back, DeltaText, Footnote, LevelChip, SectionHead, Seg } from '../components/ui'
import { assess, describeTarget, formatPoint, unitSuffix } from '../domain/metrics'
import { LAB_GROUPS } from '../knowledge/metrics'
import { daysBetween, fmtDate, fmtSmartDate } from '../lib/dates'
import { lowerFirst } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

type Span = '1y' | '3y' | 'all'
const SPAN_DAYS: Record<Span, number | undefined> = { '1y': 366, '3y': 1100, all: undefined }

export function LabDetail({ id }: { id: string }) {
  const { model, sources } = useApp()
  const [span, setSpan] = useState<Span>('all')
  const view = model.views.get(id)

  if (!view) {
    return (
      <>
        <Back to="/labs">Labs</Back>
        <div className="page-head">
          <h1>No results</h1>
          <p className="lede">There are no results for this test in your connected records.</p>
        </div>
      </>
    )
  }

  const { series, current, assessment, resolved, delta, targetText } = view
  const def = series.def
  const group = LAB_GROUPS.find((g) => g.id === series.group)
  const latest = series.points[series.points.length - 1]
  const labRange =
    latest && (latest.refLow !== undefined || latest.refHigh !== undefined)
      ? (latest.refText ?? describeTarget({ low: latest.refLow, high: latest.refHigh }, series))
      : undefined
  const goal = resolved?.goal
  const oldest = series.points[0]
  const longHistory = oldest ? daysBetween(oldest.date, model.now) > 400 : false
  const sourceName = (sourceId?: string) => sources.find((s) => s.id === sourceId)?.name
  const rows = [...series.points].reverse()

  return (
    <>
      <Back to="/labs">Labs</Back>
      <div className="page-head" style={{ paddingTop: 8 }}>
        {group && <div className="eyebrow">{group.label}</div>}
        <h1>{series.friendly}</h1>
        {series.friendly !== series.name && <div className="muted">On your lab report: {series.name}</div>}
      </div>

      <div className="split">
        <div>
          <section className="section" style={{ marginTop: 20 }}>
            <div className="card stack">
              {current ? (
                <>
                  <div className="figure">
                    <div className="figure-value">
                      {formatPoint(series, current)}
                      <span className="unit">{series.unit}</span>
                    </div>
                    <div className="figure-meta">
                      <LevelChip level={assessment.level}>{assessment.label}</LevelChip>
                      <span className="small muted">
                        {fmtDate(current.date, 'medium')}
                        {sourceName(latest?.sourceId) ? ` · ${sourceName(latest?.sourceId)}` : ''}
                      </span>
                    </div>
                  </div>
                  {resolved && (
                    <div>
                      <RangeBar value={current.value} target={resolved.target} decimals={series.decimals} label={rangeLabel(view)} />
                      <div className="small muted" style={{ marginTop: 4 }}>
                        {resolved.basis === 'goal' ? 'Your goal' : resolved.source === 'lab' ? 'Your lab’s usual range' : 'Typical range'}:{' '}
                        <strong style={{ color: 'var(--ink)' }}>{targetText}</strong>
                      </div>
                    </div>
                  )}
                  {delta && <DeltaText series={series} delta={delta} now={model.now} />}
                </>
              ) : (
                <p className="muted">This test reports words rather than a number.</p>
              )}
            </div>
          </section>

          {series.points.length > 1 && (
            <section className="section">
              <div className="section-head">
                <h2>Over time</h2>
                {longHistory && (
                  <Seg
                    label="Time range"
                    value={span}
                    onChange={setSpan}
                    options={[
                      { value: '1y', label: '1 year' },
                      { value: '3y', label: '3 years' },
                      { value: 'all', label: 'All' },
                    ]}
                  />
                )}
              </div>
              <div className="card">
                <MetricChart view={view} days={SPAN_DAYS[span]} height={250} />
              </div>
            </section>
          )}

          <section className="section">
            <SectionHead title="Every result" hint={`${series.points.length + series.textResults.length} on record`} />
            <div className="card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="num">Result</th>
                    <th style={{ textAlign: 'right' }}>Compared with {resolved?.basis === 'goal' ? 'goal' : 'range'}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const a = assess(p, resolved)
                    return (
                      <tr key={`${p.date}-${p.value}`}>
                        <td>{fmtDate(p.date, 'medium')}</td>
                        <td className="num">
                          {formatPoint(series, p)}
                          <span className="faint" style={{ fontWeight: 500 }}>{unitSuffix(series.unit)}</span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <LevelChip level={a.level}>{a.label}</LevelChip>
                        </td>
                      </tr>
                    )
                  })}
                  {[...series.textResults].reverse().map((t) => (
                    <tr key={`${t.date}-${t.text}`}>
                      <td>{fmtDate(t.date, 'medium')}</td>
                      <td colSpan={2} style={{ textAlign: 'right', fontWeight: 600 }}>{t.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div>
          <section className="section" style={{ marginTop: 20 }}>
            <SectionHead title="What this measures" />
            <div className="card prose">
              <p>{def?.about ?? 'Clearwell doesn’t have a plain-language description for this test yet. The values and ranges shown come straight from your lab.'}</p>
              {assessment.direction === 'high' && def?.high && <p>{def.high}</p>}
              {assessment.direction === 'low' && def?.low && <p>{def.low}</p>}
              {!assessment.direction && def?.better === 'higher' && def.low && <p>{def.low}</p>}
            </div>
          </section>

          {goal && (
            <section className="section">
              <SectionHead title="Why your goal is different" />
              <div className="card prose">
                <p>
                  Because you’re managing <Link to={`/health/${goal.topicId}`} style={{ color: 'var(--accent)', fontWeight: 600 }}>{lowerFirst(goal.topicName)}</Link>,
                  Clearwell compares this number with your goal of <strong>{targetText}</strong>
                  {labRange ? (
                    <>
                      {' '}
                      rather than the lab’s standard range of <strong>{labRange}</strong>
                    </>
                  ) : null}
                  .
                </p>
                {labRange && latest?.flag && latest.flag !== 'N' && assessment.level === 'good' && (
                  <p>Your lab report may still flag this result, because the lab’s range is the same for everyone. Against your goal, it’s where it should be.</p>
                )}
                {goal.note && (
                  <div className="callout">
                    <Info size={16} aria-hidden="true" />
                    <span>{goal.note}</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {current && (
            <section className="section">
              <SectionHead title="Last checked" />
              <div className="card">
                <dl className="kv">
                  <dt>Date</dt>
                  <dd>{fmtSmartDate(current.date, model.now)}</dd>
                  {labRange && (
                    <>
                      <dt>Lab’s range</dt>
                      <dd className="nums">{labRange}</dd>
                    </>
                  )}
                  {latest?.flag && latest.flag !== 'N' && (
                    <>
                      <dt>Lab’s flag</dt>
                      <dd>{latest.flag === 'H' ? 'High' : latest.flag === 'L' ? 'Low' : latest.flag}</dd>
                    </>
                  )}
                  {sourceName(latest?.sourceId) && (
                    <>
                      <dt>From</dt>
                      <dd>{sourceName(latest?.sourceId)}</dd>
                    </>
                  )}
                </dl>
              </div>
            </section>
          )}
        </div>
      </div>
      <Footnote />
    </>
  )
}
