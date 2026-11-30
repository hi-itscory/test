import { Building2, FileUp, FlaskConical, Smartphone, Trash2, type LucideIcon } from 'lucide-react'
import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { APP_NAME } from '../brand'
import { Footnote, SectionHead } from '../components/ui'
import type { SourceMeta } from '../domain/types'
import { collectResources, NotFhirError, parseFhirText } from '../fhir/normalize'
import { buildExampleFileBundle, EXAMPLE_FILE_SOURCE_NAME } from '../fhir/sample'
import { beginConnect, PortalError } from '../fhir/smart'
import { fmtSmartDate } from '../lib/dates'
import { plural } from '../lib/format'
import { useApp } from '../state/store'

const KIND_ICON: Record<SourceMeta['kind'], LucideIcon> = { sample: FlaskConical, file: FileUp, portal: Building2 }
const KIND_LABEL: Record<SourceMeta['kind'], string> = { sample: 'Sample', file: 'Imported file', portal: 'Patient portal' }

const LOCAL_DEMO = { iss: 'http://localhost:4010/fhir', clientId: 'clearwell-demo', name: 'Lakeside demo portal' }

function describeCounts(counts: Record<string, number>): string {
  const parts = [
    counts.conditions ? plural(counts.conditions, 'condition') : '',
    counts.results ? plural(counts.results, 'result') : '',
    counts.medicines ? plural(counts.medicines, 'medicine') : '',
    counts.vaccines ? plural(counts.vaccines, 'vaccine') : '',
    counts.visits ? plural(counts.visits, 'visit or procedure', 'visits and procedures') : '',
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'Nothing readable yet'
}

export function Connect() {
  const { sources, actions, model, hasSample, saveFailed, notify } = useApp()
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState('')
  const [portal, setPortal] = useState({ iss: '', clientId: '', name: '' })
  const [portalError, setPortalError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)
  const onLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  // A portal sign-in has to take over the whole window, which an embedded page can't do.
  const embedded = window.self !== window.top

  const importText = (text: string, name: string, detail: string) => {
    try {
      const resources = parseFhirText(text)
      actions.addSource({ name, kind: 'file', detail, resources })
      setFileError('')
      notify(`Added ${plural(resources.length, 'record')} from ${name}`)
    } catch (error) {
      setFileError(error instanceof NotFhirError ? error.message : 'That file couldn’t be read.')
    }
  }

  const importFile = async (file: File) => {
    importText(await file.text(), file.name.replace(/\.(json|ndjson)$/i, ''), `Imported from ${file.name}`)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) void importFile(file)
  }

  const tryExample = () => {
    const resources = collectResources(buildExampleFileBundle(model.now))
    actions.addSource({ name: EXAMPLE_FILE_SOURCE_NAME, kind: 'file', detail: 'Example file — not a real clinic', resources })
    notify(`Added ${plural(resources.length, 'record')} from ${EXAMPLE_FILE_SOURCE_NAME}`)
  }

  const connectPortal = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setPortalError('')
    try {
      await beginConnect(portal)
    } catch (error) {
      setPortalError(error instanceof PortalError ? error.message : 'Something went wrong starting the connection.')
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>My records</h1>
        <p className="lede">
          {APP_NAME} reads the same record your clinic keeps and rearranges it for you. Connect as many places as you get
          care from — they’re combined into one picture.
        </p>
      </div>

      <section className="section">
        <SectionHead title="Connected" hint={sources.length ? `${sources.length} source${sources.length === 1 ? '' : 's'}` : undefined} />
        {sources.length === 0 ? (
          <div className="card empty">
            <p>Nothing connected yet. Add a record below, or bring back the sample to look around.</p>
            <button type="button" className="btn outline" onClick={actions.restoreSample}>
              Use the sample record
            </button>
          </div>
        ) : (
          <div className="card flush rows">
            {sources.map((s) => {
              const Icon = KIND_ICON[s.kind]
              return (
                <div className="row" key={s.id} style={{ alignItems: 'flex-start' }}>
                  <span className="tile-icon small" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div className="row-main">
                    <div className="row-title">{s.name}</div>
                    <div className="row-sub">
                      {KIND_LABEL[s.kind]} · added {fmtSmartDate(s.addedAt, model.now)}
                      {s.detail ? ` · ${s.detail}` : ''}
                    </div>
                    <div className="row-sub">{describeCounts(s.counts)}</div>
                  </div>
                  <button type="button" className="icon-btn" onClick={() => actions.removeSource(s.id)} aria-label={`Remove ${s.name}`}>
                    <Trash2 size={18} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
        {saveFailed && (
          <p role="alert" className="small" style={{ marginTop: 10, color: 'var(--attention-ink)', fontWeight: 600 }}>
            This browser couldn’t save your records (they may be too large, or storage is blocked). They’ll stay available
            until you close this tab.
          </p>
        )}
      </section>

      <section className="section">
        <SectionHead title="Add records" />
        <div className="cols-2" style={{ alignItems: 'start' }}>
          <div className="card stack">
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span className="tile-icon" aria-hidden="true">
                <Building2 size={21} />
              </span>
              <div>
                <div className="card-title">Patient portal</div>
                <div className="row-sub">MyChart and other portals</div>
              </div>
            </div>
            <p className="muted small">
              You sign in on your health system’s own page and choose what to share — {APP_NAME} never sees your password.
              In the finished app you’ll pick your clinic from a list; this preview takes one portal address at a time.
            </p>
            {embedded ? (
              <div className="callout">
                <span>
                  Portal sign-in opens your health system’s own page, which can’t happen inside an embedded preview. Run
                  the app on its own to try it — a demo portal is included.
                </span>
              </div>
            ) : (
              <form className="stack" onSubmit={connectPortal}>
                <div className="field">
                  <label htmlFor="portal-iss">Portal address (FHIR)</label>
                  <input
                    id="portal-iss"
                    className="input"
                    type="url"
                    inputMode="url"
                    placeholder="https://…/api/FHIR/R4"
                    value={portal.iss}
                    onChange={(e) => setPortal((p) => ({ ...p, iss: e.target.value }))}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="portal-client">App ID</label>
                  <input
                    id="portal-client"
                    className="input"
                    placeholder="Issued when the app is registered"
                    value={portal.clientId}
                    onChange={(e) => setPortal((p) => ({ ...p, clientId: e.target.value }))}
                    required
                  />
                </div>
                {portalError && (
                  <p role="alert" className="small" style={{ color: 'var(--urgent-ink)', fontWeight: 600 }}>
                    {portalError}
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="submit" className="btn" disabled={busy}>
                    {busy ? 'Opening portal…' : 'Connect'}
                  </button>
                  {onLocalhost && (
                    <button type="button" className="btn outline" onClick={() => setPortal(LOCAL_DEMO)}>
                      Use the local demo portal
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          <div className="card stack">
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span className="tile-icon" aria-hidden="true">
                <FileUp size={21} />
              </span>
              <div>
                <div className="card-title">A record file</div>
                <div className="row-sub">A health record you’ve downloaded (FHIR, .json)</div>
              </div>
            </div>
            <div
              className={`dropzone${dragging ? ' over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <p className="small">Drop a file here, or</p>
              <button type="button" className="btn quiet" onClick={() => fileInput.current?.click()}>
                Choose a file
              </button>
              <input
                ref={fileInput}
                type="file"
                accept=".json,.ndjson,application/json,application/fhir+json"
                className="sr-only"
                aria-label="Choose a record file"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void importFile(file)
                  e.target.value = ''
                }}
              />
            </div>
            {fileError && (
              <p role="alert" className="small" style={{ color: 'var(--urgent-ink)', fontWeight: 600 }}>
                {fileError}
              </p>
            )}
            <div>
              <button type="button" className="more" onClick={tryExample}>
                No file handy? Add an example from a second clinic
              </button>
              <p className="tiny faint" style={{ marginTop: 4 }}>
                It contains a recent eye exam — watch the “eye exam overdue” reminder clear once the two records are combined.
              </p>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span className="tile-icon lv-neutral" aria-hidden="true">
              <Smartphone size={21} />
            </span>
            <div className="row-main">
              <div className="card-title">Phone and wearables</div>
              <div className="row-sub">Apple Health, Health Connect and connected devices — arriving with the iPhone and Android apps.</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead title="Your data" />
        <div className="card stack">
          <p className="muted">
            In this preview everything stays in this browser on this device. Nothing is sent to a server, and removing a
            source removes its records from the app.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {!hasSample && (
              <button type="button" className="btn outline" onClick={actions.restoreSample}>
                Bring back the sample record
              </button>
            )}
            {confirmErase ? (
              <>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    actions.eraseEverything()
                    setConfirmErase(false)
                    notify('Everything has been erased from this device')
                  }}
                >
                  Yes, erase everything
                </button>
                <button type="button" className="btn outline" onClick={() => setConfirmErase(false)}>
                  Keep it
                </button>
              </>
            ) : (
              <button type="button" className="btn danger" onClick={() => setConfirmErase(true)}>
                Erase everything on this device
              </button>
            )}
          </div>
        </div>
      </section>
      <Footnote />
    </>
  )
}
