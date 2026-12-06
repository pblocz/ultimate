import { execFile } from 'node:child_process'
import { mkdir, realpath } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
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
  const project = join(root, 'project')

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
  const counts = async (folder: string) =>
    git(folder, 'rev-list', '--left-right', '--count', 'HEAD...@{upstream}')
  const head = async (folder: string) => git(folder, 'rev-parse', 'HEAD')

  const notices: string[] = []
  const resources = new Map<string, unknown>()
  // The project folder holds no repository, so only the two entries of `trackedRepos` are read.
  await mkdir(project)
  const host = {
    projectRoot: project,
    projectSettings: async () => ({ trackedRepos: [cloneA, cloneB] }),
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
