/**
 * A stand-in patient portal for local development.
 *
 * Real portals (Epic MyChart, Oracle Health, athenahealth…) only talk to apps
 * that have been registered with them. This small server speaks the same
 * protocol — SMART on FHIR with PKCE — so the "Connect a patient portal" flow
 * can be exercised end to end without registering anything:
 *
 *   npm run mock-ehr        (in one terminal)
 *   npm run dev             (in another)
 *
 * then, in the app: My records → Patient portal → "Use the local demo portal".
 *
 * It serves the built-in synthetic record. It is not a FHIR server and must
 * never be exposed beyond localhost.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { buildSampleBundle, SAMPLE_SOURCE_NAME } from '../src/fhir/sample'
import type { FhirResource } from '../src/fhir/types'

const PORT = Number(process.env.PORT ?? 4010)
const BASE = `http://localhost:${PORT}`
const PAGE_SIZE = 50

interface Grant {
  challenge: string
  redirectUri: string
  clientId: string
  scope: string
}

const codes = new Map<string, Grant>()
const tokens = new Set<string>()

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, accept',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/fhir+json', ...CORS })
  res.end(JSON.stringify(body))
}

function html(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(body)
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

async function readBody(req: IncomingMessage): Promise<URLSearchParams> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
}

/** Only ever send the browser back to an app running on this machine. */
function isLocal(uri: string): boolean {
  try {
    const { hostname, protocol } = new URL(uri)
    return (protocol === 'http:' || protocol === 'https:') && (hostname === 'localhost' || hostname === '127.0.0.1')
  } catch {
    return false
  }
}

const SCOPE_WORDS: Record<string, string> = {
  Patient: 'Your name, date of birth and sex',
  Condition: 'Health conditions',
  Observation: 'Lab results and vital signs',
  MedicationRequest: 'Prescriptions',
  MedicationStatement: 'Other medicines you take',
  MedicationDispense: 'Pharmacy fills',
  Immunization: 'Vaccines',
  Procedure: 'Procedures and screenings',
  DiagnosticReport: 'Test reports',
  AllergyIntolerance: 'Allergies',
  Appointment: 'Appointments',
}

function consentPage(params: URLSearchParams): string {
  const scope = params.get('scope') ?? ''
  const shared = [...new Set(scope.split(' ').map((s) => /^patient\/(\w+)\./.exec(s)?.[1]).filter((t): t is string => !!t))]
  const hidden = ['client_id', 'redirect_uri', 'state', 'code_challenge', 'scope']
    .map((name) => `<input type="hidden" name="${name}" value="${escapeHtml(params.get(name) ?? '')}">`)
    .join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(SAMPLE_SOURCE_NAME)} — demo portal</title>
