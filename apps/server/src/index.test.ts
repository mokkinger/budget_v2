import { describe, expect, it } from 'vitest'
import app from './index'

const db = (first: () => Promise<unknown>) => ({ DB: { prepare: () => ({ first }) } })

describe('GET /api/health', () => {
  it('meldet ok, wenn die Datenbank antwortet', async () => {
    const res = await app.request('/api/health', {}, db(async () => 1))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  it('verrät keinen internen Fehlertext', async () => {
    const res = await app.request('/api/health', {}, db(async () => {
      throw new Error('geheim')
    }))
    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain('geheim')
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
