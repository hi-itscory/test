import type { FhirBundle, FhirResource } from './types'

/**
 * SMART on FHIR "standalone patient launch" — the standard way a patient lets
 * an app of their choosing read their record. It is the same mechanism behind
 * "connect to MyChart" in other apps: the patient signs in at their health
 * system's own page, approves what to share, and the app receives a
 * short-lived token to read the record.
 *
 * This is a public (browser) client, so it uses PKCE and holds no secret. The
 * access token is kept in memory only for the duration of one download and is
 * never stored: the MVP takes a snapshot rather than keeping a live link.
 */

export interface PortalConfig {
  /** Base address of the portal's FHIR R4 API. */
  iss: string
  /** Identifier this app was given when it was registered with the EHR vendor. */
  clientId: string
  name?: string
}

interface Pending extends PortalConfig {
  verifier: string
  state: string
  tokenEndpoint: string
  redirectUri: string
}

const PENDING_KEY = 'clearwell:portal-pending'

/** Session storage can be unavailable (private windows, embedded pages); treat that as "nothing pending". */
function readPending(): string | null {
  try {
    return sessionStorage.getItem(PENDING_KEY)
  } catch {
    return null
  }
}

function clearPending(): void {
  try {
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    // Nothing to clear.
  }
}

/** Record types requested. Portals differ in what they release; anything refused is skipped. */
const RESOURCE_QUERIES: { type: string; query?: string }[] = [
  { type: 'Condition' },
  { type: 'Observation', query: 'category=laboratory' },
  { type: 'Observation', query: 'category=vital-signs' },
  { type: 'MedicationRequest' },
  { type: 'MedicationStatement' },
  { type: 'MedicationDispense' },
  { type: 'Immunization' },
  { type: 'Procedure' },
  { type: 'DiagnosticReport' },
  { type: 'AllergyIntolerance' },
  { type: 'Appointment' },
]

const SCOPE = [
  'launch/patient',
  'openid',
  'fhirUser',
  'patient/Patient.read',
  ...[...new Set(RESOURCE_QUERIES.map((q) => q.type))].map((type) => `patient/${type}.read`),
].join(' ')

const MAX_PAGES = 20

export class PortalError extends Error {}

function base64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomString(bytes: number): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)))
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '')
}

async function getJson(url: string, token?: string): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/fhir+json, application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
  } catch {
    throw new PortalError('Couldn’t reach that address. Check it and your connection, then try again.')
  }
  if (!response.ok) throw new PortalError(`The portal answered with an error (${response.status}).`)
  return response.json() as Promise<unknown>
}

interface Endpoints {
  authorization_endpoint: string
  token_endpoint: string
}

/** Ask the portal where its sign-in and token services live. */
export async function discover(iss: string): Promise<Endpoints> {
  const base = trimSlash(iss)
  try {
    const config = (await getJson(`${base}/.well-known/smart-configuration`)) as Partial<Endpoints>
    if (config.authorization_endpoint && config.token_endpoint) {
      return { authorization_endpoint: config.authorization_endpoint, token_endpoint: config.token_endpoint }
    }
  } catch (error) {
    if (!(error instanceof PortalError)) throw error
  }
  // Older servers advertise the same thing inside their capability statement.
  const metadata = (await getJson(`${base}/metadata`)) as {
    rest?: { security?: { extension?: { url?: string; extension?: { url?: string; valueUri?: string }[] }[] } }[]
  }
  const uris = metadata.rest?.[0]?.security?.extension?.find((e) => e.url?.endsWith('oauth-uris'))?.extension ?? []
  const authorize = uris.find((u) => u.url === 'authorize')?.valueUri
  const token = uris.find((u) => u.url === 'token')?.valueUri
  if (!authorize || !token) throw new PortalError('That address doesn’t look like a patient portal that supports app connections.')
  return { authorization_endpoint: authorize, token_endpoint: token }
}

