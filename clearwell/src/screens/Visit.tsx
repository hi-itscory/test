import { CalendarDays, Check, MapPin, Plus } from 'lucide-react'
import { Questions } from '../components/Questions'
import { StatTile } from '../components/shared'
import { Back, Footnote, SectionHead } from '../components/ui'
import { fmtDate, relativeDay } from '../lib/dates'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

/** Getting ready for the next appointment: what to raise, what's changed, what to bring. */
export function Visit() {
  const { model, user, actions } = useApp()
  const { upcoming, alerts, topics, now } = model
  const next = upcoming[0]
  const suggestions = alerts.filter((a) => a.tone === 'do' && (a.kind === 'result' || a.kind === 'routine'))
  const asked = new Set(user.questions.map((q) => q.text))
  const numbers = topics
    .map((t) => t.metrics.find((m) => m.primary && m.current))
    .filter((m): m is NonNullable<typeof m> => m !== undefined)
    .slice(0, 6)

  return (
    <>
      <Back to="/">Home</Back>
      <div className="page-head" style={{ paddingTop: 8 }}>
        <h1>Get ready for your visit</h1>
        <p className="lede">Visits are short. Walk in knowing what you want to ask and what’s changed since last time.</p>
      </div>

      <div className="split">
        <div>
          <section className="section" style={{ marginTop: 20 }}>
            {next ? (
              <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <span className="tile-icon" aria-hidden="true">
                  <CalendarDays size={21} />
                </span>
                <div className="row-main">
                  <div className="card-title" style={{ fontSize: 18 }}>{next.title}</div>
                  <div className="muted">
                    {fmtDate(next.start, 'long')} at {fmtDate(next.start, 'time')} · {relativeDay(next.start, now)}
                  </div>
                  {(next.practitioner || next.location) && (
                    <div className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 6 }}>
                      <MapPin size={14} aria-hidden="true" />
                      {[next.practitioner, next.location].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {next.instructions && <p className="small" style={{ marginTop: 10 }}>{next.instructions}</p>}
                </div>
              </div>
            ) : (
              <div className="card">
                <div className="card-title">No visit on the calendar</div>
                <p className="muted small" style={{ marginTop: 4 }}>Your questions are saved here for whenever your next one is.</p>
              </div>
            )}
          </section>

          <section className="section">
            <SectionHead title="My questions" hint={user.questions.length ? `${user.questions.length} saved` : undefined} />
            <Questions />
          </section>

          {suggestions.length > 0 && (
            <section className="section">
              <SectionHead title="Worth bringing up" hint="From your record" />
              <div className="card flush rows">
                {suggestions.map((a) => {
                  const question = `Ask about: ${a.title.charAt(0).toLowerCase()}${a.title.slice(1)}`
                  const added = asked.has(question)
                  return (
                    <div className="row" key={a.id}>
                      <div className="row-main">
                        <div className="row-title">{a.title}</div>
                        <Link to={a.to} className="more" style={{ marginTop: 2 }}>
                          {a.action}
                        </Link>
                      </div>
                      <button type="button" className="btn small quiet" disabled={added} onClick={() => actions.addQuestion(question)}>
                        {added ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
                        {added ? 'Added' : 'Add'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </div>

        <div>
          {numbers.length > 0 && (
            <section className="section" style={{ marginTop: 20 }}>
              <SectionHead title="Where my numbers stand" />
              <div className="tiles" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                {numbers.map((m) => (
                  <StatTile key={m.series.id} view={m} />
                ))}
              </div>
            </section>
          )}
          <section className="section">
            <SectionHead title="To bring" />
            <div className="card flush rows">
              <Link to="/meds" className="row">
                <div className="row-main">
                  <div className="row-title">My medicine list</div>
                  <div className="row-sub">{model.meds.length} current medicines, including ones bought without a prescription</div>
                </div>
              </Link>
              <Link to="/track" className="row">
                <div className="row-main">
                  <div className="row-title">My home readings</div>
                  <div className="row-sub">Blood pressure, blood sugar and weight between visits</div>
                </div>
              </Link>
            </div>
          </section>
        </div>
      </div>
      <Footnote />
    </>
  )
}
