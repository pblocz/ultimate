import { execFile } from 'node:child_process'
import { mkdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, removeTemp, temp } from '@ultimate/test/helpers.ts'
import { actions } from '../../server.ts'

const run = promisify(execFile)

/** Where the host's actions get their context: the test supplies the host and nothing else. */
type Context = Parameters<typeof actions.history>[1]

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

/** Commit in `folder` with the identity a test reads back: the author is the one the panel shows. */
const commit = async (
  folder: string,
  message: string,
  name = 'Panel Test',
  email = 'panel@example.test',
) => {
  await git(folder, 'config', 'user.name', name)
  await git(folder, 'config', 'user.email', email)
  await git(folder, 'commit', '-q', '--allow-empty', '-m', message)
}

/** Commit a change of one file, so that a merge of two branches can run without a conflict. */
const commitFile = async (folder: string, name: string, content: string, message: string) => {
  await writeFile(join(folder, name), content)
  await git(folder, 'add', name)
  await commit(folder, message)
}

/** A host that tracks `repos`, with nothing else implemented. */
async function fixture(repos: string[]) {
  const project = join(root, 'project')
  // The project folder holds no repository, so only the entries of `trackedRepos` are read.
  await mkdir(project)
  const resources = new Map<string, unknown>()
  const host = {
    ...apis(),
    projectRoot: project,
    projectSettings: async () => ({ trackedRepos: repos }),
    notice: () => {},
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost
  return host
}

beforeEach(async () => {
  root = await realpath(await temp('ultimate-git-history-'))
})
afterEach(async () => {
  await removeTemp(root)
})

/**
 * An origin, one clone that holds a merge of its own, and one commit that only the origin has: the clone is one ahead
 * and one behind, and its page crosses a merge.
 */
async function diverged() {
  const origin = join(root, 'origin.git')
  const other = join(root, 'other-checkout')
  const clone = join(root, 'clone')
  await init(origin, true)
  await init(other)
  await commitFile(other, 'file.txt', 'base\n', 'base')
  await git(other, 'remote', 'add', 'origin', origin)
  await git(other, 'push', '-q', '-u', 'origin', 'main')
  await git(root, 'clone', '-q', origin, clone)

  // A branch of the clone, merged back with a merge commit: the page holds a commit with two parents.
  await git(clone, 'checkout', '-q', '-b', 'side')
  await commitFile(clone, 'side.txt', 'side\n', 'a side change')
  await git(clone, 'checkout', '-q', 'main')
  await commitFile(clone, 'main.txt', 'main\n', 'a change on main')
  await git(clone, 'merge', '-q', '--no-ff', '-m', 'Merge the side branch', 'side')

  // A commit that only the origin has, fetched but not merged: the clone is behind by one and ahead by three.
  await commitFile(other, 'file.txt', 'second\n', 'a commit of another checkout')
  await git(other, 'push', '-q', 'origin', 'main')
  await git(clone, 'fetch', '-q', 'origin')

  return { clone }
}

it('gives the page each commit of a real repository, with its author, date and parents across a merge', async () => {
  const { clone } = await diverged()
  const host = await fixture([clone])

  const local = await actions.history({ side: 'local' }, { host } as Context)

  expect(local).toMatchObject({
    path: clone,
    branch: 'main',
    upstream: 'origin/main',
    ref: 'main',
    ahead: 3,
    more: false,
    page: 50,
  })
  // One side lists the count of its own commits only: the page of the upstream names the other count.
  expect(local.behind).toBeUndefined()
  // Newest first; a merge's second parent comes first, so its lane runs straight down before the first parent's.
  expect(local.commits.map((one) => one.subject)).toEqual([
    'Merge the side branch',
    'a side change',
    'a change on main',
    'base',
  ])
  const merge = local.commits[0]
  expect(merge.parents).toHaveLength(2)
  expect(merge.parents).toEqual([
    await git(clone, 'rev-parse', 'HEAD^1'),
    await git(clone, 'rev-parse', 'HEAD^2'),
  ])
  expect(merge).toMatchObject({
    sha: await git(clone, 'rev-parse', 'HEAD'),
    author: 'Panel Test',
    email: 'panel@example.test',
  })
  expect(Number.isNaN(Date.parse(merge.date))).toBe(false)
  // Every commit the upstream lacks is marked, and the shared base is not.
  expect(local.commits.map((one) => one.unshared)).toEqual([true, true, true, false])
})

it('lists the upstream side with the commit that only it has', async () => {
  const { clone } = await diverged()
  const host = await fixture([clone])

  const remote = await actions.history({ side: 'remote' }, { host } as Context)

  expect(remote).toMatchObject({ ref: 'origin/main', behind: 1 })
  expect(remote.ahead).toBeUndefined()
  expect(remote.commits.map((one) => [one.subject, one.unshared])).toEqual([
    ['a commit of another checkout', true],
    ['base', false],
  ])
})
