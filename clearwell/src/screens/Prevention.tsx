import { Syringe } from 'lucide-react'
import { RoutineRow } from '../components/shared'
import { Back, Footnote, SectionHead } from '../components/ui'
import { fmtSmartDate } from '../lib/dates'
import { useApp } from '../state/store'

export function Prevention() {
  const { model } = useApp()
  const { prevention, immunizations, now, age } = model
  const screenings = prevention.filter((r) => r.def.kind === 'screening')
  const vaccines = prevention.filter((r) => r.def.kind === 'vaccine')
  return (
    <>
      <Back to="/health">My health</Back>
      <div className="page-head" style={{ paddingTop: 6 }}>
        <h1>Staying healthy</h1>
        <p className="lede">
          Screenings and vaccines commonly recommended{age !== undefined ? ` at ${age}` : ''}. Your record shows what’s been
          done; if something happened at another clinic or pharmacy, you can add it yourself.
        </p>
      </div>

      {screenings.length > 0 && (
        <section className="section">
          <SectionHead title="Screenings" />
          <div className="card flush rows">
            {screenings.map((r) => (
              <RoutineRow key={r.id} routine={r} />
            ))}
          </div>
        </section>
      )}

      {vaccines.length > 0 && (
        <section className="section">
          <SectionHead title="Vaccines" />
          <div className="card flush rows">
            {vaccines.map((r) => (
              <RoutineRow key={r.id} routine={r} />
            ))}
          </div>
        </section>
      )}

      {immunizations.length > 0 && (
        <section className="section">
          <SectionHead title="Vaccine history" hint={`${immunizations.length} on record`} />
          <div className="card flush rows">
            {immunizations.map((i) => (
              <div className="row" key={i.id}>
                <span className="tile-icon small lv-neutral" aria-hidden="true">
                  <Syringe size={17} />
                </span>
                <div className="row-main">
                  <div className="row-title">{i.text}</div>
                </div>
                <div className="row-sub nums">{fmtSmartDate(i.date, now)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="footnote">
        These reminders follow widely used age-based schedules and are meant as prompts to ask about — your own schedule
        can differ with your history and risks.
      </p>
      <Footnote />
    </>
  )
}