<style>
  body{margin:0;font:16px/1.45 system-ui,sans-serif;background:#eef2f1;color:#1d2a27;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box}
  main{background:#fff;border-radius:16px;padding:28px;max-width:440px;width:100%;box-shadow:0 8px 30px rgba(0,0,0,.08)}
  .tag{display:inline-block;background:#fff4d6;color:#7a5500;font-size:12.5px;font-weight:700;padding:3px 10px;border-radius:999px}
  h1{font-size:22px;margin:12px 0 4px} p{margin:8px 0;color:#4b5b57} ul{margin:12px 0;padding-left:20px;color:#1d2a27}
  .row{display:flex;gap:10px;margin-top:20px} button{flex:1;font:inherit;font-weight:650;padding:12px;border-radius:999px;border:0;cursor:pointer}
  .yes{background:#16624f;color:#fff} .no{background:#e6ecea;color:#1d2a27}
</style></head><body><main>
  <span class="tag">Demo portal — not a real health system</span>
  <h1>${escapeHtml(SAMPLE_SOURCE_NAME)}</h1>
  <p>Signed in as <strong>Maya Ellis</strong> (sample patient).</p>
  <p><strong>${escapeHtml(params.get('client_id') ?? 'An app')}</strong> is asking to read:</p>
  <ul>${shared.map((type) => `<li>${escapeHtml(SCOPE_WORDS[type] ?? type)}</li>`).join('')}</ul>
  <p>It will not be able to change anything in your record.</p>
  <form method="post" action="/auth/decision">${hidden}
    <div class="row">
      <button class="no" name="decision" value="deny">Don’t allow</button>
      <button class="yes" name="decision" value="allow">Allow</button>
    </div>
  </form>
</main></body></html>`
}

function resources(): FhirResource[] {
  return (buildSampleBundle(new Date()).entry ?? []).map((e) => e.resource).filter((r): r is FhirResource => !!r)
}

function hasCategory(resource: FhirResource, wanted: string): boolean {
  const categories = (resource as { category?: { coding?: { code?: string }[] }[] }).category ?? []
  return categories.some((c) => c.coding?.some((coding) => coding.code === wanted))
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', BASE)
  const path = url.pathname

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    res.end()
    return
  }

  if (path === '/fhir/.well-known/smart-configuration') {
    json(res, 200, {
      authorization_endpoint: `${BASE}/auth/authorize`,
      token_endpoint: `${BASE}/auth/token`,
      capabilities: ['launch-standalone', 'client-public', 'context-standalone-patient', 'permission-patient'],
      code_challenge_methods_supported: ['S256'],
      grant_types_supported: ['authorization_code'],
    })
    return
  }

  if (path === '/auth/authorize' && req.method === 'GET') {
    const redirectUri = url.searchParams.get('redirect_uri') ?? ''
    if (!isLocal(redirectUri) || url.searchParams.get('code_challenge_method') !== 'S256' || !url.searchParams.get('code_challenge')) {
      html(res, 400, '<p>This demo portal only works with an app running on this computer, using PKCE.</p>')
      return
    }
    html(res, 200, consentPage(url.searchParams))
    return
  }

  if (path === '/auth/decision' && req.method === 'POST') {
    const form = await readBody(req)
    const redirectUri = form.get('redirect_uri') ?? ''
    if (!isLocal(redirectUri)) {
      html(res, 400, '<p>Unexpected return address.</p>')
      return
    }
    const back = new URL(redirectUri)
    back.searchParams.set('state', form.get('state') ?? '')
    if (form.get('decision') === 'allow') {
      const code = randomBytes(24).toString('base64url')
      codes.set(code, {
        challenge: form.get('code_challenge') ?? '',
        redirectUri,
        clientId: form.get('client_id') ?? '',
        scope: form.get('scope') ?? '',
      })
      back.searchParams.set('code', code)
    } else {
      back.searchParams.set('error', 'access_denied')
    }
    res.writeHead(302, { Location: back.toString() })
    res.end()
    return
  }

  if (path === '/auth/token' && req.method === 'POST') {
    const form = await readBody(req)
    const code = form.get('code') ?? ''
    const grant = codes.get(code)
    codes.delete(code)
    const verifier = form.get('code_verifier') ?? ''
    const challenge = createHash('sha256').update(verifier).digest('base64url')
    if (!grant || grant.challenge !== challenge || grant.redirectUri !== form.get('redirect_uri') || grant.clientId !== form.get('client_id')) {
      json(res, 400, { error: 'invalid_grant' })
      return
    }
    const token = randomBytes(24).toString('base64url')
    tokens.add(token)
    json(res, 200, { access_token: token, token_type: 'Bearer', expires_in: 3600, scope: grant.scope, patient: 'sample-patient' })
    return
  }

  if (path.startsWith('/fhir/')) {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
    if (!token || !tokens.has(token)) {
      json(res, 401, { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'login' }] })
      return
    }
    const [type, id] = path.slice('/fhir/'.length).split('/')
    const all = resources().filter((r) => r.resourceType === type)
    if (id) {
      const found = all.find((r) => r.id === id)
      if (found) json(res, 200, found)
      else json(res, 404, { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'not-found' }] })
      return
    }
    const category = url.searchParams.get('category')
    const matches = category ? all.filter((r) => hasCategory(r, category)) : all
    const page = Number(url.searchParams.get('_page') ?? 0)
    const slice = matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
    const next = new URL(url)
    next.searchParams.set('_page', String(page + 1))
    json(res, 200, {
      resourceType: 'Bundle',
      type: 'searchset',
      total: matches.length,
      link: (page + 1) * PAGE_SIZE < matches.length ? [{ relation: 'next', url: next.toString() }] : [],
      entry: slice.map((resource) => ({ fullUrl: `${BASE}/fhir/${resource.resourceType}/${resource.id}`, resource })),
    })
    return
  }

  res.writeHead(404, CORS)
  res.end()
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Demo patient portal listening on ${BASE}/fhir (localhost only)`)
})
