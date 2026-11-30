import { CalendarDays, ChevronRight } from 'lucide-react'
import { routineStateText } from '../components/describe'
import { AlertRow, DoseList, DoseRing, StatTile } from '../components/shared'
import { Footnote, SectionHead } from '../components/ui'
import type { Topic } from '../domain/topics'
import { LEVEL_ORDER, type Level } from '../domain/types'
import { fmtDate, greeting, relativeDay } from '../lib/dates'
import { Link } from '../lib/router'
import { useApp } from '../state/store'
import { NoRecords } from './NoRecords'

function snapshotLine(topics: Topic[]): string {
  const count = (levels: Level[]) => topics.filter((t) => levels.includes(t.level)).length
  const good = count(['good'])
  const watch = count(['watch'])
  const attention = count(['attention', 'urgent'])
  const total = good + watch + attention
  if (total === 0) return 'Your records are connected. Here’s what’s in them.'
  if (watch === 0 && attention === 0) return 'Everything you’re managing is on track.'
  const lead = good > 0 ? `${good} of ${total} things you’re managing ${good === 1 ? 'is' : 'are'} on track.` : ''
  const rest = [
    attention > 0 ? `${attention} ${attention === 1 ? 'needs' : 'need'} attention` : '',
    watch > 0 ? `${watch} ${watch === 1 ? 'is' : 'are'} worth keeping an eye on` : '',
  ]
    .filter(Boolean)
    .join(' and ')
  return `${lead} ${rest.charAt(0).toUpperCase()}${rest.slice(1)}.`.trim()
}

export function Home() {
  const { model, hasSample } = useApp()
  const { now, patient, topics, alerts, today, upcoming } = model

  if (!patient && topics.length === 0 && model.labs.length === 0) return <NoRecords />

  const ranked = topics.filter((t) => t.level !== 'neutral').sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
  const todo = alerts.filter((a) => a.tone === 'do')
  const good = alerts.filter((a) => a.tone === 'good')
  const numbers = topics
    .map((t) => t.metrics.find((m) => m.primary && m.current))
    .filter((m): m is NonNullable<typeof m> => m !== undefined)
    .slice(0, 6)
  const next = upcoming[0]
  const comingDue = [...topics.flatMap((t) => t.routines), ...model.prevention]
    .filter((r) => r.state === 'due-soon' || r.state === 'overdue')
    .slice(0, 3)

  return (
    <>
      <div className="hero">
        <div className="eyebrow">{fmtDate(now, 'long')}</div>
        <h1>
          {greeting(now)}
          {patient ? `, ${patient.givenName}` : ''}
        </h1>
      </div>

      {hasSample && (
        <div className="banner" role="note">
          You’re viewing a sample record.
          <Link to="/connect">Connect your own</Link>
        </div>
      )}

      <div className="home">
        <div className="home-col">
          <section className="snapshot" style={{ order: 1 }} aria-label="How things stand">
            <p className="snapshot-line">{snapshotLine(topics)}</p>
            {ranked.length > 0 && (
              <div className="segbar" aria-hidden="true">
                {ranked.map((t) => (
                  <span key={t.id} className={`lv-${t.level}`} />
                ))}
              </div>
            )}
            <div className="topic-links">
              {topics.map((t) => (
                <Link key={t.id} to={`/health/${t.id}`} className="topic-link">
                  <span className={`dot lv-${t.level}`} aria-hidden="true" />
                  <span className="name">{t.name}</span>
                  <span className="state">{t.statusLabel}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>

          {todo.length > 0 && (
            <section className="section" style={{ order: 2 }}>
              <SectionHead title="Needs your attention" more={{ to: '/alerts', label: `All ${alerts.length}` }} />
              <div className="stack-s">
                {todo.slice(0, 3).map((a) => (
                  <AlertRow key={a.id} alert={a} />
                ))}
              </div>
            </section>
          )}

          {numbers.length > 0 && (
            <section className="section" style={{ order: 4 }}>
              <SectionHead title="My numbers" more={{ to: '/labs', label: 'All labs' }} />
              <div className="tiles">
                {numbers.map((m) => (
                  <StatTile key={m.series.id} view={m} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="home-col">
          {model.meds.length > 0 && (
            <section className="section" style={{ order: 3 }}>
              <SectionHead title="Today’s medicines" more={{ to: '/meds', label: 'All medicines' }} />
              <div className="card flush">
                <div className="row" style={{ paddingBottom: 6 }}>
                  <DoseRing doses={today} />
                  <div className="row-main">
                    <div className="row-title">
                      {today.length === 0
                        ? 'Nothing scheduled today'
                        : today.every((d) => d.taken)
                          ? 'All done for today'
                          : `${today.filter((d) => !d.taken).length} still to take`}
                    </div>
                    <div className="row-sub">Tick each one off as you take it.</div>
                  </div>
                </div>
                <DoseList doses={today} />
              </div>
            </section>
          )}

          {(next || comingDue.length > 0) && (
            <section className="section" style={{ order: 5 }}>
              <SectionHead title="Coming up" />
              <div className="card flush rows">
                {next && (
                  <Link to="/visit" className="row">
                    <span className="tile-icon small" aria-hidden="true">
                      <CalendarDays size={18} />
                    </span>
                    <div className="row-main">
                      <div className="row-title">{next.title}</div>
                      <div className="row-sub">
                        {fmtDate(next.start, 'dayMonth')} at {fmtDate(next.start, 'time')} · {relativeDay(next.start, now)}
                        {next.practitioner ? ` · ${next.practitioner}` : ''}
                      </div>
                    </div>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                )}
                {comingDue.map((r) => (
                  <Link key={r.id} to={r.topicId ? `/health/${r.topicId}` : '/health/prevention'} className="row">
                    <span className={`dot lv-${r.state === 'overdue' ? 'attention' : 'watch'}`} style={{ margin: '0 12px' }} aria-hidden="true" />
                    <div className="row-main">
                      <div className="row-title">{r.def.label}</div>
                      <div className="row-sub">{routineStateText(r, now)}</div>
                    </div>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {good.length > 0 && (
            <section className="section" style={{ order: 6 }}>
              <SectionHead title="Going well" />
              <div className="stack-s">
                {good.slice(0, 2).map((a) => (
                  <AlertRow key={a.id} alert={a} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
      <Footnote />
    </>
  )
}