/** Step 1: send the patient to their portal's sign-in page. */
export async function beginConnect(config: PortalConfig): Promise<void> {
  const iss = trimSlash(config.iss.trim())
  if (!/^https?:\/\//.test(iss)) throw new PortalError('The address should start with https://')
  if (!config.clientId.trim()) throw new PortalError('An app ID is needed to connect.')
  const endpoints = await discover(iss)
  const verifier = randomString(48)
  const state = randomString(16)
  const redirectUri = window.location.origin + window.location.pathname
  const pending: Pending = { ...config, iss, clientId: config.clientId.trim(), verifier, state, tokenEndpoint: endpoints.token_endpoint, redirectUri }
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending))
  } catch {
    throw new PortalError('This browser is blocking the storage needed to sign in. Try a regular (non-private) window.')
  }

  const url = new URL(endpoints.authorization_endpoint)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', pending.clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', SCOPE)
  url.searchParams.set('state', state)
  url.searchParams.set('aud', iss)
  url.searchParams.set('code_challenge', await challengeFor(verifier))
  url.searchParams.set('code_challenge_method', 'S256')
  window.location.assign(url.toString())
}

/** True when the page has just been reopened by the portal after sign-in. */
export function isReturningFromPortal(): boolean {
  const params = new URLSearchParams(window.location.search)
  return (params.has('code') || params.has('error')) && params.has('state') && readPending() !== null
}

function clearReturnParams(): void {
  const url = new URL(window.location.href)
  url.search = ''
  window.history.replaceState(null, '', url.toString())
}

async function searchAll(base: string, path: string, token: string): Promise<FhirResource[]> {
  const out: FhirResource[] = []
  let next: string | undefined = `${base}/${path}`
  for (let page = 0; next && page < MAX_PAGES; page++) {
    const bundle = (await getJson(next, token)) as FhirBundle
    for (const entry of bundle.entry ?? []) {
      if (entry.resource && entry.resource.resourceType !== 'OperationOutcome') out.push(entry.resource)
    }
    next = bundle.link?.find((l) => l.relation === 'next')?.url
  }
  return out
}

export interface PortalDownload {
  name: string
  iss: string
  resources: FhirResource[]
  /** Record types the portal declined to share. */
  skipped: string[]
}

/** Step 2: back from the portal — swap the code for a token and download the record. */
export async function completeConnect(): Promise<PortalDownload> {
  const params = new URLSearchParams(window.location.search)
  const raw = readPending()
  clearPending()
  clearReturnParams()
  if (!raw) throw new PortalError('That sign-in has expired. Please start again.')
  const pending = JSON.parse(raw) as Pending

  if (params.get('error')) {
    throw new PortalError(params.get('error') === 'access_denied' ? 'You chose not to share your record.' : 'The portal didn’t complete the sign-in.')
  }
  const code = params.get('code')
  if (!code || params.get('state') !== pending.state) throw new PortalError('The sign-in response didn’t match. Please start again.')

  let tokenResponse: Response
  try {
    tokenResponse = await fetch(pending.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: pending.redirectUri,
        client_id: pending.clientId,
        code_verifier: pending.verifier,
      }),
    })
  } catch {
    throw new PortalError('Couldn’t finish signing in to the portal.')
  }
  if (!tokenResponse.ok) throw new PortalError('The portal didn’t accept the sign-in.')
  const token = (await tokenResponse.json()) as { access_token?: string; patient?: string }
  if (!token.access_token || !token.patient) throw new PortalError('The portal didn’t say whose record to open.')

  const resources: FhirResource[] = []
  const skipped: string[] = []
  resources.push((await getJson(`${pending.iss}/Patient/${encodeURIComponent(token.patient)}`, token.access_token)) as FhirResource)
  const patient = encodeURIComponent(token.patient)
  const results = await Promise.allSettled(
    RESOURCE_QUERIES.map((q) => searchAll(pending.iss, `${q.type}?patient=${patient}${q.query ? `&${q.query}` : ''}&_count=100`, token.access_token!)),
  )
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') resources.push(...result.value)
    else if (!skipped.includes(RESOURCE_QUERIES[i].type)) skipped.push(RESOURCE_QUERIES[i].type)
  })

  let name = pending.name?.trim() ?? ''
  if (!name) {
    try {
      name = new URL(pending.iss).hostname
    } catch {
      name = 'Patient portal'
    }
  }
  return { name, iss: pending.iss, resources, skipped }
}
