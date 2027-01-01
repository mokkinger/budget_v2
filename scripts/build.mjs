// Bau aus Linear (.github/workflows/build.yml). Läuft immer in der Fassung von main.
//   node scripts/build.mjs pruefen          Ticket prüfen, Auftrag schreiben, "In Progress"
//   node scripts/build.mjs veroeffentlichen Änderung prüfen, Branch und Pull Request anlegen
//   node scripts/build.mjs abbrechen        Grund ins Ticket schreiben, zurück auf "Todo"
// Keiner dieser Schritte führt Code aus der Änderung aus und keiner hat ein Modell.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { branchName, defuse, forbidden, gate } from './build-gate.mjs'

const STATE = {
  goodToBuild: '4797b527-bd30-4f59-857a-737196f1409a',
  todo: '43748938-0efa-4485-83fe-22087c55c040',
  inProgress: 'ce3a84e4-e874-46c1-86f2-c46d5bb54e23',
  inReview: '0c5d98eb-4667-4cdf-bc95-1fc5e8541b90',
}
const PROJECT = '3fa059c2-0eb6-4f44-b4da-adced07e8d90'
const { ISSUE, RUN_URL, REPO, GH_TOKEN, LINEAR_API_KEY } = process.env

async function linear(query, variables) {
  const res = await fetch('https://api.linear.app/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: LINEAR_API_KEY },
    body: JSON.stringify({ query, variables }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.errors) throw new Error(`Linear ${res.status}: ${data.errors?.[0]?.message ?? ''}`)
  return data.data
}

const readIssue = async () =>
  (
    await linear(
      `query($id: String!) { issue(id: $id) {
        id identifier title description
        state { id } project { id } labels { nodes { name } }
        inverseRelations { nodes { type issue { identifier state { type } } } }
      } }`,
      { id: ISSUE },
    )
  ).issue

const setState = (id, stateId) =>
  linear('mutation($id: String!, $s: String!) { issueUpdate(id: $id, input: { stateId: $s }) { success } }', {
    id,
    s: stateId,
  })

const comment = (id, body) =>
  linear('mutation($id: String!, $b: String!) { commentCreate(input: { issueId: $id, body: $b }) { success } }', {
    id,
    b: body,
  })

const output = (key, value) => appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`)

const summary = () =>
  existsSync('ergebnis/zusammenfassung.md') ? readFileSync('ergebnis/zusammenfassung.md', 'utf8').trim() : ''

async function check() {
  const issue = await readIssue()
  const result = gate(issue, { stateId: STATE.goodToBuild, projectId: PROJECT })
  if (result.ignore) return console.log(result.ignore)
  if (result.refuse) {
    await comment(issue.id, `Nicht gebaut: ${result.refuse}`)
    await setState(issue.id, STATE.todo)
    return console.log(result.refuse)
  }
  mkdirSync('auftrag', { recursive: true })
  writeFileSync('auftrag/ticket.md', `# ${issue.identifier}: ${issue.title}\n\n${issue.description ?? ''}\n`)
  await setState(issue.id, STATE.inProgress)
  output('go', 'true')
  output('id', issue.id)
  output('branch', branchName(issue.identifier, issue.title))
}

async function publish() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
  const patch = 'ergebnis/aenderung.patch'
  if (!existsSync(patch) || !readFileSync(patch).length) throw new Error('Der Bauer hat nichts geändert.')
  git('apply', '--index', '--whitespace=nowarn', patch)

  const paths = git('diff', '--cached', '--name-only', '--no-renames', '-z').split('\0').filter(Boolean)
  const blocked = forbidden(paths)
  if (blocked.length) throw new Error(`Änderung an geschützten Dateien: ${blocked.join(', ')}`)
  if (/^:\d+ 1(2|6)0000 /m.test(git('diff', '--cached', '--raw'))) throw new Error('Verknüpfungen sind nicht erlaubt.')

  const issue = await readIssue()
  const api = async (path, body) => {
    const res = await fetch(`https://api.github.com/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json' },
      body: body && JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`GitHub ${res.status} bei ${path}`)
    return res.json()
  }
  const bot = `${process.env.APP_SLUG}[bot]`
  const { id } = await api(`users/${encodeURIComponent(bot)}`)
  const branch = process.env.BRANCH
  const title = `${issue.identifier}: ${issue.title.replace(/@(?=\w)/g, '')}`
  git('config', 'user.name', bot)
  git('config', 'user.email', `${id}+${bot}@users.noreply.github.com`)
  git('checkout', '-b', branch)
  git('commit', '-m', title)
  // Der Schlüssel geht über die Umgebung an git, nicht über die Befehlszeile.
  execFileSync('git', ['push', `https://github.com/${REPO}.git`, branch], {
    stdio: 'inherit',
    env: {
      ...process.env,
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
      GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${GH_TOKEN}`).toString('base64')}`,
    },
  })
  const pr = await api(`repos/${REPO}/pulls`, {
    title,
    head: branch,
    base: 'main',
    body: `Automatisch gebaut von Claude. [Lauf](${RUN_URL})\n\n${defuse(summary())}`,
  })
  await comment(issue.id, `Gebaut: ${pr.html_url}\n\nJetzt laufen CI und Review. Mergen tust du.`)
  await setState(issue.id, STATE.inReview)
}

async function abort() {
  const reason = summary()
  await comment(ISSUE, `Bau abgebrochen. [Lauf](${RUN_URL})${reason ? `\n\n${reason.slice(0, 4000)}` : ''}`)
  await setState(ISSUE, STATE.todo)
}

const step = { pruefen: check, veroeffentlichen: publish, abbrechen: abort }[process.argv[2]]
if (!/^([0-9a-f-]{36}|ERL-\d+)$/i.test(ISSUE ?? '')) throw new Error('Ungültige Ticket-Kennung')
step().catch((e) => {
  console.error(e.message)
  // Für den Schritt "abbrechen", damit der Grund im Ticket landet.
  mkdirSync('ergebnis', { recursive: true })
  appendFileSync('ergebnis/zusammenfassung.md', `\n\n${e.message}`)
  process.exit(1)
})
