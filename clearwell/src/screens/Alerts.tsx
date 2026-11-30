import { ChevronRight } from 'lucide-react'
import { AlertIcon } from '../components/shared'
import { Footnote, SectionHead } from '../components/ui'
import type { Alert, AlertTone } from '../domain/alerts'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

const GROUPS: { tone: AlertTone; title: string; hint: string }[] = [
  { tone: 'do', title: 'To do', hint: 'Worth acting on' },
  { tone: 'know', title: 'Good to know', hint: 'No action needed yet' },
  { tone: 'good', title: 'Going well', hint: 'Worth noticing too' },
]

function AlertCard({ alert }: { alert: Alert }) {
  const { actions } = useApp()
  return (
    <div className="card alert">
      <AlertIcon alert={alert} />
      <div>
        <h3>{alert.title}</h3>
        <p>{alert.body}</p>
        <div className="alert-actions">
          <Link to={alert.to} className="btn small quiet">
            {alert.action}
            <ChevronRight size={15} aria-hidden="true" />
          </Link>
          <button type="button" className="btn small outline" onClick={() => actions.dismissAlert(alert.id)}>
            {alert.tone === 'do' ? 'Done' : 'Got it'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Alerts() {
  const { model, actions } = useApp()
  const { alerts, dismissedAlerts } = model
  return (
    <>
      <div className="page-head">
        <h1>For you</h1>
        <p className="lede">
          Worked out from your record every time you open the app: what needs doing, what’s worth knowing, and what’s going
          well.
        </p>
      </div>

      {alerts.length === 0 && (
        <section className="section">
          <div className="card empty">
            <p>You’re all caught up.</p>
          </div>
        </section>
      )}

      {GROUPS.map((group) => {
        const list = alerts.filter((a) => a.tone === group.tone)
        if (list.length === 0) return null
        return (
          <section className="section" key={group.tone}>
            <SectionHead title={group.title} hint={group.hint} />
            <div className="cols-2" style={{ alignItems: 'start' }}>
              {list.map((a) => (
                <AlertCard key={a.id} alert={a} />
              ))}
            </div>
          </section>
        )
      })}

      {dismissedAlerts.length > 0 && (
        <section className="section">
          <SectionHead title="Cleared" hint={`${dismissedAlerts.length}`} />
          <div className="card flush rows">
            {dismissedAlerts.map((a) => (
              <div className="row" key={a.id}>
                <div className="row-main">
                  <div className="row-title" style={{ fontWeight: 600 }}>{a.title}</div>
                </div>
                <button type="button" className="btn small outline" onClick={() => actions.restoreAlert(a.id)}>
                  Bring back
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="footnote">
        In the phone apps these become notifications you choose: refill and dose reminders, new results, and visits coming up.
      </p>
      <Footnote />
    </>
  )
}
