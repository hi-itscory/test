import { ChevronRight, Info, Pill, Plus } from 'lucide-react'
import { RangeBar } from '../components/charts/small'
import { MetricChart } from '../components/MetricChart'
import { Questions } from '../components/Questions'
import { metricRoute, rangeLabel } from '../components/describe'
import { MetricRow, RoutineRow } from '../components/shared'
import { Back, DeltaText, Footnote, LevelChip, SectionHead, TopicIcon } from '../components/ui'
import { formatPoint } from '../domain/metrics'
import { TRACKERS } from '../domain/trackers'
import { fmtDate, fmtSmartDate, parseDate } from '../lib/dates'
import { lowerFirst } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

export function TopicDetail({ id }: { id: string }) {
  const { model } = useApp()
  const topic = [...model.topics, ...model.pastTopics].find((t) => t.id === id)

  if (!topic) {
    return (
      <>
        <Back to="/health">My health</Back>
        <div className="page-head">
          <h1>Not found</h1>
          <p className="lede">This isn’t in your connected records.</p>
        </div>
      </>
    )
  }

  const primary = topic.metrics.find((m) => m.primary && m.current) ?? topic.metrics.find((m) => m.current)
  const others = topic.metrics.filter((m) => m !== primary && m.current)
  const home = primary?.series.points.some((p) => p.origin === 'home')
  const trackers = TRACKERS.filter((t) => topic.trackers.includes(t.id))
  const goalNote = topic.def?.metrics?.find((m) => m.metric === primary?.series.id)?.goalNote

  return (
    <>
      <Back to="/health">My health</Back>
      <div className="page-head" style={{ paddingTop: 8 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <TopicIcon name={topic.icon} />
          <div>
            <h1>{topic.name}</h1>
            {topic.focus && <div className="muted">{topic.focus}</div>}
          </div>
        </div>
        <div style={{ marginTop: 14 }}>
          <LevelChip level={topic.level}>{topic.statusLabel}</LevelChip>
        </div>
      </div>

      <div className="split">
        <div>
          <section className="section">
            <SectionHead title="How it’s going" />
            <div className="card stack">
              {!primary?.current && <p className="topic-summary" style={{ color: 'var(--ink)' }}>{topic.summary}</p>}
              {primary?.current && (
                <>
                  <div className="figure">
                    <div className="figure-value" style={{ fontSize: 44 }}>
                      {formatPoint(primary.series, primary.current)}
                      <span className="unit">{primary.series.unit}</span>
                    </div>
                    <div className="figure-meta">
                      <LevelChip level={primary.assessment.level}>
                        {primary.assessment.level === 'neutral' ? 'Tracking' : primary.assessment.label}
                      </LevelChip>
                      {primary.current.basis === 'latest' && primary.delta ? (
                        <DeltaText series={primary.series} delta={primary.delta} now={model.now} />
                      ) : (
                        <span className="delta">Average of {primary.current.count} home readings this week</span>
                      )}
                    </div>
                  </div>
                  {primary.resolved && primary.series.def?.kind !== 'bp' && (
                    <RangeBar value={primary.current.value} target={primary.resolved.target} decimals={primary.series.decimals} label={rangeLabel(primary)} />
                  )}
                  <MetricChart view={primary} days={home ? 60 : undefined} />
                  <Link to={metricRoute(primary.series)} className="more">
                    Every result for {lowerFirst(primary.series.friendly)}
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>
            {others.length > 0 && (
              <div className="card flush rows" style={{ marginTop: 12 }}>
                <div className="group-label">Related numbers</div>
                {others.map((m) => (
                  <MetricRow key={m.series.id} view={m} />
                ))}
              </div>
            )}
          </section>

          {topic.active && (
            <section className="section">
              <SectionHead title="Questions for my next visit" />
              <Questions topicId={topic.id} placeholder={`Something to ask about ${lowerFirst(topic.name)}`} />
            </section>
          )}
        </div>

        <div>
          {(topic.meds.length > 0 || trackers.length > 0) && (
            <section className="section">
              <SectionHead title="What I’m doing about it" />
              <div className="card flush rows">
                {topic.meds.map((m) => (
                  <Link to={`/meds/${m.id}`} className="row" key={m.id}>
                    <span className="tile-icon small" aria-hidden="true">
                      <Pill size={17} />
                    </span>
                    <div className="row-main">
                      <div className="row-title">
                        {m.title} <span className="faint" style={{ fontWeight: 500 }}>{m.strength}</span>
                      </div>
                      <div className="row-sub">
                        {m.purpose}
                        {m.purpose ? ' · ' : ''}
                        {m.scheduleText}
                      </div>
                    </div>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                ))}
                {trackers.length > 0 && (
                  <div className="row" style={{ alignItems: 'flex-start' }}>
                    <span className="tile-icon small lv-neutral" aria-hidden="true">
                      <Plus size={17} />
                    </span>
                    <div className="row-main">
                      <div className="row-title">Track at home</div>
                      <div className="row-sub">Readings between visits show what’s working.</div>
                      <div className="link-pills">
                        {trackers.map((t) => (
                          <Link key={t.id} to={`/track/${t.metric}`} className="btn small quiet">
                            {t.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {topic.routines.length > 0 && (
            <section className="section">
              <SectionHead title="What’s next" hint="Regular check-ups for this" />
              <div className="card flush rows">
                {topic.routines.map((r) => (
                  <RoutineRow key={r.id} routine={r} />
                ))}
              </div>
            </section>
          )}

          {topic.about && (
            <section className="section">
              <SectionHead title="In plain words" />
              <div className="card prose">
                <p>{topic.about}</p>
                {goalNote && (
                  <div className="callout">
                    <Info size={16} aria-hidden="true" />
                    <span>{goalNote}</span>
                  </div>
                )}
              </div>
            </section>
          )}

          <section className="section">
            <SectionHead title="In your chart" hint="What your clinic recorded" />
            <div className="card">
              <dl className="kv">
                <dt>Listed as</dt>
                <dd>{topic.chartNames.join('; ')}</dd>
                {topic.chartCodes.length > 0 && (
                  <>
                    <dt>Codes</dt>
                    <dd className="nums">{topic.chartCodes.join(' · ')}</dd>
                  </>
                )}
                {topic.since && (
                  <>
                    <dt>Since</dt>
                    <dd>{fmtDate(parseDate(topic.since), 'monthYear')}</dd>
                  </>
                )}
                {topic.ended && (
                  <>
                    <dt>Resolved</dt>
                    <dd>{fmtSmartDate(topic.ended, model.now)}</dd>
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
