import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'

export type Env = { Bindings: { DB: D1Database; ENVIRONMENT: string; VERSION?: string } }

const app = new Hono<Env>()

// Für die API. Die Header der Seite selbst stehen in apps/web/public/_headers.
app.use(
  secureHeaders({
    contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    strictTransportSecurity: 'max-age=31536000; includeSubDomains',
    xFrameOptions: 'DENY',
  }),
)

app.get('/api/health', async (c) => {
  await c.env.DB.prepare('SELECT 1').first()
  return c.json({ ok: true })
})

// Ohne Datenbank, damit die Test-Kennzeichnung auch bei einem Ausfall stimmt.
app.get('/api/env', (c) => c.json({ environment: c.env.ENVIRONMENT, version: c.env.VERSION ?? null }))

// Nutzer bekommen eine Fehlernummer, die Details stehen nur im Log.
app.onError((error, c) => {
  const id = crypto.randomUUID().slice(0, 8)
  console.error(`Fehler ${id} ${c.req.method} ${c.req.path}:`, error)
  return c.json({ error: 'internal', id, message: `Das hat nicht geklappt. Fehlernummer ${id}.` }, 500)
})

export default app
