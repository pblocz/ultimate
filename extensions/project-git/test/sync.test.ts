import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { beforeEach, expect, it, vi } from 'vitest'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { WorkspacesApi } from '@ultimate/ext/workspaces/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis } from '@ultimate/test/helpers.ts'
import { actions, userActions } from '../server.ts'
import { MergeRequests } from '../sync.ts'
import { git } from '../support/run.ts'

vi.mock('../support/run.ts', () => ({ git: vi.fn<typeof git>() }))
vi.mock('@ultimate/lib/agents.ts', () => ({
  discoverAgents: async () => ({ definitions: [{ name: 'scout' }, { name: 'coordinator' }] }),
  hostDefault: async () => ({ model: { provider: 'faux', modelId: 'default' } }),
}))

const root = process.cwd()
const head = 'a'.repeat(40)
const gitMock = vi.mocked(git)
const refusal = 'fatal: Not possible to fast-forward, aborting.'

function fixture() {
  const resources = new Map<string, unknown>()
  const services = apis()
  const queue: { source: string; state: string }[] = []
  const doc = Symbol('workspaces')
  const requests: Record<string, { id: number; submitted?: true }> = {}
  const tx = { doc: vi.fn<(...args: unknown[]) => Promise<typeof requests>>(async () => requests) }
  let id = 10
  const createChild = vi.fn<(tx: unknown, options: unknown) => Promise<{ id: number }>>(
    async () => ({ id: ++id }),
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
    projectRoot: root,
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
  services.provided.set(SubagentsApi.name, { createChild })
  services.provided.set(WorkspacesApi.name, { create, doc })
  // The extension actions use the host only.
  const context = { host } as Parameters<typeof actions.sync>[1]
  return { context, queue, snapshot, createChild, create, submit, tx, services, doc }
}

/** Every Git invocation is a stub, including reads of the project root and writes. */
function repository({
  pull = async () => '',
  fetch = async () => '',
  tip = () => 'b'.repeat(40),
}: { pull?: () => Promise<string>; fetch?: () => Promise<string>; tip?: () => string } = {}) {
  const commands: string[] = []
  gitMock.mockImplementation(async (_cwd, ...args) => {
    const command = args.join(' ')
    commands.push(command)
    switch (command) {
      case 'rev-parse --show-toplevel':
        return root
      case 'symbolic-ref -q --short HEAD':
        return 'main'
      case 'rev-parse --abbrev-ref --symbolic-full-name @{upstream}':
        return 'origin/main'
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

beforeEach(() => {
  gitMock.mockReset()
})

it('creates an ownerless coordinator and its worktree before sending the Git details', async () => {
  const { context, createChild, create, submit, tx } = fixture()
  repository({ pull: failPull })
  await actions.sync({ path: root }, context)
  await expect(actions.merge({ path: root }, context)).resolves.toEqual({ id: 11 })
  expect(tx.doc).toHaveBeenCalledWith(MergeRequests, ROOT_CONVERSATION_ID)
  expect(createChild).toHaveBeenCalledExactlyOnceWith(
    tx,
    expect.objectContaining({
      definition: { name: 'coordinator' },
      owner: { kind: 'ownerless' },
      label: 'chat',
      cwd: root,
      title: `${root.split('/').at(-1)} · merge origin/main`,
      parentAgent: { tools: ['bash'], model: { provider: 'faux', modelId: 'default' } },
    }),
  )
  expect(createChild.mock.calls[0]?.[1]).not.toHaveProperty('fork')
  expect(create).toHaveBeenCalledExactlyOnceWith(tx, 11, root)
  expect(create).toHaveBeenCalledBefore(submit)
  expect(submit).toHaveBeenCalledExactlyOnceWith(
    11,
    expect.objectContaining({ requestId: `git-sync:${root}:${head}..${'b'.repeat(40)}` }),
  )
  const input = submit.mock.calls[0]?.[1].text
  expect(input).toContain(`Repository: "${root.split('/').at(-1)}"`)
  expect(input).toContain(`Folder: "${root}"`)
  expect(input).toContain('Branch: "main"')
  expect(input).toContain('Upstream: "origin/main"')
  expect(input).toContain('Not possible to fast-forward')
  expect(input).toContain('`ask_user`')
  expect(input).toContain('`workspace submit`')
})

it('opens one merge conversation per pair of tips, even on concurrent clicks', async () => {
  const { context, createChild, submit } = fixture()
  let tip = 'b'.repeat(40)
  repository({ pull: failPull, tip: () => tip })
  await actions.sync({ path: root }, context)
  const merge = () => actions.merge({ path: root }, context)
  await expect(Promise.all([merge(), merge()])).resolves.toEqual([{ id: 11 }, { id: 11 }])
  await expect(merge()).resolves.toEqual({ id: 11 })
  expect(createChild).toHaveBeenCalledTimes(1)
  expect(submit).toHaveBeenCalledTimes(1)

  tip = 'c'.repeat(40)
  await expect(merge()).rejects.toThrow('The Git refs changed')
  await actions.sync({ path: root }, context)
  await expect(merge()).resolves.toEqual({ id: 12 })
  expect(createChild).toHaveBeenCalledTimes(2)
  expect(submit).toHaveBeenCalledTimes(2)
})

it.each([SubagentsApi.name, WorkspacesApi.name])(
  'does not create an agent without %s',
  async (name) => {
    const { context, services, createChild, create, submit } = fixture()
    services.provided.delete(name)
    await expect(actions.merge({ path: root }, context)).rejects.toThrow(
      'Enable subagents and workspaces',
    )
    expect(createChild).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
  },
)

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
  const { context, queue, snapshot, doc } = fixture()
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
