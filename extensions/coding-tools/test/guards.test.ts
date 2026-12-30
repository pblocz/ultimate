import { createReadTool } from '@earendil-works/pi-durable/tools'
import type { ConversationId, ToolExecutionApi } from '@earendil-works/pi-durable'
import { expect, it, vi } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { context } from '@ultimate/server/harness.ts'
import { ToolGuards } from '../api.ts'
import type { GuardCall, GuardsService } from '../api.ts'
import { guardService, guardsOf } from '../guards.ts'
import { simpleCommands } from '../long-sleep.ts'
import codingTools from '../server.ts'

function hostFor() {
  const resources = new Map<string, unknown>()
  const provided = new Map<string, unknown>()
  const releases: (() => Promise<void>)[] = []
  const host = {
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: (callback: () => Promise<void>) => void releases.push(callback),
    implement: (api: { name: string }, value: unknown) => void provided.set(api.name, value),
    want: () => undefined,
  }
  return {
    host: host as unknown as ExtensionHost,
    guards: () => provided.get(ToolGuards.name) as GuardsService,
    release: async () => {
      for (const callback of releases) await callback()
    },
    resources,
  }
}

/** The registered bash tool over a fake shell: `exec` records the commands that reach the shell. */
function bashOverFakeShell(host: ExtensionHost) {
  const exec = vi.fn<(command: string) => Promise<unknown>>(async () => ({
    ok: true,
    value: { exitCode: 0 },
  }))
  const bash = codingTools(host).tools!.find((tool) => tool.name === 'bash')!
  const api = {
    env: { cwd: '/tmp', exec },
    conversationId: 42 as ConversationId,
    callId: 'call-42',
    agent: async () => ({ tools: [{ name: 'bash' }, { name: 'process' }] }),
    snapshot: async () => ({}),
    watchDoc: async () => ({ value: { calls: {} }, start() {}, stop: async () => {} }),
    output() {},
    retainedOutput: () => ({ text: '', truncated: false }),
    diagnostic() {},
  } as unknown as ToolExecutionApi
  return { exec, run: (args: Record<string, unknown>) => bash.execute(args, api, context) }
}

it('refuses a bash call when a registered check returns a message, before the command runs', async () => {
  const { host, guards } = hostFor()
  const { exec, run } = bashOverFakeShell(host)
  const seen: GuardCall[] = []
  guards().register('test', (call) => {
    seen.push(call)
    return call.tool === 'bash' && call.command === 'echo no'
      ? 'Refused: use the right way'
      : undefined
  })
  await expect(run({ command: 'echo no' })).rejects.toThrow('Refused: use the right way')
  expect(exec).not.toHaveBeenCalled()
  expect(seen[0]).toEqual({
    tool: 'bash',
    command: 'echo no',
    commands: [['echo', 'no']],
    conversationId: 42,
    callId: 'call-42',
  })
  await run({ command: 'echo yes' })
  expect(exec).toHaveBeenCalledTimes(1)
})

it('refuses a read call when a registered check returns a message', async () => {
  const { host, guards } = hostFor()
  codingTools(host)
  const wrapper = codingTools(host).wraps!.find((wrap) => 'tool' in wrap && wrap.tool === 'read')!
  if (!('tool' in wrapper)) throw new Error('Missing read wrapper')
  const execute = vi.fn<() => Promise<{ output: { type: 'text'; text: string }[] }>>(async () => ({
    output: [{ type: 'text', text: 'ok' }],
  }))
  const read = wrapper.wrap({ ...createReadTool(), execute })
  const api = { env: { cwd: '/work' } } as unknown as ToolExecutionApi
  const seen: GuardCall[] = []
  guards().register('test', (call) => {
    seen.push(call)
    return call.tool === 'read' && call.path === 'secret.txt' ? 'Refused: read guidance' : undefined
  })
  await expect(read.execute({ path: 'secret.txt' }, api, context)).rejects.toThrow(
    'Refused: read guidance',
  )
  expect(execute).not.toHaveBeenCalled()
  expect(seen[0]).toEqual({ tool: 'read', path: 'secret.txt', cwd: '/work' })
  const noEnv = { agent: async () => ({ cwd: '/work' }) } as unknown as ToolExecutionApi
  await read.execute({ path: 'other.txt' }, noEnv, context)
  expect(seen.at(-1)).toEqual({ tool: 'read', path: 'other.txt', cwd: '/work' })
  expect(execute).toHaveBeenCalledTimes(1)
})

it('logs a check that throws and lets the command run', async () => {
  const { host, guards } = hostFor()
  const { exec, run } = bashOverFakeShell(host)
  guards().register('broken', () => {
    throw new Error('guard broke')
  })
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    await run({ command: 'echo ok' })
    expect(exec).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith('Tool guard broken failed:', expect.any(Error))
  } finally {
    error.mockRestore()
  }
})

it('removes a registered check and refuses a duplicate name or a blank name', () => {
  const resources = new Map<string, unknown>()
  const host = {
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: () => {},
  }
  const service = guardService(host)
  const ids = { conversationId: 42 as ConversationId, callId: 'call-42' }
  const remove = service.register('test', () => 'Refused: one')
  expect(service.refuseBash('x', ids)).toBe('Refused: one')
  remove()
  expect(service.refuseBash('x', ids)).toBeUndefined()
  expect(() => service.register('   ', () => undefined)).toThrow('Expected a guard name')
  service.register('test', () => 'Refused: two')
  expect(() => service.register('test', () => undefined)).toThrow(
    'Guard test is already registered',
  )
})

it('skips a check that allows the call and returns the first refusal', () => {
  const host = {
    resource: <T>(_key: string, create: () => T): T => create(),
    onRelease: () => {},
  }
  const service = guardService(host)
  service.register('allows', () => undefined)
  service.register('first', () => 'Refused: first')
  service.register('second', () => 'Refused: second')
  expect(service.refuseBash('x', { conversationId: 42 as ConversationId, callId: 'call-42' })).toBe(
    'Refused: first',
  )
})

it('splits a command into the words of each simple command', () => {
  expect(simpleCommands('FOO=1 ls x && cat "a b" | wc -l # comment')).toEqual([
    ['FOO=1', 'ls', 'x'],
    ['cat', 'a b'],
    ['wc', '-l'],
  ])
  expect(simpleCommands('ls &&')).toEqual([['ls']])
  expect(simpleCommands('')).toEqual([])
})

it('names the guard service coding-tools.guards', () => {
  expect(ToolGuards.name).toBe('coding-tools.guards')
})

it('clears checks on release and a stale remover does not remove a newer check', async () => {
  const resources = new Map<string, unknown>()
  const releases: (() => Promise<void>)[] = []
  const host = {
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: (callback: () => Promise<void>) => void releases.push(callback),
  }
  const service = guardService(host)
  const ids = { conversationId: 42 as ConversationId, callId: 'call-42' }
  const removeOld = service.register('test', () => 'Refused: old')
  for (const callback of releases) await callback()
  expect(guardsOf(host).size).toBe(0)
  service.register('test', () => 'Refused: new')
  removeOld()
  expect(service.refuseBash('x', ids)).toBe('Refused: new')
})
