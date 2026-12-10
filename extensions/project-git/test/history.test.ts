import { chmod, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { readHistory } from '../history.ts'

/** What the stub `git` answers in one folder; a missing field is the command failing with Git's own sentence. */
type Repo = {
  toplevel?: string
  /** The sha HEAD resolves to; `''` is a repository with no commit yet. */
  head?: string
  branch?: string
  upstream?: string
  remote?: string
  /** What `rev-list <ref> --not <other>` prints, per ref: the commits that only that ref has. */
  only?: Record<string, string[]>
  /** What `log` prints for a ref: one line per commit, its fields separated by the ASCII unit separator. */
  logs?: Record<string, string[]>
}

let home: string
let bin: string
let state: string
let log: string

/** The git command line a call logged, its arguments joined: `rev-list HEAD --not @{upstream}`. */
const command = (args: string[]) => args.join(' ')

/** The format the reader asks `git log` for, so a test names the fields it reads. */
const FORMAT = '--format=%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%s'

/**
 * A `git` standing in for the real one: it logs each call and answers from the scenario file, so a test names every
 * command the code runs and decides what each folder is. Built after the paths are known.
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
if (command === 'rev-parse --show-toplevel') {
  if (repo.toplevel) console.log(repo.toplevel)
  else fail('fatal: not a git repository (or any of the parent directories): .git')
} else if (command === 'rev-parse --verify --quiet HEAD') {
  if (repo.head === '') fail('fatal: Needed a single revision')
  else console.log(repo.head ?? '')
} else if (command === 'symbolic-ref -q --short HEAD') {
  if (repo.branch) console.log(repo.branch)
  else fail('fatal: ref HEAD is not a symbolic ref')
} else if (command === 'rev-parse --abbrev-ref --symbolic-full-name @{upstream}') {
  if (repo.upstream) console.log(repo.upstream)
  else fail("fatal: no upstream configured for branch '" + (repo.branch ?? 'main') + "'")
} else if (command.startsWith('config --get branch.')) {
  if (repo.remote) console.log(repo.remote)
  else fail('error: key does not contain a section: branch')
} else if (args[0] === 'rev-list') {
  for (const sha of repo.only?.[args[1]] ?? []) console.log(sha)
} else if (args[0] === 'log') {
  const lines = repo.logs?.[args[args.length - 1]]
  if (!lines) fail("fatal: ambiguous argument '" + args[args.length - 1] + "'")
  const most = args.find((arg) => arg.startsWith('--max-count='))
  const limit = most ? Number(most.slice('--max-count='.length)) : lines.length
  for (const line of lines.slice(0, limit)) console.log(line)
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
          { toplevel: folders[name], head: 'f'.repeat(40), ...repo },
        ]),
      ),
    }),
  )
  return folders
}

/** A host that tracks `folders`; `projectRoot` is a folder no scenario names, so it is not a repository. */
function host(root: string, folders: string[]) {
  const resources = new Map<string, unknown>()
  return {
    projectRoot: root,
    projectSettings: async () => ({ trackedRepos: folders }),
    notice: () => {},
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost
}

/** Every call the stub saw, oldest first. */
async function calls() {
  const text = await readFile(log, 'utf8').catch(() => '')
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { cwd: string; args: string[] })
}

/** One commit of a `log` line, as the reader parses it. */
const line = (
  sha: string,
  parents: string,
  subject: string,
  author = 'Pablo Cabeza',
  email = 'pablo@example.test',
  date = '2026-12-08T10:31:00+01:00',
) => [sha, sha.slice(0, 7), parents, author, email, date, subject].join('\u001f')

beforeEach(async () => {
  home = await realpath(await temp('ultimate-git-history-'))
  bin = join(home, 'bin')
  state = join(home, 'scenario.json')
  log = join(home, 'calls.jsonl')
  await mkdir(bin)
  await writeFile(join(bin, 'git'), stub())
  await chmod(join(bin, 'git'), 0o755)
  vi.stubEnv('PATH', bin)
})
afterEach(async () => {
  vi.unstubAllEnvs()
  await removeTemp(home)
})

it('lists the commits of the branch and marks the three that the upstream lacks', async () => {
  const ahead = ['1'.repeat(40), '2'.repeat(40), '3'.repeat(40)]
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'ulti-agent-main',
        upstream: 'origin/ulti-agent-main',
        remote: 'origin',
        only: { HEAD: ahead },
        logs: {
          HEAD: [
            line(ahead[0], 'shared', 'Add the Git panel'),
            line(ahead[1], 'shared', 'Read the commit log'),
            line(ahead[2], 'shared', 'Open the panel from the chip'),
            line('shared', '', 'An older commit'),
          ],
        },
      },
    }),
  )

  const answer = await readHistory(host(join(home, 'project'), [tracked]), { side: 'local' })

  expect(answer).toMatchObject({
    path: tracked,
    branch: 'ulti-agent-main',
    upstream: 'origin/ulti-agent-main',
    ref: 'ulti-agent-main',
    ahead: 3,
    more: false,
    page: 50,
  })
  expect(answer.commits.map((commit) => [commit.subject, commit.unshared])).toEqual([
    ['Add the Git panel', true],
    ['Read the commit log', true],
    ['Open the panel from the chip', true],
    ['An older commit', false],
  ])
  expect(answer.commits[0]).toMatchObject({
    short: '1111111',
    parents: ['shared'],
    author: 'Pablo Cabeza',
    email: 'pablo@example.test',
    date: '2026-12-08T10:31:00+01:00',
  })
  // Every command the reader runs, in order: it reads refs and the log, and it never fetches, writes or checks out.
  expect((await calls()).map((call) => command(call.args))).toEqual([
    'rev-parse --show-toplevel',
    'rev-parse --verify --quiet HEAD',
    'symbolic-ref -q --short HEAD',
    'rev-parse --abbrev-ref --symbolic-full-name @{upstream}',
    'config --get branch.ulti-agent-main.remote',
    'rev-list HEAD --not @{upstream}',
    `log --max-count=50 --topo-order ${FORMAT} HEAD`,
  ])
})

