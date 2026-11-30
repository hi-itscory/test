import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { AddReading } from '../components/AddReading'
import { MetricChart } from '../components/MetricChart'
import { Footnote, LevelChip } from '../components/ui'
import { formatPoint } from '../domain/metrics'
import type { TrackerView } from '../domain/model'
import { relativeDay } from '../lib/dates'
import { Link } from '../lib/router'
import { useApp } from '../state/store'

function TrackerCard({ tracker }: { tracker: TrackerView }) {
  const { model } = useApp()
  const [adding, setAdding] = useState(false)
  const { def, view } = tracker
  const current = view?.current
  return (
    <div className="card stack">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <Link to={`/track/${def.metric}`} style={{ minWidth: 0 }}>
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {def.name}
            <ChevronRight size={17} className="faint" aria-hidden="true" />
          </div>
          {view && current ? (
            <>
              <div className="stat-value" style={{ marginTop: 8 }}>
                {formatPoint(view.series, current)}
                <span className="unit">{view.series.unit}</span>
              </div>
              <div className="row-sub" style={{ marginTop: 4 }}>
                {current.basis === 'average' ? `Average of the last 7 days` : `Latest · ${relativeDay(current.date, model.now)}`}
              </div>
            </>
          ) : (
            <div className="row-sub" style={{ marginTop: 6 }}>Nothing logged yet</div>
          )}
        </Link>
        <div style={{ display: 'grid', gap: 8, justifyItems: 'end' }}>
          <button type="button" className="btn small quiet" onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden="true" />
            Add
          </button>
          {view && current && view.assessment.level !== 'neutral' && (
            <LevelChip level={view.assessment.level}>{view.assessment.label}</LevelChip>
          )}
        </div>
      </div>
      {view && view.series.points.length > 1 && <MetricChart view={view} days={30} height={180} />}
      <AddReading tracker={def} open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

export function Track() {
  const { model } = useApp()
  return (
    <>
      <div className="page-head">
        <h1>Track</h1>
        <p className="lede">
          Readings you take at home fill the gaps between visits — and show you, sooner than a lab test can, whether what
          you’re doing is working.
        </p>
      </div>
      <section className="section" style={{ marginTop: 20 }}>
        <div className="cols-2" style={{ alignItems: 'start' }}>
          {model.trackers.map((t) => (
            <TrackerCard key={t.def.id} tracker={t} />
          ))}
        </div>
      </section>
      <p className="footnote">
        In the phone apps, readings from Apple Health, Health Connect and connected devices will fill these in automatically.
      </p>
      <Footnote />
    </>
  )
}
