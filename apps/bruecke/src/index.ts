// Brücke von Linear zu GitHub: Wechselt ein Ticket auf "Good to build", startet sie den Bau-Workflow.
// Sie prüft nur Signatur und Statuswechsel. Alles Weitere prüft der Workflow selbst in Linear.

export type Env = {
  LINEAR_WEBHOOK_SECRET: string
  GITHUB_APP_ID: string
  GITHUB_APP_PRIVATE_KEY: string
  REPO: string
  WORKFLOW: string
  GOOD_TO_BUILD_STATE_ID: string
}

type LinearEvent = {
  type?: string
  action?: string
  webhookTimestamp?: number
  data?: { id?: string; stateId?: string }
  updatedFrom?: { stateId?: string | null }
}

const encoder = new TextEncoder()

export async function validSignature(body: string, signature: string, secret: string) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const bytes = Uint8Array.from(signature.match(/../g)!, (hex) => parseInt(hex, 16))
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(body))
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

function der(tag: number, content: number[]) {
  const length: number[] = []
  for (let n = content.length; n > 0; n >>= 8) length.unshift(n & 0xff)
  const head = content.length < 128 ? [content.length] : [0x80 | length.length, ...length]
  return [tag, ...head, ...content]
}

// GitHub liefert den Schlüssel als PKCS#1, WebCrypto liest nur PKCS#8.
export function pkcs8(pem: string) {
  const raw = Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0))
  if (pem.includes('BEGIN PRIVATE KEY')) return new Uint8Array(raw)
  const version = [0x02, 0x01, 0x00]
  const rsa = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]
  return new Uint8Array(der(0x30, [...version, ...rsa, ...der(0x04, raw)]))
}

export async function appJwt(appId: string, pem: string, now = Math.floor(Date.now() / 1000)) {
  const key = await crypto.subtle.importKey('pkcs8', pkcs8(pem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const part = (value: object) => base64url(encoder.encode(JSON.stringify(value)))
  const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: now - 60, exp: now + 540, iss: appId })}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(unsigned))
  return `${unsigned}.${base64url(new Uint8Array(signature))}`
}

async function startBuild(env: Env, issue: string) {
  const call = async (path: string, token: string, body?: unknown) => {
    const res = await fetch(`https://api.github.com/repos/${env.REPO}/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'budget-v2-bruecke',
        'x-github-api-version': '2022-11-28',
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!res.ok) throw new Error(`GitHub ${res.status} bei ${path}`)
    return res.status === 204 ? {} : ((await res.json()) as Record<string, unknown>)
  }

  const jwt = await appJwt(env.GITHUB_APP_ID, env.GITHUB_APP_PRIVATE_KEY)
  const { id } = await call('installation', jwt)
  const res = await fetch(`https://api.github.com/app/installations/${id}/access_tokens`, {
    method: 'POST',
    headers: { authorization: `Bearer ${jwt}`, accept: 'application/vnd.github+json', 'user-agent': 'budget-v2-bruecke' },
    // Nur das eine Recht, auch wenn die App mehr hätte.
    body: JSON.stringify({ permissions: { actions: 'write' } }),
  })
  if (!res.ok) throw new Error(`GitHub ${res.status} beim Token`)
  const { token } = (await res.json()) as { token: string }
  await call(`actions/workflows/${env.WORKFLOW}/dispatches`, token, { ref: 'main', inputs: { issue } })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST') return new Response('Not found', { status: 404 })

    const body = await request.text()
    if (!(await validSignature(body, request.headers.get('linear-signature') ?? '', env.LINEAR_WEBHOOK_SECRET)))
      return new Response('Unauthorized', { status: 401 })

    const event = JSON.parse(body) as LinearEvent
    // Alte, wiederholt eingespielte Meldungen abweisen.
    if (Math.abs(Date.now() - (event.webhookTimestamp ?? 0)) > 60_000) return new Response('Stale', { status: 401 })

    const movedToBuild =
      event.type === 'Issue' &&
      event.action === 'update' &&
      event.data?.stateId === env.GOOD_TO_BUILD_STATE_ID &&
      event.updatedFrom?.stateId !== undefined
    if (!movedToBuild || !event.data?.id) return new Response('Ignored')

    try {
      await startBuild(env, event.data.id)
    } catch (error) {
      console.error(error)
      // Kein 200, damit Linear es nochmals versucht.
      return new Response('Failed', { status: 502 })
    }
    return new Response('Started')
  },
}
