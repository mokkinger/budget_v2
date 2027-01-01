// Regeln für den Bau aus Linear, ohne Netz und damit testbar. Genutzt von scripts/build.mjs.

const CLOSED = ['completed', 'canceled', 'duplicate']

// Darf dieses Ticket gebaut werden? "ignorieren" heisst: nichts tun und nichts melden.
export function gate(issue, { stateId, projectId }) {
  if (issue.project?.id !== projectId) return { ignore: 'Anderes Projekt' }
  if (issue.state?.id !== stateId) return { ignore: 'Steht nicht auf "Good to build"' }
  const blockers = (issue.inverseRelations?.nodes ?? [])
    .filter((r) => r.type === 'blocks' && !CLOSED.includes(r.issue.state.type))
    .map((r) => r.issue.identifier)
  if (blockers.length) return { refuse: `Blockiert durch ${blockers.join(', ')}.` }
  if (issue.labels?.nodes.some((l) => l.name === 'bauen:gemini'))
    return { refuse: 'Gemini kann noch nicht automatisch bauen. Label "bauen:gemini" entfernen, dann baut Claude.' }
  return { build: true }
}

export function branchName(identifier, title) {
  const slug = title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '')
  return `feat/${identifier}-${slug || 'bau'}`
}

// Was kein Agent ändern darf: Pipeline und Regeln. Das gibt nur der Maintainer selbst in Auftrag.
const PROTECTED = /^(\.github\/|scripts\/)|(^|\/)(AGENTS\.md|CLAUDE\.md|GEMINI\.md|REVIEW\.md|CODEOWNERS)$/i

export const forbidden = (paths) => paths.filter((p) => PROTECTED.test(p))

// Text eines Modells in einem öffentlichen Pull Request: niemanden benachrichtigen, keine fremden Tickets verknüpfen.
export const defuse = (text) =>
  text.slice(0, 4000).replace(/@(?=\w)/g, '@\u200b').replace(/\b(ERL)-(?=\d)/gi, '$1\u200b-')
