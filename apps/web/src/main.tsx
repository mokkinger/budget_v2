import { APP_NAME } from '@budget/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main>
      <h1>{APP_NAME}</h1>
      <p>Hier ist noch nichts.</p>
    </main>
  </StrictMode>,
)
