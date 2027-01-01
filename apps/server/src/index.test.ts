import { describe, expect, it, vi } from 'vitest'
import app from './index'

const db = (first: () => Promise<unknown>) => ({ DB: { prepare: () => ({ first }) } })

describe('GET /api/health', () => {
  it('meldet ok, wenn die Datenbank antwortet', async () => {
    const res = await app.request('/api/health', {}, db(async () => 1))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  it('verrät keinen internen Fehlertext', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await app.request('/api/health', {}, db(async () => {
      throw new Error('geheim')
    }))
    expect(res.status).toBe(500)
    const text = await res.text()
    expect(text).not.toContain('geheim')
    const { id, message } = JSON.parse(text) as { id: string; message: string }
    expect(message).toContain(id)
    expect(log).toHaveBeenCalledWith(expect.stringContaining(id), expect.any(Error))
  })
})

describe('GET /api/env', () => {
  it('nennt Umgebung und Version', async () => {
    const res = await app.request('/api/env', {}, { ENVIRONMENT: 'test', VERSION: 'abc' })
    expect(await res.json()).toEqual({ environment: 'test', version: 'abc' })
  })

  it('meldet ohne Version null', async () => {
    const res = await app.request('/api/env', {}, { ENVIRONMENT: 'local' })
    expect(await res.json()).toEqual({ environment: 'local', version: null })
  })
})

describe('Security-Header', () => {
  it('stehen auf jeder API-Antwort', async () => {
    const res = await app.request('/api/env', {}, { ENVIRONMENT: 'test' })
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(res.headers.get('strict-transport-security')).toContain('max-age=')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
  })
})