it('lists the upstream commits and marks the two that the branch lacks', async () => {
  const behind = ['d'.repeat(40), 'e'.repeat(40)]
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'main',
        upstream: 'origin/main',
        remote: 'origin',
        only: { '@{upstream}': behind },
        logs: {
          '@{upstream}': [
            line(behind[0], 'shared', 'Ledger: create ULT-70'),
            line(behind[1], 'shared', 'Ledger: edit ULT-34.7'),
            line('shared', '', 'An older commit'),
          ],
        },
      },
    }),
  )

  const answer = await readHistory(host(join(home, 'project'), [tracked]), { side: 'remote' })

  expect(answer).toMatchObject({ ref: 'origin/main', behind: 2 })
  expect(answer.ahead).toBeUndefined()
  expect(answer.commits.map((commit) => commit.unshared)).toEqual([true, true, false])
  expect(
    (await calls())
      .map((call) => command(call.args))
      .filter((one) => one.startsWith('rev-list') || one.startsWith('log')),
  ).toEqual([
    'rev-list @{upstream} --not HEAD',
    `log --max-count=50 --topo-order ${FORMAT} @{upstream}`,
  ])
})

it('reads the next 50 commits without a gap and without a repeated sha', async () => {
  const shas = Array.from({ length: 120 }, (_, index) => `${index}`.padStart(40, 'a'))
  const [tracked] = Object.values(
    await scenario({
      tracked: {
        branch: 'main',
        upstream: 'origin/main',
        remote: 'origin',
        logs: { HEAD: shas.map((sha, index) => line(sha, 'x', `Commit ${index}`)) },
      },
    }),
  )
  const root = host(join(home, 'project'), [tracked])

  const first = await readHistory(root, { side: 'local' })
  const second = await readHistory(root, { side: 'local', count: first.page + 50 })

  expect(first.commits).toHaveLength(50)
  expect(first.more).toBe(true)
  expect(second.commits).toHaveLength(100)
  // One page is 50 commits however many the panel already shows, so each Load more adds the same 50.
  expect(first.page).toBe(50)
  expect(second.page).toBe(50)
  expect(second.commits.slice(0, 50)).toEqual(first.commits)
  expect(new Set(second.commits.map((commit) => commit.sha)).size).toBe(100)
  expect(
    (await calls()).map((call) => command(call.args)).filter((one) => one.startsWith('log')),
  ).toEqual([
    `log --max-count=50 --topo-order ${FORMAT} HEAD`,
    `log --max-count=100 --topo-order ${FORMAT} HEAD`,
  ])
})

