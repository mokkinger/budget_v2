import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, { appJwt, type Env } from './index'

const algorithm = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
const pair = (await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify'])) as CryptoKeyPair
// Wie GitHub ihn liefert: PKCS#1, also PKCS#8 ohne die 26 Byte Vorspann.
const pkcs1 = new Uint8Array((await crypto.subtle.exportKey('pkcs8', pair.privateKey)) as ArrayBuffer).slice(26)
const privateKey = `-----BEGIN RSA PRIVATE KEY-----\n${btoa(String.fromCharCode(...pkcs1))}\n-----END RSA PRIVATE KEY-----\n`

const env: Env = {
  LINEAR_WEBHOOK_SECRET: 'test-secret',
  GITHUB_APP_ID: '1',
  GITHUB_APP_PRIVATE_KEY: privateKey,
  REPO: 'o/r',
  WORKFLOW: 'build.yml',
  GOOD_TO_BUILD_STATE_ID: 'good',
}

const event = (over: object = {}) => ({
  type: 'Issue',
  action: 'update',
  webhookTimestamp: Date.now(),
  data: { id: 'issue-1', stateId: 'good' },
  updatedFrom: { stateId: 'todo' },
  ...over,
})

async function send(payload: object, secret = 'test-secret') {
  const body = JSON.stringify(payload)
  const bytes = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes.encode(body)))
  const signature = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('')
  return worker.fetch(new Request('https://x/', { method: 'POST', body, headers: { 'linear-signature': signature } }), env)
}

function github() {
  const mock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith('/dispatches')) return new Response(null, { status: 204 })
    return Response.json({ id: 7, token: 't' })
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

afterEach(() => vi.unstubAllGlobals())

describe('Brücke', () => {
  it('startet den Bau beim Wechsel auf Good to build', async () => {
    const fetch = github()
    expect((await send(event())).status).toBe(200)
    const [url, init] = fetch.mock.calls.at(-1)!
    expect(url).toBe('https://api.github.com/repos/o/r/actions/workflows/build.yml/dispatches')
    expect(JSON.parse(init!.body as string)).toEqual({ ref: 'main', inputs: { issue: 'issue-1' } })
  })

  it('weist falsche Signaturen und alte Meldungen ab', async () => {
    const fetch = github()
    expect((await send(event(), 'falsch')).status).toBe(401)
    expect((await send(event({ webhookTimestamp: Date.now() - 120_000 }))).status).toBe(401)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('ignoriert alles andere', async () => {
    const fetch = github()
    await send(event({ data: { id: 'issue-1', stateId: 'done' } }))
    await send(event({ updatedFrom: { title: 'alt' } }))
    await send(event({ type: 'Comment' }))
    expect(fetch).not.toHaveBeenCalled()
  })

  it('meldet einen Fehler, damit Linear es wiederholt', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => new Response(null, { status: 500 }))
    expect((await send(event())).status).toBe(502)
  })

  it('unterschreibt mit dem Schlüssel von GitHub', async () => {
    const [head, payload, signature] = (await appJwt('1', privateKey)).split('.')
    const raw = Uint8Array.from(atob(signature!.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    const ok = await crypto.subtle.verify(algorithm.name, pair.publicKey, raw, new TextEncoder().encode(`${head}.${payload}`))
    expect(ok).toBe(true)
  })
})
