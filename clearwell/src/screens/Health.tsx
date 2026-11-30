import { CalendarCheck, ChevronRight, History, Pill, ShieldCheck } from 'lucide-react'
import { RangeBar, Ring } from '../components/charts/small'
import { rangeLabel } from '../components/describe'
import { Footnote, LevelChip, SectionHead, TopicIcon } from '../components/ui'
import { formatPoint } from '../domain/metrics'
import type { Topic } from '../domain/topics'
import type { Level } from '../domain/types'
import { fmtSmartDate, parseDate } from '../lib/dates'
import { joinList } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'
import { NoRecords } from './NoRecords'

function TopicCard({ topic }: { topic: Topic }) {
  const primary = topic.metrics.find((m) => m.primary && m.current)
  const dueRoutine = topic.routines.find((r) => r.state === 'overdue') ?? topic.routines.find((r) => r.state === 'due-soon')
  return (
    <Link to={`/health/${topic.id}`} className="card topic-card">
      <div className="topic-top">
        <TopicIcon name={topic.icon} />
        <div style={{ minWidth: 0 }}>
          <h3>{topic.name}</h3>
          {topic.focus && <div className="muted small">{topic.focus}</div>}
        </div>
        <LevelChip level={topic.level}>{topic.statusLabel}</LevelChip>
      </div>

      {primary?.current && primary.resolved ? (
        <div className="mini-metric">
          <div>
            <div className="small muted">
              {primary.series.friendly}
              {primary.series.friendly !== primary.series.name && <span className="term"> · {primary.series.name}</span>}
            </div>
            <div className="v">
              {formatPoint(primary.series, primary.current)}
              <span className="unit">{primary.series.unit}</span>
            </div>
          </div>
          <div className="small muted" style={{ textAlign: 'right' }}>
            {primary.resolved.basis === 'goal' ? 'Goal' : 'Usual range'}
            <div style={{ color: 'var(--ink)', fontWeight: 650 }}>{primary.targetText}</div>
          </div>
          {primary.series.def?.kind === 'bp' ? (
            <div className="small muted" style={{ gridColumn: '1 / -1' }}>
              {primary.current.basis === 'average' ? 'Average of your home readings this week' : 'Latest reading'}
            </div>
          ) : (
            <RangeBar value={primary.current.value} target={primary.resolved.target} bare label={rangeLabel(primary)} />
          )}
        </div>
      ) : (
        <p className="topic-summary">{topic.summary}</p>
      )}

      {(topic.meds.length > 0 || dueRoutine) && (
        <div className="topic-meta">
          {topic.meds.length > 0 && (
            <span>
              <Pill size={15} aria-hidden="true" />
              {joinList(topic.meds.map((m) => m.title))}
            </span>
          )}
          {dueRoutine && (
            <span>
              <CalendarCheck size={15} aria-hidden="true" />
              {dueRoutine.def.label} {dueRoutine.state === 'overdue' ? 'overdue' : 'due soon'}
            </span>
          )}
        </div>
      )}

      <div className="term">In your chart as “{topic.chartNames[0]}”</div>
    </Link>
  )
}

const SECTIONS: { title: string; hint: string; levels: Level[] }[] = [
  { title: 'Needs attention', hint: 'Worth acting on or asking about', levels: ['urgent', 'attention'] },
  { title: 'Keep an eye on', hint: 'A little off, or something is due', levels: ['watch'] },
  { title: 'On track', hint: 'Where you want it to be', levels: ['good'] },
  { title: 'Also in my chart', hint: 'No numbers to follow right now', levels: ['neutral'] },
]

export function Health() {
  const { model, user, actions } = useApp()
  const { topics, pastTopics, prevention, allergies, now } = model

  if (topics.length === 0 && pastTopics.length === 0 && prevention.length === 0) return <NoRecords />

  const upToDate = prevention.filter((r) => r.state === 'done').length
  const preventionDue = prevention.filter((r) => r.state === 'overdue' || r.state === 'due-soon')

  return (
    <>
      <div className="page-head">
        <h1>My health</h1>
        <p className="lede">
          What you’re managing, how each thing is going, and what’s next. It’s the same information as your clinic’s
          problem list, arranged for you instead of for billing.
        </p>
        <label className="switch" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={user.showChartTerms} onChange={(e) => actions.setShowChartTerms(e.target.checked)} />
          <span className="track" aria-hidden="true" />
          Show the wording from my chart
        </label>
      </div>

      {SECTIONS.map((section) => {
        const list = topics.filter((t) => section.levels.includes(t.level))
        if (list.length === 0) return null
        return (
          <section className="section" key={section.title}>
            <SectionHead title={section.title} hint={section.hint} />
            <div className="cols-2">
              {list.map((t) => (
                <TopicCard key={t.id} topic={t} />
              ))}
            </div>
          </section>
        )
      })}

      {prevention.length > 0 && (
        <section className="section">
          <SectionHead title="Staying healthy" hint="Screenings and vaccines" />
          <Link to="/health/prevention" className="card" style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <Ring value={upToDate / prevention.length} size={56} stroke={6} label={`${upToDate} of ${prevention.length} up to date`}>
              {upToDate}/{prevention.length}
            </Ring>
            <div className="row-main">
              <div className="row-title">
                {upToDate} of {prevention.length} up to date
              </div>
              <div className="row-sub">
                {preventionDue.length > 0
                  ? `${joinList(preventionDue.map((r) => r.def.label))} ${preventionDue.length === 1 ? 'needs' : 'need'} a look.`
                  : 'Nothing due right now.'}
              </div>
            </div>
            <ShieldCheck size={20} className="faint" aria-hidden="true" />
            <ChevronRight size={18} className="faint" aria-hidden="true" />
          </Link>
        </section>
      )}

      {allergies.length > 0 && (
        <section className="section">
          <SectionHead title="Allergies and reactions" />
          <div className="card flush rows">
            {allergies.map((a) => (
              <div className="row" key={a.id}>
                <div className="row-main">
                  <div className="row-title">{a.text}</div>
                  {a.reaction && <div className="row-sub">Reaction: {a.reaction.toLowerCase()}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {pastTopics.length > 0 && (
        <section className="section">
          <SectionHead title="In the past" hint="Resolved — kept for your history" />
          <div className="card flush rows">
            {pastTopics.map((t) => (
              <Link to={`/health/${t.id}`} className="row" key={t.id}>
                <span className="tile-icon small lv-neutral" aria-hidden="true">
                  <History size={17} />
                </span>
                <div className="row-main">
                  <div className="row-title">{t.name}</div>
                  <div className="row-sub">
                    {t.since ? parseDate(t.since).getFullYear() : ''}
                    {t.ended ? ` · resolved ${fmtSmartDate(t.ended, now)}` : ''}
                    <span className="term"> · {t.chartNames[0]}</span>
                  </div>
                </div>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}
      <Footnote />
    </>
  )
}
