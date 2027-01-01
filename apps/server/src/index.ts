import { Hono } from 'hono'

export type Env = { Bindings: { DB: D1Database; ENVIRONMENT: string; VERSION?: string } }

const app = new Hono<Env>()

app.get('/api/health', async (c) => {
  await c.env.DB.prepare('SELECT 1').first()
  return c.json({ ok: true })
})

// Ohne Datenbank, damit die Test-Kennzeichnung auch bei einem Ausfall stimmt.
app.get('/api/env', (c) => c.json({ environment: c.env.ENVIRONMENT, version: c.env.VERSION ?? null }))

app.onError((_error, c) => c.json({ error: 'internal' }, 500))

export default app
