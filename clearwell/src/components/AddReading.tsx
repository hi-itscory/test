import { useState, type FormEvent } from 'react'
import type { TrackerDef } from '../domain/trackers'
import { isoDate } from '../lib/dates'
import { useApp } from '../state/store'
import { Sheet } from './ui'

/** Form for logging a home reading. */
export function AddReading({ tracker, open, onClose }: { tracker: TrackerDef; open: boolean; onClose: () => void }) {
  const { model, actions } = useApp()
  const [values, setValues] = useState<Record<string, string>>({})
  const [date, setDate] = useState(isoDate(model.now))
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed: Record<string, number> = {}
    for (const field of tracker.fields) {
      const n = Number(values[field.key])
      if (!values[field.key] || Number.isNaN(n) || n < field.min || n > field.max) {
        setError(`${field.label} should be between ${field.min} and ${field.max}.`)
        return
      }
      parsed[field.key] = n
    }
    if (parsed.value2 !== undefined && parsed.value2 >= parsed.value) {
      setError('The top number should be higher than the bottom number.')
      return
    }
    const now = new Date()
    const when = date === isoDate(now) ? now : new Date(`${date}T12:00:00`)
    actions.addEntry({ tracker: tracker.id, date: when.toISOString(), value: parsed.value, value2: parsed.value2 })
    setValues({})
    setError('')
    onClose()
  }

  return (
    <Sheet title={tracker.addLabel} open={open} onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className={tracker.fields.length > 1 ? 'cols-2' : 'stack'} style={{ gridTemplateColumns: tracker.fields.length > 1 ? '1fr 1fr' : undefined }}>
          {tracker.fields.map((field, i) => (
            <div className="field" key={field.key}>
              <label htmlFor={`add-${tracker.id}-${field.key}`}>{field.label}</label>
              <input
                id={`add-${tracker.id}-${field.key}`}
                className="input big"
                type="number"
                inputMode="decimal"
                min={field.min}
                max={field.max}
                step={field.step}
                placeholder={field.placeholder}
                value={values[field.key] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                autoFocus={i === 0}
              />
            </div>
          ))}
        </div>
        <div className="field">
          <label htmlFor={`add-${tracker.id}-date`}>Date</label>
          <input
            id={`add-${tracker.id}-date`}
            className="input"
            type="date"
            max={isoDate(model.now)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="small" style={{ color: 'var(--urgent-ink)', fontWeight: 600 }}>
            {error}
          </p>
        )}
        <button type="submit" className="btn block">
          Save
        </button>
      </form>
    </Sheet>
  )
}
