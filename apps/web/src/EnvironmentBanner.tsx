import { useEffect, useState } from 'react'

// Im Zweifel als Test kennzeichnen: Nur eine bestätigte Produktion bleibt ohne Balken.
export function EnvironmentBanner() {
  const [environment, setEnvironment] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/env')
      .then(async (res) => ((await res.json()) as { environment?: string }).environment ?? 'unbekannt')
      .catch(() => 'unbekannt')
      .then(setEnvironment)
  }, [])

  if (environment === null || environment === 'production') return null

  return (
    <aside aria-label="Umgebung" style={{ background: '#7a1f00', color: '#fff', padding: '0.5rem', textAlign: 'center', fontWeight: 700 }}>
      Testumgebung. Nur erfundene Daten eingeben.
    </aside>
  )
}