it('names the reason that nothing can be listed at all', async () => {
  const folders = await scenario({
    outside: { toplevel: '' },
    empty: { head: '', branch: 'main' },
  })
  const project = host(join(home, 'project'), [])

  expect(await readHistory(project, { side: 'local' })).toMatchObject({
    repos: [],
    empty: 'no-tracked',
    commits: [],
    more: false,
  })

  const outside = host(join(home, 'project'), [folders.outside])
  expect(await readHistory(outside, { side: 'local' })).toMatchObject({
    path: folders.outside,
    repos: [{ path: folders.outside }],
    empty: 'not-a-repository',
  })

  const empty = host(join(home, 'project'), [folders.empty])
  expect(await readHistory(empty, { side: 'local' })).toMatchObject({
    path: folders.empty,
    empty: 'no-commits',
  })
})

it('keeps the Local list of a branch that has nothing to compare with, and names the reason on Remote', async () => {
  const folders = await scenario({
    detached: { branch: '', logs: { HEAD: [line('c'.repeat(40), '', 'A commit')] } },
    loose: { branch: 'main', upstream: '', logs: { HEAD: [line('c'.repeat(40), '', 'A commit')] } },
    local: {
      branch: 'main',
      upstream: 'main',
      remote: '.',
      logs: { HEAD: [line('c'.repeat(40), '', 'A commit')] },
    },
  })
  const root = host(join(home, 'project'), [folders.detached, folders.loose, folders.local])

  const detached = await readHistory(root, { side: 'local', path: folders.detached })
  expect(detached).toMatchObject({ ref: 'HEAD', commits: [{ subject: 'A commit' }] })
  expect(detached.commits[0]?.unshared).toBeUndefined()
  expect(await readHistory(root, { side: 'remote', path: folders.detached })).toMatchObject({
    note: 'HEAD is detached, so there is no upstream branch to compare.',
    commits: [],
  })

  const loose = await readHistory(root, { side: 'local', path: folders.loose })
  expect(loose).toMatchObject({ ref: 'main', commits: [{ subject: 'A commit' }] })
  expect(await readHistory(root, { side: 'remote', path: folders.loose })).toMatchObject({
    note: 'The branch main tracks no upstream branch, so there is nothing to compare.',
    commits: [],
  })

  expect(await readHistory(root, { side: 'local', path: folders.local })).toMatchObject({
    ref: 'main',
    upstream: 'main',
    commits: [{ subject: 'A commit' }],
  })
  expect(await readHistory(root, { side: 'remote', path: folders.local })).toMatchObject({
    note: 'The branch main tracks the local branch main, so there is no remote to compare.',
    commits: [],
  })
})

it('lists the tracked repositories, and reads the first one when the panel names none', async () => {
  const folders = await scenario({
    one: { branch: 'main', upstream: '', logs: { HEAD: [line('c'.repeat(40), '', 'First')] } },
    two: { branch: 'main', upstream: '', logs: { HEAD: [line('d'.repeat(40), '', 'Second')] } },
  })
  const root = host(join(home, 'project'), [folders.one, folders.two])

  const answer = await readHistory(root, { side: 'local' })

  expect(answer.repos).toEqual([
    { name: 'one', path: folders.one },
    { name: 'two', path: folders.two },
  ])
  expect(answer.path).toBe(folders.one)
  expect(answer.commits[0]?.subject).toBe('First')
  expect((await readHistory(root, { side: 'local', path: folders.two })).commits[0]?.subject).toBe(
    'Second',
  )
})
