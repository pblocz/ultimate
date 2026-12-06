import { chmod, mkdir, readFile, realpath, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { fetchNow, upstreamState } from '../state.ts'

/** What the stub `git` answers in one folder; a missing field is the command failing with Git's own sentence. */
type Repo = {
  toplevel?: string
  branch?: string
  upstream?: string
  remote?: string
  /** `ahead\tbehind`, as `git rev-list --left-right --count` prints it. */
  counts?: string
  /** Why `git fetch` fails in this folder; without it a fetch succeeds and writes FETCH_HEAD. */
  fetchError?: string
}

type Attempt = { at: number; error?: string; running?: Promise<void> }

let home: string
let bin: string
let state: string
let head: string
let log: string
/** What this process remembers, as `host.resource` keeps it across calls. */
let resources: Map<string, unknown>

/** The git command line a call logged, its arguments joined: `rev-list --left-right --count HEAD...@{upstream}`. */
const command = (args: string[]) => args.join(' ')

/**
 * A `git` standing in for the real one: it logs each call and answers from the scenario file, so the test can name
 * every command the code runs and decide what each folder is. Built after the paths are known.
 */
const stub = () => `#!${process.execPath}
const fs = require('node:fs')
const args = process.argv.slice(2)
const cwd = process.cwd()
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ cwd, args }) + '\\n')
const scenario = JSON.parse(fs.readFileSync(${JSON.stringify(state)}, 'utf8'))
const repo = scenario.repos[cwd] ?? {}
const fail = (message) => {
  process.stderr.write(message + '\\n')
  process.exit(1)
}
const command = args.join(' ')
if (command.startsWith('fetch --quiet ')) {
  if (repo.fetchError) fail(repo.fetchError)
  fs.writeFileSync(${JSON.stringify(head)}, 'stub fetch\\n')
} else if (command === 'rev-parse --show-toplevel') {
  if (repo.toplevel) console.log(repo.toplevel)
  else fail('fatal: not a git repository (or any of the parent directories): .git')
} else if (command === 'symbolic-ref -q --short HEAD') {
  if (repo.branch) console.log(repo.branch)
  else fail('fatal: ref HEAD is not a symbolic ref')
} else if (command === 'rev-parse --abbrev-ref --symbolic-full-name @{upstream}') {
  if (repo.upstream) console.log(repo.upstream)
  else fail("fatal: no upstream configured for branch '" + (repo.branch ?? 'main') + "'")
} else if (command.startsWith('config --get branch.')) {
  if (repo.remote) console.log(repo.remote)
  else fail('error: key does not contain a section: branch')
} else if (command === 'rev-list --left-right --count HEAD...@{upstream}') {
  console.log(repo.counts ?? '0\\t0')
} else if (command === 'rev-parse --git-path FETCH_HEAD') {
  console.log(${JSON.stringify(head)})
} else {
  fail('unknown command: ' + command)
}
`

/** Give the stub these answers, in a folder per repository named after it. */
async function scenario(repos: Record<string, Repo>) {
  const folders = Object.fromEntries(Object.keys(repos).map((name) => [name, join(home, name)]))
  for (const folder of Object.values(folders)) await mkdir(folder, { recursive: true })
  await writeFile(
    state,
    JSON.stringify({
      repos: Object.fromEntries(
        Object.entries(repos).map(([name, repo]) => [
          folders[name],
          { toplevel: folders[name], ...repo },
        ]),
      ),
    }),
  )
  return folders
}

/**
 * A host that tracks `folders` and remembers resources for the whole test, as the server does for the life of its
 * process. `projectRoot` is `root`, which no scenario names, so it is not a repository.
 */
function host(root: string, folders: string[], projects: Map<string, unknown> = resources) {
  return {
    projectRoot: root,
    projectSettings: async () => ({ trackedRepos: folders }),
    notice: (message: string) => notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!projects.has(key)) projects.set(key, create())
      return projects.get(key) as T
    },
  }
}

let notices: string[] = []

/** Every call the stub saw, oldest first. */
async function calls() {
  const text = await readFile(log, 'utf8').catch(() => '')
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { cwd: string; args: string[] })
}

const fetches = async (cwd: string) =>
  (await calls()).filter((call) => call.cwd === cwd && call.args[0] === 'fetch')

/** The fetch this process started for `path`, settled: `state` answers without waiting for it. */
async function settled(path: string) {
  const attempts = resources.get('project-git.upstream') as Map<string, Attempt> | undefined
  await attempts?.get(path)?.running
}

beforeEach(async () => {
  home = await realpath(await temp('ultimate-git-state-'))
  bin = join(home, 'bin')
  state = join(home, 'scenario.json')
  head = join(home, 'FETCH_HEAD')
  log = join(home, 'calls.jsonl')
  resources = new Map()
  notices = []
  await mkdir(bin)
  await writeFile(join(bin, 'git'), stub())
  await chmod(join(bin, 'git'), 0o755)
  vi.stubEnv('PATH', bin)
})
afterEach(async () => {
  vi.unstubAllEnvs()
  await removeTemp(home)
})

