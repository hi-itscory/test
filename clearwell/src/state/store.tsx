import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildModel, type HealthModel } from '../domain/model'
import { emptyUserData, type SourceMeta, type TrackEntry, type UserData } from '../domain/types'
import { collectResources, countRecord, mergeRecords, normalizeResources } from '../fhir/normalize'
import { buildSampleBundle, SAMPLE_SOURCE_NAME } from '../fhir/sample'
import type { FhirResource } from '../fhir/types'
import { completeConnect, isReturningFromPortal, PortalError } from '../fhir/smart'
import { isoDate } from '../lib/dates'
import { plural } from '../lib/format'
import { navigate } from '../lib/route'
import { buildSampleDoses, buildSampleEntries } from './sampleUser'

/**
 * App state. In this MVP everything lives on the device (localStorage):
 * connected records as the raw FHIR they arrived in, plus what the patient
 * adds. There is no server.
 */

interface StoredSource {
  meta: SourceMeta
  /** Raw FHIR resources. The built-in sample is regenerated instead of stored. */
  resources?: FhirResource[]
}

interface Persisted {
  version: 1
  sources: StoredSource[]
  user: UserData
}

const STORAGE_KEY = 'clearwell:v1'
const SAMPLE_ID = 'sample'

function sampleSource(now: Date): StoredSource {
  return {
    meta: {
      id: SAMPLE_ID,
      name: SAMPLE_SOURCE_NAME,
      kind: 'sample',
      addedAt: isoDate(now),
      detail: 'Sample record — not a real person',
      counts: {},
    },
  }
}

function load(now: Date): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Persisted
      if (parsed.version === 1 && Array.isArray(parsed.sources)) {
        return { ...parsed, user: { ...emptyUserData(), ...parsed.user } }
      }
    }
  } catch {
    // Storage can be unavailable (private mode, embedded previews). Start fresh.
  }
  return { version: 1, sources: [sampleSource(now)], user: emptyUserData() }
}

export interface AppActions {
  toggleDose: (key: string, taken: boolean) => void
  addEntry: (entry: Omit<TrackEntry, 'id'>) => void
  removeEntry: (id: string) => void
  dismissAlert: (id: string) => void
  restoreAlert: (id: string) => void
  setRoutineDone: (id: string, date: string | null) => void
  addQuestion: (text: string, topicId?: string) => void
  removeQuestion: (id: string) => void
  setShowChartTerms: (show: boolean) => void
  addSource: (input: { name: string; kind: SourceMeta['kind']; detail?: string; resources: FhirResource[] }) => SourceMeta
  removeSource: (id: string) => void
  restoreSample: () => void
  eraseEverything: () => void
}

interface AppContext {
  model: HealthModel
  sources: SourceMeta[]
  user: UserData
  hasSample: boolean
  /** True when the browser refused to save (storage full or blocked). */
  saveFailed: boolean
  /** A short confirmation message, shown briefly. */
  notice: string | null
  notify: (message: string) => void
  actions: AppActions
}

const Ctx = createContext<AppContext | null>(null)

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => new Date())
  const [state, setState] = useState<Persisted>(() => load(new Date()))
  const [saveFailed, setSaveFailed] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const notify = useCallback((message: string) => setNotice(message), [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])

  // Keep "today" fresh when the app is reopened.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(new Date())
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [state])

  const today = isoDate(now)
  const hasSample = state.sources.some((s) => s.meta.kind === 'sample')

  const { record, sources } = useMemo(() => {
    const day = new Date(now)
    const records = state.sources.map((s) =>
      normalizeResources(s.meta.kind === 'sample' ? collectResources(buildSampleBundle(day)) : (s.resources ?? []), s.meta.id),
    )
    const metas = state.sources.map((s, i) => ({ ...s.meta, counts: countRecord(records[i]) }))
    return { record: mergeRecords(records), sources: metas }
    // Rebuild when the calendar day changes, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.sources, today])

  const model = useMemo(
    () =>
      buildModel(
        record,
        state.user,
        now,
        hasSample ? { entries: buildSampleEntries(now), doses: (meds) => buildSampleDoses(meds, now) } : undefined,
      ),
    [record, state.user, now, hasSample],
  )

  const updateUser = useCallback((fn: (user: UserData) => UserData) => {
    setState((s) => ({ ...s, user: fn(s.user) }))
  }, [])

  const actions = useMemo<AppActions>(
    () => ({
      toggleDose: (key, taken) =>
        updateUser((u) => ({ ...u, doses: { ...u.doses, [key]: taken ? new Date().toISOString() : false } })),
      addEntry: (entry) => updateUser((u) => ({ ...u, entries: [...u.entries, { ...entry, id: uid('e') }] })),
      removeEntry: (id) => updateUser((u) => ({ ...u, entries: u.entries.filter((e) => e.id !== id) })),
      dismissAlert: (id) => updateUser((u) => ({ ...u, dismissed: { ...u.dismissed, [id]: new Date().toISOString() } })),
      restoreAlert: (id) =>
        updateUser((u) => {
          const dismissed = { ...u.dismissed }
          delete dismissed[id]
          return { ...u, dismissed }
        }),
      setRoutineDone: (id, date) =>
        updateUser((u) => {
          const routineDone = { ...u.routineDone }
          if (date) routineDone[id] = date
          else delete routineDone[id]
          return { ...u, routineDone }
        }),
      addQuestion: (text, topicId) =>
        updateUser((u) => ({
          ...u,
          questions: [...u.questions, { id: uid('q'), text, topicId, createdAt: new Date().toISOString() }],
        })),
      removeQuestion: (id) => updateUser((u) => ({ ...u, questions: u.questions.filter((q) => q.id !== id) })),
      setShowChartTerms: (show) => updateUser((u) => ({ ...u, showChartTerms: show })),
      addSource: ({ name, kind, detail, resources }) => {
        const meta: SourceMeta = { id: uid('src'), name, kind, detail, addedAt: isoDate(new Date()), counts: {} }
        setState((s) => ({ ...s, sources: [...s.sources, { meta, resources }] }))
        return meta
      },
      removeSource: (id) => setState((s) => ({ ...s, sources: s.sources.filter((src) => src.meta.id !== id) })),
      restoreSample: () =>
        setState((s) =>
          s.sources.some((src) => src.meta.kind === 'sample') ? s : { ...s, sources: [sampleSource(new Date()), ...s.sources] },
        ),
      eraseEverything: () => setState({ version: 1, sources: [], user: emptyUserData() }),
    }),
    [updateUser],
  )

  // Returning from a patient portal sign-in: finish the connection and add the record.
  useEffect(() => {
    if (!isReturningFromPortal()) return
    completeConnect()
      .then((download) => {
        actions.addSource({
          name: download.name,
          kind: 'portal',
          detail: download.skipped.length ? `Not shared by the portal: ${download.skipped.join(', ')}` : undefined,
          resources: download.resources,
        })
        setNotice(`Connected ${download.name} — ${plural(download.resources.length, 'record')} added`)
        navigate('/connect')
      })
      .catch((error: unknown) => {
        setNotice(error instanceof PortalError ? error.message : 'The portal connection didn’t complete.')
        navigate('/connect')
      })
  }, [actions])

  const value = useMemo<AppContext>(
    () => ({ model, sources, user: state.user, hasSample, saveFailed, notice, notify, actions }),
    [model, sources, state.user, hasSample, saveFailed, notice, notify, actions],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContext {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
