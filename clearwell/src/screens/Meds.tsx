import { ChevronRight, Pill } from 'lucide-react'
import { WeekDots } from '../components/charts/small'
import { DoseList, DoseRing } from '../components/shared'
import { Footnote, LevelChip, SectionHead } from '../components/ui'
import type { MedView } from '../domain/meds'
import { fmtDate, fmtSmartDate } from '../lib/dates'
import { lowerFirst, plural } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../state/store'
import { NoRecords } from './NoRecords'

export function SupplyMeter({ med }: { med: MedView }) {
  const supply = med.supply
  if (!supply) return null
  const left = Math.max(supply.daysLeft, 0)
  const level = left <= 7 ? 'attention' : left <= 14 ? 'watch' : ''
  return (
    <div>
      <div
        className={`meter${level ? ` lv-${level}` : ''}`}
        role="img"
        aria-label={`About ${left} of ${supply.daysSupply} days of supply left`}
      >
        <span style={{ width: `${Math.min(100, (left / supply.daysSupply) * 100)}%` }} />
      </div>
      <div className="row-sub" style={{ marginTop: 5, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span>{left > 0 ? `About ${plural(left, 'day')} left` : 'May have run out'}</span>
        <span>
          {supply.refillsLeft !== undefined ? `${plural(supply.refillsLeft, 'refill')} left` : `Runs out ${fmtDate(supply.runsOut, 'short')}`}
        </span>
      </div>
    </div>
  )
}

function MedCard({ med }: { med: MedView }) {
  const { model } = useApp()
  const topics = model.topics.filter((t) => med.topicIds.includes(t.id))
  return (
    <Link to={`/meds/${med.id}`} className="card stack-s">
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="tile-icon" aria-hidden="true">
          <Pill size={21} />
        </span>
        <div className="row-main">
          <div className="row-title" style={{ fontSize: 17 }}>
            {med.title} <span className="faint" style={{ fontWeight: 500 }}>{med.strength}</span>
          </div>
          <div className="row-sub">
            {med.purpose || 'From your record'}
            {topics.length > 0 && ` · for ${lowerFirst(topics[0].name)}`}
          </div>
        </div>
        <ChevronRight size={18} className="faint" aria-hidden="true" />
      </div>
      <div className="small" style={{ fontWeight: 600 }}>{med.scheduleText}</div>
      {med.supply ? (
        <SupplyMeter med={med} />
      ) : (
        <div className="row-sub">{med.med.selfReported ? 'Bought without a prescription' : 'No refill information in your record'}</div>
      )}
      {med.brand && <div className="term">Generic name: {med.name.toLowerCase()}</div>}
    </Link>
  )
}

export function Meds() {
  const { model } = useApp()
  const { meds, pastMeds, today, week, now } = model

  if (meds.length === 0 && pastMeds.length === 0) return <NoRecords />

  const scheduled = meds.filter((m) => m.schedule.kind === 'daily' || m.schedule.kind === 'weekly')
  const other = meds.filter((m) => !scheduled.includes(m))
  const refillSoon = meds.filter((m) => m.supply && m.supply.daysLeft <= 7)
  const fullDays = week.slice(0, -1).filter((d) => d.scheduled > 0 && d.taken >= d.scheduled).length
  const pastDays = week.slice(0, -1).filter((d) => d.scheduled > 0).length

  return (
    <>
      <div className="page-head">
        <h1>Medicines</h1>
        <p className="lede">What you take, what each one is for, and when it runs out.</p>
      </div>

      <div className="split">
        <div>
          <section className="section">
            <SectionHead title="Today" hint={fmtDate(now, 'dayMonth')} />
            <div className="card flush">
              <div className="row" style={{ paddingBottom: 6 }}>
                <DoseRing doses={today} size={52} />
                <div className="row-main">
                  <div className="row-title">
                    {today.length === 0
                      ? 'Nothing scheduled today'
                      : today.every((d) => d.taken)
                        ? 'All done for today'
                        : `${today.filter((d) => !d.taken).length} of ${today.length} still to take`}
                  </div>
                  <div className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <WeekDots days={week} />
                    {pastDays > 0 && (
                      <span>
                        Every dose on {fullDays} of the last {pastDays} days
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <DoseList doses={today} />
            </div>
          </section>

          <section className="section">
            <SectionHead title="What I take" hint={`${meds.length} medicine${meds.length === 1 ? '' : 's'}`} />
            <div className="cols-2">
              {scheduled.map((m) => (
                <MedCard key={m.id} med={m} />
              ))}
              {other.map((m) => (
                <MedCard key={m.id} med={m} />
              ))}
            </div>
          </section>
        </div>

        <div>
          {refillSoon.length > 0 && (
            <section className="section">
              <SectionHead title="Refill soon" />
              <div className="card flush rows">
                {refillSoon.map((m) => (
                  <Link to={`/meds/${m.id}`} className="row" key={m.id}>
                    <div className="row-main">
                      <div className="row-title">
                        {m.title} <span className="faint" style={{ fontWeight: 500 }}>{m.strength}</span>
                      </div>
                      <div className="row-sub">Runs out {fmtDate(m.supply!.runsOut, 'dayMonth')}</div>
                    </div>
                    <LevelChip level="attention">{plural(Math.max(m.supply!.daysLeft, 0), 'day')} left</LevelChip>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {pastMeds.length > 0 && (
            <section className="section">
              <SectionHead title="No longer taking" hint={`${pastMeds.length}`} />
              <div className="card flush rows">
                {pastMeds.map((m) => (
                  <Link to={`/meds/${m.id}`} className="row" key={m.id}>
                    <div className="row-main">
                      <div className="row-title">
                        {m.title} <span className="faint" style={{ fontWeight: 500 }}>{m.strength}</span>
                      </div>
                      <div className="row-sub">
                        {m.purpose}
                        {m.ended ? ` · stopped ${fmtSmartDate(m.ended, now)}` : ''}
                      </div>
                    </div>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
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
