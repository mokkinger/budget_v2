import { describe, expect, it } from 'vitest'
import { branchName, defuse, forbidden, gate } from './build-gate.mjs'

const want = { stateId: 'gut', projectId: 'budget' }
const issue = (extra = {}) => ({
  project: { id: 'budget' },
  state: { id: 'gut' },
  labels: { nodes: [] },
  inverseRelations: { nodes: [] },
  ...extra,
})
const blocker = (type) => ({ type: 'blocks', issue: { identifier: 'ERL-1', state: { type } } })

describe('gate', () => {
  it('baut ein freies Ticket auf Good to build', () => expect(gate(issue(), want)).toEqual({ build: true }))
  it('ignoriert andere Projekte', () => expect(gate(issue({ project: null }), want).ignore).toBeTruthy())
  it('ignoriert andere Status', () => expect(gate(issue({ state: { id: 'todo' } }), want).ignore).toBeTruthy())
  it('baut kein blockiertes Ticket', () =>
    expect(gate(issue({ inverseRelations: { nodes: [blocker('started')] } }), want).refuse).toContain('ERL-1'))
  it('erledigte Blocker zählen nicht', () =>
    expect(gate(issue({ inverseRelations: { nodes: [blocker('completed')] } }), want)).toEqual({ build: true }))
  it('lehnt Gemini als Bauer noch ab', () =>
    expect(gate(issue({ labels: { nodes: [{ name: 'bauen:gemini' }] } }), want).refuse).toBeTruthy())
})

describe('Veröffentlichen', () => {
  it('schützt Pipeline und Regeln', () =>
    expect(
      forbidden(['.github/workflows/ci.yml', 'scripts/smoke.sh', 'apps/web/CLAUDE.md', 'apps/web/src/App.tsx']),
    ).toEqual(['.github/workflows/ci.yml', 'scripts/smoke.sh', 'apps/web/CLAUDE.md']))
  it('bildet einen Branchnamen', () =>
    expect(branchName('ERL-7', 'Über die Bank: CSV lesen!')).toBe('feat/ERL-7-ueber-die-bank-csv-lesen'))
  it('entschärft Erwähnungen und Ticketnummern', () => {
    expect(defuse('@mokkinger closes ERL-5')).not.toMatch(/@m|ERL-5/)
  })
})
