import { Info } from 'lucide-react'
import { WeekDots } from '../components/charts/small'
import { metricRoute } from '../components/describe'
import { MetricChart } from '../components/MetricChart'
import { Back, Footnote, LevelChip, SectionHead } from '../components/ui'
import { adherence } from '../domain/meds'
import { fmtDate, fmtSmartDate, parseDate } from '../lib/dates'
import { lowerFirst } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'
import { SupplyMeter } from './Meds'

export function MedDetail({ id }: { id: string }) {
  const { model } = useApp()
  const med = [...model.meds, ...model.pastMeds].find((m) => m.id === id)

  if (!med) {
    return (
      <>
        <Back to="/meds">Medicines</Back>
        <div className="page-head">
          <h1>Not found</h1>
          <p className="lede">This medicine isn’t in your connected records.</p>
        </div>
      </>
    )
  }

  const topics = model.topics.filter((t) => med.topicIds.includes(t.id))
  const effect = (med.def?.affects ?? []).map((metricId) => model.views.get(metricId)).find((v) => v && v.series.points.length > 1)
  const twoWeeks = adherence([med], model.doseLog, model.now, 14)
  const taken = twoWeeks.reduce((n, d) => n + d.taken, 0)
  const scheduled = twoWeeks.reduce((n, d) => n + d.scheduled, 0)
  const effectHome = effect?.series.points.some((p) => p.origin === 'home')

  return (
    <>
      <Back to="/meds">Medicines</Back>
      <div className="page-head" style={{ paddingTop: 8 }}>
        <h1>
          {med.title} <span className="faint" style={{ fontWeight: 500 }}>{med.strength}</span>
        </h1>
        <div className="muted">
          {med.purpose || 'From your record'}
          {med.brand ? ` · the brand name for ${med.name.toLowerCase()}` : ''}
        </div>
        {!med.active && (
          <div style={{ marginTop: 12 }}>
            <LevelChip level="neutral">No longer taking</LevelChip>
          </div>
        )}
      </div>

      <div className="split">
        <div>
          <section className="section">
            <SectionHead title="How I take it" />
            <div className="card stack">
              <div>
                <div className="card-title">{med.scheduleText}</div>
                {med.med.dosageText && <p className="muted" style={{ marginTop: 4 }}>{med.med.dosageText}</p>}
              </div>
              {med.def?.tip && (
                <div className="callout">
                  <Info size={16} aria-hidden="true" />
                  <span>{med.def.tip}</span>
                </div>
              )}
              {med.active && scheduled > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <WeekDots days={twoWeeks} />
                  <span className="small muted">
                    {taken} of {scheduled} doses taken in the last 2 weeks
                  </span>
                </div>
              )}
            </div>
          </section>

          {effect && (
            <section className="section">
              <SectionHead title="Is it working?" hint={effect.series.friendly} />
              <div className="card stack-s">
                <p className="muted small">
                  {med.title} is meant to move your {lowerFirst(effect.series.friendly)}. The marker shows when a medicine was started or changed.
                </p>
                <MetricChart view={effect} days={effectHome ? 60 : undefined} />
                <Link to={metricRoute(effect.series)} className="more">
                  See every result
                </Link>
              </div>
            </section>
          )}
        </div>

        <div>
          {med.active && (
            <section className="section">
              <SectionHead title="Supply" />
              <div className="card stack">
                {med.supply ? (
                  <>
                    <SupplyMeter med={med} />
                    <dl className="kv">
                      <dt>Last filled</dt>
                      <dd>{fmtSmartDate(med.supply.lastFilled, model.now)}</dd>
                      <dt>Expected to run out</dt>
                      <dd>{fmtDate(med.supply.runsOut, 'dayMonth')}</dd>
                    </dl>
                    <p className="tiny faint">Estimated from your last fill, assuming you take every dose.</p>
                  </>
                ) : (
                  <p className="muted small">
                    {med.med.selfReported
                      ? 'You buy this without a prescription, so there’s no fill history to estimate from.'
                      : 'Your record doesn’t include pharmacy fills for this medicine.'}
                  </p>
                )}
              </div>
            </section>
          )}

          {topics.length > 0 && (
            <section className="section">
              <SectionHead title="What it’s for" />
              <div className="card flush rows">
                {topics.map((t) => (
                  <Link to={`/health/${t.id}`} className="row" key={t.id}>
                    <span className={`dot lv-${t.level}`} aria-hidden="true" />
                    <div className="row-main">
                      <div className="row-title">{t.name}</div>
                      <div className="row-sub">{t.statusLabel}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="section">
            <SectionHead title="In your chart" hint="What your clinic recorded" />
            <div className="card">
              <dl className="kv">
                <dt>Listed as</dt>
                <dd>{med.med.text}</dd>
                {med.since && (
                  <>
                    <dt>Started</dt>
                    <dd>{fmtDate(parseDate(med.since), 'monthYear')}</dd>
                  </>
                )}
                {med.ended && (
                  <>
                    <dt>Stopped</dt>
                    <dd>{fmtDate(parseDate(med.ended), 'monthYear')}</dd>
                  </>
                )}
                {med.med.prescriber && (
                  <>
                    <dt>Prescribed by</dt>
                    <dd>{med.med.prescriber}</dd>
                  </>
                )}
                {med.med.selfReported && (
                  <>
                    <dt>Source</dt>
                    <dd>Reported by you</dd>
                  </>
                )}
              </dl>
            </div>
          </section>
        </div>
      </div>
      <Footnote />
    </>
  )
}
