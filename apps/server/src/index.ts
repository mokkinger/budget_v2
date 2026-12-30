import { Hono } from 'hono'

export type Env = { Bindings: { DB: D1Database } }

const app = new Hono<Env>()

app.get('/api/health', async (c) => {
  await c.env.DB.prepare('SELECT 1').first()
  return c.json({ ok: true })
})

app.onError((_error, c) => c.json({ error: 'internal' }, 500))

export default app