it('reads a tracked branch with six commands and never scans the working tree', async () => {
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'main',
        upstream: 'origin/main',
        remote: 'origin',
        counts: '2\t1',
      },
    }),
  )
  await writeFile(head, 'fetched\n')
  const project = join(home, 'project')

  const answer = await upstreamState(host(project, [tracked]))

  expect(answer.repos).toEqual([
    {
      name: 'tracked',
      path: tracked,
      branch: 'main',
      upstream: 'origin/main',
      ahead: 2,
      behind: 1,
      fetchedAt: expect.any(Number),
    },
  ])
  expect((await calls()).map((call) => command(call.args))).toEqual([
    'rev-parse --show-toplevel',
    'symbolic-ref -q --short HEAD',
    'rev-parse --abbrev-ref --symbolic-full-name @{upstream}',
    'config --get branch.main.remote',
    'rev-list --left-right --count HEAD...@{upstream}',
    'rev-parse --git-path FETCH_HEAD',
  ])
})

it('names the reason a repository carries no count', async () => {
  const folders = await scenario({
    detached: { branch: '', counts: '0\t0' },
    untracked: { branch: 'main', upstream: '', remote: '' },
    local: { branch: 'main', upstream: 'main', remote: '.', counts: '1\t0' },
    outside: { toplevel: '' },
  })
  const project = join(home, 'elsewhere')
  const answer = await upstreamState(
    host(project, [folders.detached, folders.untracked, folders.local, folders.outside]),
  )

  expect(answer.repos.map((repo) => repo.note)).toEqual([
    'detached',
    'no upstream',
    'tracks the local branch main',
    'not a Git repository',
  ])
  expect(answer.repos.every((repo) => repo.ahead === undefined)).toBe(true)
  expect(notices).toEqual([])
})

it('fetches only when the gate is older than five minutes, one fetch at a time', async () => {
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'main',
        upstream: 'origin/main',
        remote: 'origin',
        counts: '0\t0',
      },
    }),
  )
  const app = host(join(home, 'project'), [tracked])

  // A FETCH_HEAD another tool wrote just now holds the gate closed.
  await writeFile(head, 'fetched\n')
  await upstreamState(app)
  await settled(tracked)
  expect(await fetches(tracked)).toHaveLength(0)

  // The same file, ten minutes old, is due.
  const old = new Date(Date.now() - 10 * 60_000)
  await utimes(head, old, old)
  await upstreamState(app)
  await settled(tracked)
  expect(await fetches(tracked)).toHaveLength(1)
})

it('joins a fetch that is already running instead of starting a second', async () => {
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'main',
        upstream: 'origin/main',
        remote: 'origin',
        counts: '0\t0',
      },
    }),
  )
  const app = host(join(home, 'project'), [tracked])

  await Promise.all([upstreamState(app), upstreamState(app)])
  await settled(tracked)

  expect(await fetches(tracked)).toHaveLength(1)
})

it('waits five minutes after a failed fetch, and shows its reason without the age', async () => {
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'main',
        upstream: 'origin/main',
        remote: 'origin',
        counts: '2\t3',
        fetchError: 'fatal: could not read from remote repository.',
      },
    }),
  )
  const app = host(join(home, 'project'), [tracked])

  await upstreamState(app)
  await settled(tracked)
  const failed = await upstreamState(app)

  expect(await fetches(tracked)).toHaveLength(1)
  expect(failed.repos[0]).toMatchObject({
    ahead: 2,
    behind: 3,
    error: 'could not read from remote repository.',
  })
  expect(failed.repos[0].fetchedAt).toBeUndefined()
  expect(notices).toEqual([])
})

it('fetch now fetches every countable repository whatever the gate says', async () => {
  const folders = await scenario({
    one: { branch: 'main', upstream: 'origin/main', remote: 'origin', counts: '1\t0' },
    two: { branch: 'main', upstream: 'upstream/main', remote: 'upstream', counts: '0\t2' },
    bare: { branch: 'main', upstream: '', remote: '' },
  })
  const app = host(join(home, 'project'), [folders.one, folders.two, folders.bare])
  await writeFile(head, 'fetched\n')

  const answer = await fetchNow(app)

  expect(await fetches(folders.one)).toHaveLength(1)
  expect(await fetches(folders.two)).toHaveLength(1)
  expect(await fetches(folders.bare)).toHaveLength(0)
  expect(answer.repos.map((repo) => [repo.ahead, repo.behind])).toEqual([
    [1, 0],
    [0, 2],
    [undefined, undefined],
  ])
})
