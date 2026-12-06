import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, removeTemp, temp } from '@ultimate/test/helpers.ts'
import { actions } from '../../server.ts'

const run = promisify(execFile)

/** Where the host's actions get their context: the test supplies the host and nothing else. */
type Context = Parameters<typeof actions.state>[1]

/** One repository's fetch record, as `state.ts` keeps it in the host's resources. */
type Attempt = { at: number; error?: string; running?: Promise<void> }

let root: string

/** Run Git in `cwd` and return its trimmed stdout. */
const git = async (cwd: string, ...args: string[]) =>
  (await run('git', args, { cwd })).stdout.trim()

/** `main` as the default branch of every repository this file creates, bare or not. */
const init = async (folder: string, bare = false) => {
  const args = ['-c', 'init.defaultBranch=main', 'init', '-q']
  if (bare) args.push('--bare')
  await git(root, ...args, folder)
}
/** Commit in `folder` with a Git identity, since the temporary folder has no user configuration. */
const commit = async (folder: string, message: string) => {
  await git(folder, 'config', 'user.name', 'Chip Test')
  await git(folder, 'config', 'user.email', 'chip@example.test')
  await git(folder, 'commit', '-q', '--allow-empty', '-m', message)
}
/** Write `content` to `name` in `folder` and commit that change. */
const commitFile = async (folder: string, name: string, content: string, message: string) => {
  await writeFile(join(folder, name), content)
  await git(folder, 'add', name)
  await commit(folder, message)
}
const counts = async (folder: string) =>
  git(folder, 'rev-list', '--left-right', '--count', 'HEAD...@{upstream}')
const head = async (folder: string) => git(folder, 'rev-parse', 'HEAD')
/** Where the origin's own `main` is, read from the bare repository and not from a clone's refs. */
const originTip = async (origin: string) => git(origin, 'rev-parse', 'main')

/**
 * A host whose project settings track `repos`, with nothing implemented: `want` answers nothing, so a sync runs without
 * the workspaces and subagents that an agent on a failed pull needs.
 */
