import { Link2 } from 'lucide-react'
import { APP_NAME } from '../brand'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

/** Shown when no record is connected yet. */
export function NoRecords() {
  const { actions } = useApp()
  return (
    <div className="page-head">
      <h1>Welcome to {APP_NAME}</h1>
      <p className="lede">Your health record, organised around you. Connect a record to get started, or look around with a sample.</p>
      <div className="card" style={{ marginTop: 20 }}>
        <div className="empty">
          <Link2 size={28} aria-hidden="true" />
          <p>No records connected yet.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            <Link to="/connect" className="btn">
              Connect my records
            </Link>
            <button type="button" className="btn outline" onClick={actions.restoreSample}>
              Explore the sample
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
