import { APP_NAME } from '@budget/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { EnvironmentBanner } from './EnvironmentBanner'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EnvironmentBanner />
    <main>
      <h1>{APP_NAME}</h1>
      <p>Hier ist noch nichts.</p>
      <p>
        <a href="https://github.com/mokkinger/budget_v2">Quellcode auf GitHub</a>
      </p>
    </main>
  </StrictMode>,
)
