import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { join } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { WorkspacesApi } from '@ultimate/ext/workspaces/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis } from '@ultimate/test/helpers.ts'
import { MergeAction } from '../refs.ts'
import { actions, userActions } from '../server.ts'
import { git } from '../support/run.ts'

vi.mock('../support/run.ts', () => ({ git: vi.fn<typeof git>() }))

const root = process.cwd()
const head = 'a'.repeat(40)
const gitMock = vi.mocked(git)
const refusal = 'fatal: Not possible to fast-forward, aborting.'

/**
 * A host with the conversation stub the landing check reads, and the spies of the calls that make a conversation: a
 * merge check makes none. Neither `subagents` nor `workspaces` provides a service, so a call that reached one would
 * fail.
 */
function fixture({
  projectRoot = root,
  workspaces = false,
}: { projectRoot?: string; workspaces?: boolean } = {}) {
  const resources = new Map<string, unknown>()
  const services = apis()
  const queue: { source: string; state: string }[] = []
  const doc = Symbol('workspaces')
  const tx = { doc: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({})) }
  const createChild = vi.fn<(tx: unknown, options: unknown) => Promise<{ id: number }>>(
    async () => ({ id: 11 }),
  )
  const create = vi.fn<(...args: unknown[]) => Promise<{ target: string; base: string }>>(
    async () => ({ target: 'main', base: head }),
  )
  const submit = vi.fn<(id: number, input: { text: string; requestId: string }) => Promise<void>>(
    async () => {},
  )
  const parent = { tools: ['bash'], model: { provider: 'faux', modelId: 'old' } }
  const snapshot = vi.fn<(...args: unknown[]) => Promise<{ queue: typeof queue }>>(async () => ({
    queue,
  }))
  const host = {
    ...services,
    projectRoot,
    projectSettings: async () => ({}),
    notice: vi.fn<(message: string) => void>(),
    resource: <T>(key: string, initial: () => T) => {
      if (!resources.has(key)) resources.set(key, initial())
      return resources.get(key) as T
    },
    harness: () => ({
      snapshot,
      commit: async (fn: (transaction: typeof tx) => unknown) => fn(tx),
      conversation: async () => ({ agent: async () => parent }),
    }),
    channelHost: () => ({ conversations: { submit } }),
  } as unknown as ExtensionHost
  // Only the landing check reads a workspace: every other call in this file runs with no provider at all.
  if (workspaces) services.provided.set(WorkspacesApi.name, { doc })
  // The extension actions use the host only.
  const context = { host } as Parameters<typeof actions.sync>[1]
  return { context, queue, snapshot, createChild, create, submit, tx, services, doc }
}

/** Every Git invocation is a stub, including reads of the project root and writes. */
function repository({
  pull = async () => '',
  fetch = async () => '',
  tip = () => 'b'.repeat(40),
  branch = () => 'main',
  upstream = () => 'origin/main',
  gitDir = () => `${root}/.git`,
}: {
  pull?: () => Promise<string>
  fetch?: () => Promise<string>
  tip?: () => string
  branch?: () => string
  upstream?: () => string
  /** The Git directory each folder answers with: two folders share a repository when these are equal. */
  gitDir?: (folder: string) => string | undefined
} = {}) {
  const commands: string[] = []
  gitMock.mockImplementation(async (cwd, ...args) => {
    const command = args.join(' ')
    commands.push(command)
    const folder = typeof cwd === 'string' ? cwd : cwd.cwd
    switch (command) {
      case 'rev-parse --show-toplevel':
        return root
      case 'rev-parse --absolute-git-dir': {
        const answered = gitDir(folder)
        if (answered === undefined) throw new Error('fatal: not a git repository')
        return answered
      }
      case 'symbolic-ref -q --short HEAD':
        return branch()
      case 'rev-parse --abbrev-ref --symbolic-full-name @{upstream}':
        return upstream()
      case 'rev-parse --git-path FETCH_HEAD':
        return ''
      case 'config --get branch.main.remote':
        return 'origin'
      case 'rev-list --left-right --count HEAD...@{upstream}':
        return '1\t1'
      case 'rev-parse HEAD @{upstream}':
        return `${head}\n${tip()}`
      case 'rev-list --count @{upstream}..HEAD':
        return '0'
      case 'fetch --quiet origin':
        return fetch()
      case 'pull --ff-only --quiet':
        return pull()
      default:
        throw new Error(`Unexpected Git command: ${command}`)
    }
  })
  return commands
}

const failPull = async () => {
  throw new Error(refusal)
}

/** The offered merge of the failed pull in `path`. */
async function offer(context: Parameters<typeof actions.merge>[1], path = root) {
  await actions.sync({ path }, context)
  return actions.merge({ path }, context)
}

beforeEach(() => {
  gitMock.mockReset()
})

it('offers the merge prompt, its title and its folder, starting no conversation', async () => {
  const { context, createChild, create, submit, tx } = fixture()
  repository({ pull: failPull })
  const merged = await offer(context)
  expect(merged.title).toBe(`${root.split('/').at(-1)} · merge origin/main`)
  expect(merged.folder).toBe(root)
  const prompt = merged.prompt
  expect(prompt).toContain(`Repository: "${root.split('/').at(-1)}"`)
  expect(prompt).toContain(`Folder: "${root}"`)
  expect(prompt).toContain('Branch: "main"')
  expect(prompt).toContain('Upstream: "origin/main"')
  expect(prompt).toContain('Not possible to fast-forward')
  expect(prompt).toContain('Never rebase')
  expect(prompt).toContain('`ask_user`')
  expect(prompt).toContain('`workspace submit`')
  // Nothing of the check reaches a conversation or a service that makes one.
  expect(createChild).not.toHaveBeenCalled()
  expect(create).not.toHaveBeenCalled()
  expect(submit).not.toHaveBeenCalled()
  expect(tx.doc).not.toHaveBeenCalled()
})