async function fixture(repos: string[]) {
  const project = join(root, 'project')
  // The project folder holds no repository, so only the entries of `trackedRepos` are read.
  await mkdir(project)
  const notices: string[] = []
  const resources = new Map<string, unknown>()
  const host = {
    ...apis(),
    projectRoot: project,
    projectSettings: async () => ({ trackedRepos: repos }),
    notice: (message: string) => notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost

  /** The records `state.ts` keeps of this host's last fetch per repository. */
  const attempts = () => resources.get('project-git.upstream') as Map<string, Attempt> | undefined
  /** Wait for a fetch that an earlier call started and did not wait for. */
  const settled = async () => {
    const running = [...(attempts()?.values() ?? [])].flatMap((one) =>
      one.running ? [one.running] : [],
    )
    await Promise.all(running)
  }
  return { host, notices, attempts, settled }
}

beforeEach(async () => {
  root = await realpath(await temp('ultimate-git-chip-'))
})
afterEach(async () => {
  await removeTemp(root)
})

it('reads the clones from their refs, then one fetch shows the new commit and writes nothing else', async () => {
  const origin = join(root, 'origin.git')
  const third = join(root, 'third-checkout')
  const cloneA = join(root, 'clone-a')
  const cloneB = join(root, 'clone-b')
  const { host, notices, settled } = await fixture([cloneA, cloneB])

  // 1. A bare origin, its first commit, and two clones of it on `main` with the origin as upstream.
  await init(origin, true)
  await init(third)
  await commit(third, 'base')
  await git(third, 'remote', 'add', 'origin', origin)
  await git(third, 'push', '-q', '-u', 'origin', 'main')
  await git(root, 'clone', '-q', origin, cloneA)
  await git(root, 'clone', '-q', origin, cloneB)

  // 2. On a fresh state both clones are level with the origin, read from their own refs.
  const first = await actions.state(null, { host } as Context)
  expect(first.repos.map((one) => basename(one.path))).toEqual(['clone-a', 'clone-b'])
  expect(first.repos).toEqual([
    expect.objectContaining({
      name: 'clone-a',
      path: cloneA,
      branch: 'main',
      upstream: 'origin/main',
      ahead: 0,
      behind: 0,
    }),
    expect.objectContaining({
      name: 'clone-b',
      path: cloneB,
      branch: 'main',
      upstream: 'origin/main',
      ahead: 0,
      behind: 0,
    }),
  ])
  // `state` does not wait for the fetches it starts: let them end before the origin gains a commit, so the readings
  // below can only differ because of the fetch that `fetch` runs.
  await settled()

  // 3. The origin gains a commit that both clones lack: clone A keeps a commit of its own, unpushed, and the third
  // checkout pushes one commit. A push from A would also update A's own `origin/main`, so A could not be behind.
  await commit(cloneA, 'from clone A')
  await commit(third, 'from the third checkout')
  await git(third, 'push', '-q', 'origin', 'main')

  // 4. `state` answers from the refs, so the clones still show what they read before their fetch ran.
  const second = await actions.state(null, { host } as Context)
  expect(second.repos.map((one) => one.behind)).toEqual([0, 0])
  // A holds its own new commit, which the refs it reads do not know: that is the only count that moved.
  expect(second.repos.map((one) => one.ahead)).toEqual([1, 0])

  const heads = [await head(cloneA), await head(cloneB)]
  const thirdCounts = [await counts(cloneA), await counts(cloneB)]

  // 5. One fetch serves both clones, and the next reading holds the commit that only the origin had.
  const fetched = await actions.fetch(null, { host } as Context)
  expect(fetched.repos.map((one) => one.behind)).toEqual([1, 1])
  // Clone A's own commit is the difference: it is ahead of the upstream it can now see, and clone B is not.
  expect(fetched.repos.map((one) => one.ahead)).toEqual([1, 0])
  for (const reading of fetched.repos) {
    expect(reading.error).toBeUndefined()
    expect(typeof reading.fetchedAt).toBe('number')
  }
  // Git itself agrees with the reading.
  expect(await counts(cloneA)).toBe('1\t1')
  expect(await counts(cloneB)).toBe('0\t1')

  // 6. The fetch is the only write: no working tree change, no moved `HEAD`, still on its own branch.
  expect([await head(cloneA), await head(cloneB)]).toEqual(heads)
  expect(thirdCounts).toEqual(['1\t0', '0\t0'])
  for (const clone of [cloneA, cloneB]) {
    expect(await git(clone, 'status', '--porcelain')).toBe('')
    expect(await git(clone, 'symbolic-ref', '--short', 'HEAD')).toBe('main')
    expect(
      await git(clone, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'),
    ).toBe('origin/main')
  }
  expect(notices).toEqual([])
})

it('fast-forwards a behind clone and pushes an ahead one, and the row then reads in sync', async () => {
  const origin = join(root, 'origin.git')
  const third = join(root, 'third-checkout')
  const cloneA = join(root, 'clone-a')
  const cloneB = join(root, 'clone-b')
  const { host, notices, settled } = await fixture([cloneA, cloneB])

  // 1. A bare origin with one file, and two clones of it on `main` with the origin as upstream.
  await init(origin, true)
  await init(third)
  await commitFile(third, 'file.txt', 'base\n', 'base')
  await git(third, 'remote', 'add', 'origin', origin)
  await git(third, 'push', '-q', '-u', 'origin', 'main')
  await git(root, 'clone', '-q', origin, cloneA)
  await git(root, 'clone', '-q', origin, cloneB)

  // 2. The origin gains a commit: the chip's own fetch shows both clones behind it.
  await commitFile(third, 'file.txt', 'second\n', 'second')
  await git(third, 'push', '-q', 'origin', 'main')
  const tip = await originTip(origin)
  const fetched = await actions.fetch(null, { host } as Context)
  expect(fetched.repos.map((one) => one.behind)).toEqual([1, 1])
  expect(fetched.repos.map((one) => one.ahead)).toEqual([0, 0])
  await settled()

  // 3. A sync of one behind clone fast-forwards it: `HEAD` is the origin's tip, and the row then reads in sync.
  const shared = await head(cloneB)
  const synced = await actions.sync({ path: cloneB }, { host } as Context)
  // A fast-forward has nothing to ask and nothing to report as a failure.
  expect(synced.reason).toBeUndefined()
  expect(synced.ask).toBeFalsy()
  expect(await head(cloneB)).toBe(tip)
  expect(await counts(cloneB)).toBe('0\t0')
  expect(await readFile(join(cloneB, 'file.txt'), 'utf8')).toBe('second\n')
  // The fast-forward leaves the working tree clean.
  expect(await git(cloneB, 'status', '--porcelain')).toBe('')
  const read = await actions.state(null, { host } as Context)
  expect(read.repos.find((one) => one.name === 'clone-b')).toEqual(
    expect.objectContaining({ ahead: 0, behind: 0 }),
  )
  // Only the repository the sync named moved: clone A still has the commit that both clones held.
  expect(await head(cloneA)).toBe(shared)
  expect(await originTip(origin)).toBe(tip)
  await settled()

  // 4. A commit of its own leaves clone B ahead: a fetch shows it, and its sync pushes it to the origin.
  await commitFile(cloneB, 'own.txt', 'own\n', 'from clone B')
  const own = await head(cloneB)
  const ahead = await actions.fetch(null, { host } as Context)
  expect(ahead.repos.find((one) => one.name === 'clone-b')).toEqual(
    expect.objectContaining({ ahead: 1, behind: 0 }),
  )
  await settled()
  const pushed = await actions.sync({ path: cloneB }, { host } as Context)
  expect(pushed.reason).toBeUndefined()
  expect(pushed.ask).toBeFalsy()
  // The origin's branch tip is that clone's `HEAD`, and the row reads in sync again.
  expect(await originTip(origin)).toBe(own)
  expect(await counts(cloneB)).toBe('0\t0')
  expect(await git(cloneB, 'status', '--porcelain')).toBe('')
  expect(notices).toEqual([])
})

it("answers a diverged sync with Git's own message and an ask, and changes only the remote-tracking ref", async () => {
  const origin = join(root, 'origin.git')
  const third = join(root, 'third-checkout')
  const cloneA = join(root, 'clone-a')
  const cloneB = join(root, 'clone-b')
  const { host } = await fixture([cloneA, cloneB])

  // 1. A bare origin with one file, and two clones of it on `main` with the origin as upstream.
  await init(origin, true)
  await init(third)
  await commitFile(third, 'file.txt', 'base\n', 'base')
  await git(third, 'remote', 'add', 'origin', origin)
  await git(third, 'push', '-q', '-u', 'origin', 'main')
  await git(root, 'clone', '-q', origin, cloneA)
  await git(root, 'clone', '-q', origin, cloneB)

  // 2. Both clones commit: A pushes its commit and B keeps its own, so the two branches hold different commits.
  await commitFile(cloneA, 'a.txt', 'a\n', 'from clone A')
  await git(cloneA, 'push', '-q', 'origin', 'main')
  await commitFile(cloneB, 'b.txt', 'b\n', 'from clone B')
  const tipA = await head(cloneA)
  const headB = await head(cloneB)

  const originBefore = await originTip(origin)
  const status = await git(cloneB, 'status', '--porcelain')
  const tree = await git(cloneB, 'rev-parse', 'HEAD^{tree}')
  // Only the pull's fetch will update B's tracking ref.
  expect(await git(cloneB, 'rev-parse', 'origin/main')).not.toBe(tipA)

  // 3. The sync answers Git's message with `ask`, and the checkout keeps its `HEAD`, its tree and its status.
  const synced = await actions.sync({ path: cloneB }, { host } as Context)
  expect(synced.ask).toBe(true)
  expect(synced.reason).toEqual(expect.stringContaining('Not possible to fast-forward'))
  expect(synced.done).toBeUndefined()
  expect(await head(cloneB)).toBe(headB)
  expect(await git(cloneB, 'rev-parse', 'HEAD^{tree}')).toBe(tree)
  expect(await git(cloneB, 'status', '--porcelain')).toBe(status)
  // No merge started, and no branch moved: the pull fetched, and that is its only write.
  expect(existsSync(join(cloneB, '.git', 'MERGE_HEAD'))).toBe(false)
  expect(await originTip(origin)).toBe(originBefore)
  expect(await git(cloneB, 'rev-parse', 'origin/main')).toBe(tipA)
  // The counts still read the divergence, so the next sync asks again.
  expect(await counts(cloneB)).toBe('1\t1')
})

it('answers a sync that a local change blocks with the path Git names, and changes nothing', async () => {
  const origin = join(root, 'origin.git')
  const third = join(root, 'third-checkout')
  const clone = join(root, 'clone')
  const { host, settled } = await fixture([clone])

  // 1. A bare origin with one file, and a clone of it on `main` with the origin as upstream.
  await init(origin, true)
  await init(third)
  await commitFile(third, 'file.txt', 'base\n', 'base')
  await git(third, 'remote', 'add', 'origin', origin)
  await git(third, 'push', '-q', '-u', 'origin', 'main')
  await git(root, 'clone', '-q', origin, clone)

  // 2. The origin gains a commit that changes the file the clone has an uncommitted change in.
  await commitFile(third, 'file.txt', 'from the origin\n', 'origin change')
  await git(third, 'push', '-q', 'origin', 'main')
  const tip = await originTip(origin)
  await writeFile(join(clone, 'file.txt'), 'local change\n')
  const fetched = await actions.fetch(null, { host } as Context)
  expect(fetched.repos[0]).toEqual(expect.objectContaining({ ahead: 0, behind: 1 }))
  await settled()

  const before = await head(clone)
  // `git` trims the output, so the status line loses the space that marks the column.
  const status = await git(clone, 'status', '--porcelain')
  expect(status).toBe('M file.txt')

  // 3. The sync stops on Git's own message, whose reason names the path that the incoming commit would overwrite.
  const synced = await actions.sync({ path: clone }, { host } as Context)
  expect(synced.reason).toEqual(expect.stringContaining('would be overwritten'))
  expect(synced.reason).toEqual(expect.stringContaining('file.txt'))
  expect(synced.done).toBeUndefined()

  // 4. Neither `HEAD` nor the working tree changed, and no merge started.
  expect(await head(clone)).toBe(before)
  expect(await git(clone, 'status', '--porcelain')).toBe(status)
  expect(await readFile(join(clone, 'file.txt'), 'utf8')).toBe('local change\n')
  expect(existsSync(join(clone, '.git', 'MERGE_HEAD'))).toBe(false)
  // The pull did fetch: the commit that would overwrite the change is the remote-tracking ref.
  expect(await git(clone, 'rev-parse', 'origin/main')).toBe(tip)
})