it('refuses a merge whose branch name or tips changed since the pull', async () => {
  const { context } = fixture()
  const refs = { branch: 'main', upstream: 'origin/main', tip: 'b'.repeat(40) }
  repository({
    pull: failPull,
    branch: () => refs.branch,
    upstream: () => refs.upstream,
    tip: () => refs.tip,
  })
  await actions.sync({ path: root }, context)
  // The tips are the ones offered, the branch is not.
  refs.branch = 'release'
  await expect(actions.merge({ path: root }, context)).rejects.toThrow(
    'The Git refs changed. Run Sync again.',
  )
  // The branch and tips are the ones offered, the upstream is not.
  refs.branch = 'main'
  refs.upstream = 'origin/release'
  await expect(actions.merge({ path: root }, context)).rejects.toThrow(
    'The Git refs changed. Run Sync again.',
  )
  // The branch and upstream are the ones offered, the tips are not.
  refs.upstream = 'origin/main'
  refs.tip = 'c'.repeat(40)
  await expect(actions.merge({ path: root }, context)).rejects.toThrow(
    'The Git refs changed. Run Sync again.',
  )
})

it('offers a merge in the project root when the tracked folder is its repository', async () => {
  const projectRoot = join(root, 'extensions')
  const { context } = fixture({ projectRoot })
  // One Git directory for both folders: the project is a folder of the tracked repository.
  repository({ pull: failPull, gitDir: () => `${root}/.git` })
  const merged = await offer(context)
  expect(merged.folder).toBe(projectRoot)
  expect(merged.prompt).toContain(`Folder: "${projectRoot}"`)
})

it('offers a merge in the tracked folder when it is another repository', async () => {
  const projectRoot = join(root, 'extensions')
  const { context } = fixture({ projectRoot })
  // A submodule, or a second repository: the project root is inside the tracked folder and is not it.
  repository({ pull: failPull, gitDir: (folder) => `${folder}/.git` })
  const merged = await offer(context)
  expect(merged.folder).toBe(root)
  expect(merged.prompt).toContain(`Folder: "${root}"`)
})

it('offers a merge in the tracked folder when the project root is outside Git', async () => {
  const projectRoot = join(root, 'extensions')
  const { context } = fixture({ projectRoot })
  // The project folder is not in a repository, so Git there answers nothing to compare.
  repository({
    pull: failPull,
    gitDir: (folder) => (folder === projectRoot ? undefined : `${root}/.git`),
  })
  const merged = await offer(context)
  expect(merged.folder).toBe(root)
})

it('offers a merge in the tracked folder when neither folder answers a Git directory', async () => {
  const projectRoot = join(root, 'extensions')
  const { context } = fixture({ projectRoot })
  // Two folders that share no Git directory do not share a repository, and an unknown one names none.
  repository({ pull: failPull, gitDir: () => undefined })
  const merged = await offer(context)
  expect(merged.folder).toBe(root)
  expect(merged.prompt).toContain(`Folder: "${root}"`)
})

it('registers the merge action the browser calls', () => {
  // The browser sends `MergeAction`, and the manager routes by the extension and the key of this table.
  expect(MergeAction).toEqual({ extension: 'project-git', name: 'merge' })
  expect(Object.hasOwn(actions, MergeAction.name)).toBe(true)
})

it('refuses a merge before a pull has failed', async () => {
  const { context } = fixture()
  repository()
  await expect(actions.merge({ path: root }, context)).rejects.toThrow(
    'No failed pull to merge. Run Sync first.',
  )
})

it('joins a running fetch and a repeated sync, without a fetch on a state read during sync', async () => {
  const { context } = fixture()
  const fetched = Promise.withResolvers<string>()
  const pulled = Promise.withResolvers<string>()
  const pulling = Promise.withResolvers<void>()
  const first = Promise.withResolvers<void>()
  const commands = repository({
    fetch: () => {
      first.resolve()
      return fetched.promise
    },
    pull: () => {
      pulling.resolve()
      return pulled.promise
    },
  })
  const fetch = actions.fetch(null, context)
  await first.promise
  const sync = actions.sync({ path: root }, context)
  const second = actions.sync({ path: root }, context)
  await actions.state(null, context)
  expect(commands).not.toContain('pull --ff-only --quiet')
  fetched.resolve('')
  await pulling.promise
  await actions.state(null, context)
  expect(commands.filter((command) => command.startsWith('fetch '))).toHaveLength(1)
  pulled.resolve('')
  await expect(Promise.all([sync, second])).resolves.toEqual([
    { done: 'Sync complete' },
    { done: 'Sync complete' },
  ])
  await fetch
  expect(commands.filter((command) => command.startsWith('pull '))).toHaveLength(1)
})

it('refuses sync while the lander is landing into this repository', async () => {
  const { context, queue, snapshot, doc } = fixture({ workspaces: true })
  queue.push({ source: root, state: 'landing' })
  const commands = repository()
  await expect(actions.sync({ path: root }, context)).resolves.toEqual({
    reason: 'The lander is landing into this repository',
  })
  expect(snapshot).toHaveBeenCalledWith(doc, ROOT_CONVERSATION_ID, expect.anything())
  expect(commands).not.toContain('pull --ff-only --quiet')
})

it('reserves only sync and merge for the user', () => {
  expect(userActions).toEqual(['sync', 'merge'])
})
