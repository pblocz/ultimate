import { chmod, mkdir, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { EntryRecord, ToolExecutionApi, ToolExecutionResult } from '@earendil-works/pi-durable'
import { LiveDoc } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, eventHost, temp, until } from '@ultimate/test/helpers.ts'
import { prepareHarness, context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import conversations from '@ultimate/ext/conversations/server.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import type { GuardCall, GuardsService } from '@ultimate/ext/coding-tools/api.ts'
import { guardService } from '@ultimate/ext/coding-tools/guards.ts'
import { ProcessLaunchers } from '../api.ts'
import type { Launch, Launcher, Running } from '../api.ts'
import { CancelledDoc } from '../refs.ts'
import { KILLED_REASON, linesOf, list, read, settle, start, stop } from '../runner.ts'
import processes, {
  actions,
  capOf,
  depsOf,
  markCancelled,
  runTask,
  spent,
  waitFor,
} from '../server.ts'
import { actions as taskActions } from '@ultimate/ext/tasks/server.ts'

/** A process group a test drives: it prints what the test says, and ends when the test says so. */
type Group = {
  pid: number
  command: string
  cwd: string
  /** What the command prints next. */
  print(text: string): void
  /** End the command with `code`, as its own shell would. */
  finish(code: number | null): void
  /** How many times this group was stopped. */
  stops: number
}

/** A launcher whose groups live in this test: nothing is spawned, and nothing waits. */
function fake(config: { onStart?: (group: Group) => void } = {}) {
  const started: Group[] = []
  /** The pids the operating system still has. */
  const alive = new Set<number>()
  /** Every group that was stopped, in order, by its pid. */
  const stopped: number[] = []
  let next = 500
  const launcher: Launcher = {
    start(options: Launch): Running {
      const pid = next++
      const done = Promise.withResolvers<number | null>()
      const group: Group = {
        pid,
        command: options.command,
        cwd: options.cwd,
        print: (text: string) => options.onOutput(text),
        finish(code) {
          alive.delete(pid)
          done.resolve(code)
        },
        stops: 0,
      }
      started.push(group)
      alive.add(pid)
      config.onStart?.(group)
      return {
        pid,
        ended: done.promise,
        stop: async () => {
          group.stops++
          stopped.push(pid)
          group.finish(null)
        },
      }
    },
    async stop({ pid }) {
      stopped.push(pid)
      alive.delete(pid)
    },
    alive: (pid) => alive.has(pid),
  }
  return { launcher, started, stopped, alive }
}

/** A secret store of `userHome`, with an optional `redacted` field per entry, at 0600. */
async function writeStore(
  userHome: string,
  entries: { name: string; value: string; redacted?: boolean }[],
) {
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  const secrets = Object.fromEntries(
    entries.map(({ name, value, redacted }) => [
      name,
      {
        value,
        updatedAt: '2026-01-01T00:00:00.000Z',
        ...(redacted === undefined ? {} : { redacted }),
      },
    ]),
  )
  await writeFile(join(userHome, '.ultimate/secrets.json'), JSON.stringify({ secrets }), {
    mode: 0o600,
  })
}

/** A host of its own: a record store, a launcher that starts nothing, and its own close. */
async function setup(config: { onStart?: (group: Group) => void } = {}) {
  const home = await temp()
  const groups = fake(config)
  const resources = new Map<string, unknown>()
  const closes: (() => Promise<void>)[] = []
  const notices: string[] = []
  let guards: GuardsService
  const host = {
    userHome: home,
    home: join(home, 'state'),
    want: () => groups.launcher,
    notice: (message: string) => void notices.push(message),
    need: (api: { name: string }) => {
      if (api.name === ToolGuards.name) return guards
      throw new Error(`Missing provider: ${api.name}`)
    },
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: () => {},
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
  }
  guards = guardService(host)
  const live = depsOf(host as unknown as ExtensionHost)
  // A fast test waits for nothing: `run` reports a process it started at once, whether it ended or not.
  const deps = { ...live, settleWait: 0 }
  const action = (name: keyof typeof actions, args: unknown) =>
    actions[name](args as never, { host, conversationId: 5 } as unknown as ActionContext)
  return {
    home,
    host: host as unknown as ExtensionHost,
    groups,
    guards,
    notices,
    deps,
    action,
    /** What the host does when it closes. */
    close: async () => {
      for (const callback of closes) await callback()
    },
  }
}

it('starts a command in its own folder and returns while it runs', async () => {
  const { home, groups, deps } = await setup()
  const record = await start(deps, { command: 'pnpm dev', cwd: home, conversationId: 5 })
  expect(record).toMatchObject({ id: 'p1', state: 'running', pid: 500, command: 'pnpm dev' })
  expect(groups.started[0]).toMatchObject({ command: 'pnpm dev', cwd: home })
  expect(groups.alive.has(500)).toBe(true)
})

it('gives the exit code and the output of a command that ends at once', async () => {
  const { home, deps } = await setup({
    onStart: (group) => {
      group.print('built in 2s\n')
      group.finish(3)
    },
  })
  const record = await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  expect(record).toMatchObject({ id: 'p1', state: 'done', exitCode: 3 })
  expect(await linesOf(deps, 'p1', 5)).toBe('built in 2s')
  // What the record keeps for a later read: the output, the code the shell wrote, and when it ended.
  expect(await readdir(join(deps.root, 'p1'))).toEqual(
    expect.arrayContaining(['meta.json', 'output.log', 'exit', 'ended']),
  )
})

it('gives the last lines of a long output, and as many as asked for', async () => {
  const lines = Array.from({ length: 300 }, (_, index) => `line ${index + 1}\n`).join('')
  const { home, deps } = await setup({
    onStart: (group) => {
      group.print(lines)
      group.finish(0)
    },
  })
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  expect(await linesOf(deps, 'p1', 5)).toBe('line 296\nline 297\nline 298\nline 299\nline 300')
  expect((await linesOf(deps, 'p1', 200)).split('\n')).toHaveLength(200)
})

it('gives the state, the exit code and the tail of a process that ended', async () => {
  const { home, deps, action } = await setup({
    onStart: (group) => {
      group.print('ok\n')
      group.finish(0)
    },
  })
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  expect(await action('status', { id: 'p1' })).toMatchObject({
    state: 'done',
    exitCode: 0,
    output: 'ok',
  })
})

it('replaces a stored secret value in the output that status returns, raw and base64', async () => {
  const { home, groups, deps, action } = await setup()
  await writeStore(home, [{ name: 'TOKEN', value: 'top-secret-value' }])
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  groups.started[0].print(
    `raw top-secret-value and ${Buffer.from('top-secret-value').toString('base64')}\n`,
  )
  groups.started[0].finish(0)
  expect(await action('status', { id: 'p1' })).toMatchObject({
    output: 'raw [secret TOKEN] and [secret TOKEN]',
  })
})

it('replaces a stored secret value in the output that output returns', async () => {
  const { home, groups, deps, action } = await setup()
  await writeStore(home, [{ name: 'TOKEN', value: 'top-secret-value' }])
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  groups.started[0].print('top-secret-value\n')
  groups.started[0].finish(0)
  expect(await action('output', { id: 'p1', lines: 5 })).toBe('[secret TOKEN]')
})

it('replaces only the printed secret whose redaction is on in the output that status returns', async () => {
  const { home, groups, deps, action } = await setup()
  await writeStore(home, [
    { name: 'ON', value: 'value-redacted' },
    { name: 'OFF', value: 'value-off', redacted: false },
  ])
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  groups.started[0].print('value-redacted and value-off\n')
  groups.started[0].finish(0)
  expect(await action('status', { id: 'p1' })).toMatchObject({
    output: '[secret ON] and value-off',
  })
})

it('returns status output unchanged with one notice while the secret store cannot be read', async () => {
  const { home, groups, deps, action, notices } = await setup()
  await writeStore(home, [{ name: 'TOKEN', value: 'top-secret-value' }])
  await chmod(join(home, '.ultimate/secrets.json'), 0o644)
  await start(deps, { command: 'true', cwd: home, conversationId: 5 })
  groups.started[0].finish(0)
  // A process that printed nothing reads no store, so it reports no problem.
  expect(await action('status', { id: 'p1' })).toMatchObject({ output: '' })
  expect(notices).toEqual([])
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  groups.started[1].print('printed top-secret-value\n')
  groups.started[1].finish(0)
  expect(await action('status', { id: 'p2' })).toMatchObject({ output: 'printed top-secret-value' })
  expect(await action('status', { id: 'p2' })).toMatchObject({ output: 'printed top-secret-value' })
  expect(notices).toHaveLength(1)
  expect(notices[0]).toContain('Secret redaction is off')
})

it('gives the reason a stopped process stopped', async () => {
  const { home, deps, action } = await setup()
  await start(deps, { command: 'pnpm dev', cwd: home, conversationId: 5 })
  await stop(deps, 'p1', KILLED_REASON)
  expect(await action('status', { id: 'p1' })).toMatchObject({
    state: 'stopped',
    reason: 'killed',
  })
})

it('stops every group it holds when the host closes, and records why', async () => {
  const { home, groups, deps, close } = await setup()
  await start(deps, { command: 'one', cwd: home, conversationId: 5 })
  await start(deps, { command: 'two', cwd: home, conversationId: 5 })
  await close()
  expect(groups.started.map((group) => group.stops)).toEqual([1, 1])
  expect(await read(deps, 'p1')).toMatchObject({
    state: 'stopped',
    reason: 'stopped when the server closed',
  })
  expect(await read(deps, 'p2')).toMatchObject({
    state: 'stopped',
    reason: 'stopped when the server closed',
  })
})

it('keeps what a finished process wrote, and stops one a restart finds', async () => {
  const { home, groups, deps } = await setup()
  const finished = await start(deps, { command: 'done', cwd: home, conversationId: 5 })
  const running = await start(deps, { command: 'left', cwd: home, conversationId: 5 })
  groups.started[0].print('written by the first\n')
  groups.started[0].finish(0)
  await settle(deps, finished.id)
  // The server that started them is gone: its groups are still the operating system's, and none is held here.
  const restarted = { ...deps, live: new Map<string, never>() }
  expect(await settle(restarted, running.id)).toMatchObject({
    state: 'stopped',
    reason: 'stopped when the server restarted',
  })
  expect(groups.stopped).toEqual([running.pid])
  expect(await read(restarted, finished.id)).toMatchObject({ state: 'done', exitCode: 0 })
  expect(await linesOf(restarted, finished.id, 5)).toBe('written by the first')
})

it('stops the group of a process it kills, and records the kill', async () => {
  const { home, groups, deps } = await setup()
  const record = await start(deps, { command: 'pnpm dev', cwd: home, conversationId: 5 })
  expect(groups.alive.has(record.pid!)).toBe(true)
  expect(await stop(deps, record.id, KILLED_REASON)).toMatchObject({
    state: 'stopped',
    reason: 'killed',
  })
  expect(groups.stopped).toEqual([record.pid])
})

it('lists the processes of one conversation only', async () => {
  const { home, deps } = await setup()
  const mine = await start(deps, { command: 'mine', cwd: home, conversationId: 5 })
  const other = await start(deps, { command: 'other', cwd: home, conversationId: 6 })
  expect((await list(deps, 5)).map((record) => record.id)).toEqual([mine.id])
  expect((await list(deps, 6)).map((record) => record.id)).toEqual([other.id])
})

it('starts one process when a call is replayed', async () => {
  const { home, groups, deps } = await setup()
  const first = await start(deps, {
    command: 'pnpm dev',
    cwd: home,
    conversationId: 5,
    call: 'call-1',
  })
  const again = await start(deps, {
    command: 'pnpm dev',
    cwd: home,
    conversationId: 5,
    call: 'call-1',
  })
  expect(again.id).toBe(first.id)
  expect(groups.started).toHaveLength(1)
  expect(await list(deps, 5)).toHaveLength(1)
})

it('keeps the call that started it, so a card links back to that call', async () => {
  const { home, deps } = await setup()
  const linked = await start(deps, {
    command: 'pnpm dev',
    cwd: home,
    conversationId: 5,
    call: 'call-1',
  })
  const plain = await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  expect(linked.call).toBe('call-1')
  expect(plain.call).toBeUndefined()
})

it('fails an id it does not know', async () => {
  const { action } = await setup()
  await expect(action('status', { id: 'p9' })).rejects.toThrow('Unknown process: p9')
  await expect(action('output', { id: '../etc' })).rejects.toThrow('Unknown process: ../etc')
})

/** A document watch a test delivers to, as `watchDoc()` hands one out. */
function fakeWatch<T>(value: T) {
  let listener: ((call: { kind: 'value'; value: T }) => Promise<void>) | undefined
  return {
    handle: {
      value,
      start: (next: (call: { kind: 'value'; value: T }) => Promise<void>) => {
        listener = next
      },
      stop: async () => ({ kind: 'ended' as const }),
      closed: Promise.resolve({ kind: 'ended' as const }),
    },
    listening: () => listener !== undefined,
    /** Deliver `next`, as the commit that wrote it would. */
    deliver: (next: T) => {
      if (!listener) throw new Error('The wait watches nothing yet')
      return listener({ kind: 'value', value: next })
    },
  }
}

/** The call api of one `wait`: the cancel document and the inbox, which the test writes. */
function waiting(options: { cancelled?: Record<string, number>; created?: boolean } = {}) {
  const created = options.created ?? true
  const cancelled = fakeWatch<{ calls: Record<string, number> }>({ calls: options.cancelled ?? {} })
  const inbox = fakeWatch<{ items: { mode: 'steer' | 'followUp' }[] }>({ items: [] })
  const commits: string[] = []
  const published: Record<string, unknown>[] = []
  const api = {
    conversationId: 5,
    callId: 'call-1',
    // A conversation that never held the document has none to watch: the wait creates it first.
    snapshot: async () => (created ? { calls: {} } : undefined),
    watchDoc: async (token: { definition?: { kind?: string } }) =>
      token.definition?.kind === CancelledDoc.kind ? cancelled.handle : inbox.handle,
    // What a wait publishes for its card while it blocks.
    details: async (value: Record<string, unknown>) => void published.push(value),
    // The wait creates the document it watches, and the test reads which one it asked for.
    commit: async (
      change: (tx: { doc: (token: { definition?: { kind?: string } }) => unknown }) => unknown,
    ) => void commits.push(String(await change({ doc: (token) => token.definition?.kind }))),
  }
  return { api: api as unknown as ToolExecutionApi, cancelled, inbox, commits, published }
}

const outputOf = (result: ToolExecutionResult) =>
  (result.output ?? []).map((part) => (part.type === 'text' ? part.text : '')).join('')

it('waits for the end of a process and gives its state, its code and its output', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  const { api, cancelled, inbox } = waiting()
  const call = waitFor(host, { operation: 'wait', id: 'p1' }, api, context)
  let settled = false
  const result = call.then((value) => {
    settled = true
    return value
  })
  // The group has not ended and no notice came, so the call is still waiting on it.
  await until(() => cancelled.listening() && inbox.listening())
  expect(settled).toBe(false)
  groups.started[0].print('built in 2s\n')
  groups.started[0].finish(3)
  expect(await result).toMatchObject({ details: { id: 'p1', state: 'done', exitCode: 3 } })
  expect(outputOf(await result)).toContain('built in 2s')
})

it('returns the end of a process that ends as a steering message arrives', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm build', cwd: home, conversationId: 5 })
  const { api, inbox } = waiting()
  const call = waitFor(host, { operation: 'wait', id: 'p1' }, api, context)
  await until(() => inbox.listening())
  groups.started[0].print('ok\n')
  groups.started[0].finish(0)
  await inbox.deliver({ items: [{ mode: 'steer' }] })
  const result = await call
  expect(result.details).toMatchObject({ state: 'done', exitCode: 0 })
  expect(result.details?.waited).toBeUndefined()
  expect(outputOf(result)).not.toContain('Interrupted')
})

it('returns the record and the tail at its cap and leaves the process running', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  groups.started[0].print('still building\n')
  const { api } = waiting()
  const result = await waitFor(host, { operation: 'wait', id: 'p1', timeout: 0 }, api, context)
  expect(result.details).toMatchObject({ state: 'running', waited: 'cap' })
  expect(outputOf(result)).toContain('still building')
  expect(outputOf(result)).toContain('p1 is still running after')
  expect(groups.stopped).toEqual([])
  expect(groups.started[0].stops).toBe(0)
})

it('takes the timeout in seconds instead of the cap', async () => {
  const { home, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api } = waiting()
  const result = await waitFor(host, { operation: 'wait', id: 'p1', timeout: 0 }, api, context)
  expect(result.details).toMatchObject({ state: 'running', waited: 'cap' })
})

it('reads its timeout in seconds and refuses one that is not a number of seconds', () => {
  expect(capOf({ operation: 'wait', id: 'p1', timeout: 2 }, 600_000)).toBe(2000)
  expect(capOf({ operation: 'wait', id: 'p1' }, 600_000)).toBe(600_000)
  expect(capOf(undefined, 600_000)).toBe(600_000)
  expect(capOf('wait', 600_000)).toBe(600_000)
  // A timer this long would fire at once: the wait holds the largest delay a timer honors.
  expect(capOf({ timeout: 10_000_000 }, 600_000)).toBe(2_147_483_647)
  expect(() => capOf({ timeout: -1 }, 600_000)).toThrow('Expected a number of seconds')
  expect(() => capOf({ timeout: '2' }, 600_000)).toThrow('Expected a number of seconds')
  expect(() => capOf({ timeout: Number.NaN }, 600_000)).toThrow('Expected a number of seconds')
  expect(() => capOf({ timeout: Number.POSITIVE_INFINITY }, 600_000)).toThrow(
    'Expected a number of seconds',
  )
})

it('writes how long a wait lasted in seconds, minutes or hours', () => {
  expect(spent(18_000)).toBe('18s')
  expect(spent(60_000)).toBe('1m 00s')
  expect(spent(192_000)).toBe('3m 12s')
  expect(spent(3_600_000)).toBe('1h 00m')
  expect(spent(3_900_000)).toBe('1h 05m')
})

it('creates the cancel document of a conversation that has none', async () => {
  const { home, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api, commits } = waiting({ created: false })
  const result = await waitFor(host, { operation: 'wait', id: 'p1', timeout: 0 }, api, context)
  expect(commits).toEqual(['processes.cancelled'])
  expect(result.details).toMatchObject({ waited: 'cap' })
})

it('creates no document while the conversation holds one', async () => {
  const { home, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api, commits } = waiting()
  await waitFor(host, { operation: 'wait', id: 'p1', timeout: 0 }, api, context)
  expect(commits).toEqual([])
})

it('ends at once on a cancel that was made before the wait started', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api } = waiting({ cancelled: { 'call-1': 7 } })
  const result = await waitFor(host, { operation: 'wait', id: 'p1' }, api, context)
  expect(result.details).toMatchObject({ state: 'running', waited: 'cancel' })
  expect(groups.started[0].stops).toBe(0)
})

it('blocks 600 s without a timeout', async () => {
  const { host } = await setup()
  expect(depsOf(host).waitCap).toBe(600_000)
})

it('ends a wait when the user cancels it, and leaves the process running', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  groups.started[0].print('still building\n')
  const { api, cancelled } = waiting()
  const call = waitFor(host, { operation: 'wait', id: 'p1' }, api, context)
  await until(() => cancelled.listening())
  await cancelled.deliver({ calls: { 'call-1': 7 } })
  const result = await call
  expect(result.details).toMatchObject({ state: 'running', waited: 'cancel' })
  // The output keeps its place before the notice, so the model reads the tail the wait collected.
  expect(outputOf(result)).toMatch(
    /still building\n\[Cancelled by the user after \d+s; p1 keeps running\.\]$/,
  )
  expect(groups.started[0].stops).toBe(0)
})

it('keeps the first notice a wait gets', async () => {
  const { home, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api, cancelled, inbox } = waiting()
  const call = waitFor(host, { operation: 'wait', id: 'p1' }, api, context)
  await until(() => cancelled.listening() && inbox.listening())
  await cancelled.deliver({ calls: { 'call-1': 7 } })
  await inbox.deliver({ items: [{ mode: 'steer' }] })
  const result = await call
  expect(result.details).toMatchObject({ waited: 'cancel' })
  expect(outputOf(result)).toContain('Cancelled by the user')
  expect(outputOf(result)).not.toContain('Interrupted by a steering message')
})

it('publishes the record it waits for, so the card shows the command while it blocks', async () => {
  const { home, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api, published } = waiting()
  const call = waitFor(host, { operation: 'wait', id: 'p1', timeout: 0 }, api, context)
  await call
  expect(published[0]).toMatchObject({ id: 'p1', state: 'running', command: 'pnpm test' })
})

it('publishes the running details with stored secret values replaced', async () => {
  const { home, groups, host, deps } = await setup()
  await writeStore(home, [{ name: 'TOKEN', value: 'top-secret-value' }])
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  groups.started[0].print('printed top-secret-value\n')
  const { api, published } = waiting()
  await waitFor(host, { operation: 'wait', id: 'p1', timeout: 0 }, api, context)
  expect(published[0]).toMatchObject({ output: 'printed [secret TOKEN]' })
})

it('ends a wait that the run stops, without stopping the process', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api } = waiting()
  const controller = new AbortController()
  const call = waitFor(host, { operation: 'wait', id: 'p1' }, api, {
    ...context,
    abortSignal: controller.signal,
  })
  await until(() => groups.started.length === 1)
  controller.abort()
  await expect(call).rejects.toThrow('The run was stopped before the process ended')
  expect(groups.started[0].stops).toBe(0)
})

it('ends a wait when a steering message arrives, and leaves the process running', async () => {
  const { home, groups, host, deps } = await setup()
  await start(deps, { command: 'pnpm test', cwd: home, conversationId: 5 })
  const { api, inbox } = waiting()
  const call = waitFor(host, { operation: 'wait', id: 'p1' }, api, context)
  await until(() => inbox.listening())
  await inbox.deliver({ items: [{ mode: 'steer' }] })
  const result = await call
  expect(result.details).toMatchObject({ state: 'running', waited: 'steer' })
  expect(outputOf(result)).toMatch(
    /\[Interrupted by a steering message after \d+s; p1 keeps running\.\]$/,
  )
  expect(groups.started[0].stops).toBe(0)
})

it('marks a cancelled wait and drops the marks of the calls that ended', () => {
  const calls = { 'call-1': 1, 'call-2': 2 }
  markCancelled(calls, new Set(['call-2']), 'call-2', 5)
  expect(calls).toEqual({ 'call-2': 5 })
})

it('keeps the mark of a call that still runs', () => {
  const calls = { 'call-1': 1, 'call-2': 2 }
  markCancelled(calls, new Set(['call-1', 'call-2']), 'call-2', 5)
  expect(calls).toEqual({ 'call-1': 1, 'call-2': 5 })
})

it('refuses to cancel a call that does not run', () => {
  const calls: Record<string, number> = {}
  expect(() => markCancelled(calls, new Set(['call-1']), 'call-9', 5)).toThrow(
    'That process wait is not running',
  )
  expect(calls).toEqual({})
})

/** A host whose one commit reads the live doc the test gives it, and writes the cancel document. */
function cancelling(live: {
  tools?: readonly { name: string; callId: string; status: string }[]
  nestedTools?: readonly { name: string; callId: string; status: string }[]
}) {
  const calls: Record<string, number> = {}
  const host = {
    harness: () => ({
      commit: async (change: (tx: unknown) => unknown) =>
        change({
          doc: async (token: { definition?: { kind?: string } }) =>
            token.definition?.kind === LiveDoc.definition.kind ? live : { calls },
        }),
    }),
  }
  const cancel = (callId: string) =>
    actions.cancel({ callId }, { host, conversationId: 5 } as unknown as ActionContext)
  return { calls, cancel }
}

it('refuses a cancel that names no call', async () => {
  const { calls } = cancelling({ tools: [] })
  await expect(
    actions.cancel({}, { host: {}, conversationId: 5 } as unknown as ActionContext),
  ).rejects.toThrow('Invalid process wait')
  await expect(
    actions.cancel({ callId: 'call-1' }, {
      host: {},
      conversationId: undefined,
    } as unknown as ActionContext),
  ).rejects.toThrow('Invalid process wait')
  expect(calls).toEqual({})
})

it('cancels the wait the live document says runs, and only while it runs', async () => {
  const { calls, cancel } = cancelling({
    tools: [
      { name: 'process', callId: 'call-1', status: 'running' },
      { name: 'process', callId: 'call-2', status: 'done' },
      { name: 'bash', callId: 'call-3', status: 'running' },
    ],
  })
  await cancel('call-1')
  expect(Object.keys(calls)).toEqual(['call-1'])
  await expect(cancel('call-2')).rejects.toThrow('That process wait is not running')
  await expect(cancel('call-3')).rejects.toThrow('That process wait is not running')
})

it('names the wait in what the model reads about the tool', async () => {
  const { host } = await setup()
  const tool = processes(host).tools!.find((item) => item.name === 'process')!
  expect(tool.description).toContain('wait blocks until the process ends')
  expect(tool.description).toContain('instead of sleeping and asking status again')
})

it('refuses a run command when a guard check returns a message, before the process starts', async () => {
  const { host, groups, guards, deps } = await setup()
  const seen: GuardCall[] = []
  guards.register('test', (call) => {
    seen.push(call)
    return call.tool === 'bash' && call.command === 'cat ~/.ultimate/secrets.json'
      ? 'Refused: use the right way'
      : undefined
  })
  const tool = processes(host).tools!.find((item) => item.name === 'process')!
  const created: unknown[] = []
  const api = {
    conversationId: 5,
    callId: 'call-run',
    agent: async () => ({ cwd: host.userHome }),
    createTask: async (...args: unknown[]) => {
      created.push(args)
      return 1
    },
  }
  await expect(
    tool.execute(
      { operation: 'run', command: 'cat ~/.ultimate/secrets.json' },
      api as never,
      context,
    ),
  ).rejects.toThrow('Refused: use the right way')
  expect(seen).toEqual([
    {
      tool: 'bash',
      command: 'cat ~/.ultimate/secrets.json',
      commands: [['cat', '~/.ultimate/secrets.json']],
      conversationId: 5,
      callId: 'call-run',
    },
  ])
  expect(groups.started).toEqual([])
  expect(created).toEqual([])
  expect(await list(deps, 5)).toEqual([])
})

/**
 * A durable runtime with this extension and the conversations of it, on a home of its own: the tasks are real, and
 * only the process groups are a test's.
 */
async function durable(config: { onStart?: (group: Group) => void } = {}) {
  const root = await temp('ultimate-processes-')
  await mkdir(join(root, 'agents'), { recursive: true })
  const userHome = await temp()
  const faux = fauxProvider()
  const prepared = await prepareHarness({
    ultimateRoot: root,
    userHome,
    home: join(root, 'home'),
    faux,
  })
  const groups = fake(config)
  const provided = new Map<string, unknown>([[ProcessLaunchers.name, groups.launcher]])
  const resources = new Map<string, unknown>()
  let opened: Awaited<ReturnType<typeof prepared.open>>
  const events = eventHost(() => opened.harness, 'processes')
  const host = {
    ...prepared,
    agentFolders: () => [],
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onClose: () => {},
    onOpen: () => {},
    onRelease: () => {},
    onReady: () => {},
    notice: () => {},
    metadata: Metadata,
    projectSetup: async () => ({ decision: false }),
    extensions: () => [],
    harness: () => opened.harness,
    ...events,
    ...apis(provided),
  }
  const guards = guardService(host)
  provided.set(ToolGuards.name, guards)
  const facets = host as unknown as ExtensionHost
  prepared.registry.install(processes(facets))
  prepared.registry.install(conversations(facets))
  opened = await prepared.open()
  await events.start()
  return {
    opened,
    root,
    userHome,
    host: facets,
    groups,
    guards,
    faux,
    deps: { ...depsOf(facets), settleWait: 0 },
    close: () => opened.close(),
  }
}

/** The entries of conversation `id`, oldest first. */
const entriesOf = async (opened: Awaited<ReturnType<typeof durable>>['opened'], id: number) =>
  (
    await (await opened.harness.conversation(id as never, context))!.entries(
      {},
      200,
      undefined,
      context,
    )
  ).items

/** The first entry of `kind` in conversation `id`, as soon as it is there. */
async function entryWhen(
  opened: Awaited<ReturnType<typeof durable>>['opened'],
  id: number,
  kind: string,
) {
  let found: EntryRecord | undefined
  await until(async () => {
    found = (await entriesOf(opened, id)).find((entry) => entry.kind === kind)
    return found !== undefined
  })
  if (!found) throw new Error(`No ${kind} entry in conversation ${id}`)
  return found
}

/** Watch the process of `record` from `conversation`, as the `process` tool does after a start. */
const watch = (
  opened: Awaited<ReturnType<typeof durable>>['opened'],
  host: ExtensionHost,
  conversation: number,
  record: { id: string; command: string },
) =>
  opened.harness.commit(
    (tx) =>
      tx.createTask(
        runTask(host),
        { id: record.id, command: record.command },
        {
          conversationId: conversation as never,
          ownership: { kind: 'conversation' },
          background: true,
        },
      ),
    context,
  )

/** Resolve once one task of this conversation runs, so the watch is live before the test ends the process. */
const watching = async (opened: Awaited<ReturnType<typeof durable>>['opened']) =>
  until(async () => {
    const { tasks } = await opened.harness.inspect(context)
    return tasks.some(({ record }) => record.state.status === 'running')
  })

it('stops the processes of the conversation that concludes, and no other', async () => {
  const { opened, root, host, groups, deps, close } = await durable()
  try {
    const [mine, other] = await opened.harness.commit(async (tx) => {
      const one = await tx.createConversation({ ownership: { kind: 'ownerless' } })
      const two = await tx.createConversation({ ownership: { kind: 'ownerless' } })
      return [one.id, two.id]
    }, context)
    const first = await start(deps, { command: 'mine', cwd: root, conversationId: mine })
    const second = await start(deps, { command: 'other', cwd: root, conversationId: other })
    await opened.harness.commit(async (tx) => {
      for (const [id, conversation] of [
        [first.id, mine],
        [second.id, other],
      ] as const)
        await tx.createTask(
          runTask(host),
          { id, command: id },
          { conversationId: conversation, ownership: { kind: 'conversation' }, background: true },
        )
    }, context)
    opened.harness.resume()
    // The panel lists a process while its task runs: both must be live before the conclusion.
    await until(async () => {
      const { tasks } = await opened.harness.inspect(context)
      return tasks.filter(({ record }) => record.state.status === 'running').length === 2
    })
    await host.need(ConversationsApi).conclude([mine], {}, context)
    expect(groups.started.map((group) => group.stops)).toEqual([1, 0])
    expect(await read(deps, first.id)).toMatchObject({
      state: 'stopped',
      reason: 'stopped when the conversation concluded',
    })
    expect(await read(deps, second.id)).toMatchObject({ state: 'running' })
  } finally {
    await close()
  }
})

it('gives the Tasks panel the command its row is named after', async () => {
  const { opened, root, host, deps, close } = await durable()
  try {
    const [conversation] = await opened.harness.commit(async (tx) => {
      const one = await tx.createConversation({ ownership: { kind: 'ownerless' } })
      return [one.id]
    }, context)
    const record = await start(deps, {
      command: 'pnpm dev',
      cwd: root,
      conversationId: conversation,
    })
    const id = await opened.harness.commit(
      (tx) =>
        tx.createTask(
          runTask(host),
          { id: record.id, command: record.command },
          { conversationId: conversation, ownership: { kind: 'conversation' }, background: true },
        ),
      context,
    )
    // What the panel asks the tasks extension, which reads the task's input and never the record.
    const facts = await taskActions.describe({ ids: [id] }, { host } as unknown as ActionContext)
    expect(facts[String(id)]).toEqual({ command: 'pnpm dev' })
  } finally {
    await close()
  }
})

it('tells the conversation when a process it watched ends, and starts its run', async () => {
  const { opened, root, userHome, host, groups, deps, faux, close } = await durable()
  try {
    faux.setResponses([fauxAssistantMessage('noted')])
    const model = faux.getModel()
    const conversation = (
      await opened.harness.createConversation(
        {
          ownership: { kind: 'ownerless' },
          agent: { model: { provider: model.provider, modelId: model.id } },
        },
        context,
      )
    ).id
    const record = await start(deps, {
      command: 'pnpm test',
      cwd: root,
      conversationId: conversation,
    })
    await watch(opened, host, conversation, record)
    await writeStore(userHome, [{ name: 'TOKEN', value: 'top-secret-value' }])
    opened.harness.resume()
    await watching(opened)
    groups.started[0].print('1 failed: top-secret-value\n')
    groups.started[0].finish(1)
    const ended = await entryWhen(opened, conversation, 'processes.ended')
    // One input, not one per poll of the record.
    expect(
      (await entriesOf(opened, conversation)).filter((entry) => entry.kind === 'processes.ended'),
    ).toHaveLength(1)
    expect(ended.data).toMatchObject({
      id: 'p1',
      state: 'done',
      exitCode: 1,
      output: '1 failed: [secret TOKEN]',
    })
    // What the model reads: how it ended, how long it ran, and where the whole tail is.
    const said = JSON.stringify(ended.model)
    expect(said).toContain('ended with exit code 1 after')
    expect(said).toMatch(/ended with exit code 1 after \d+s\./)
    // The operations the model can read more with, in the same message.
    expect(said).toContain('operation')
    expect(said).toContain('output')
    // The input starts a run in the idle conversation.
    await entryWhen(opened, conversation, 'pi.assistant')
  } finally {
    await close()
  }
})

it('tells the conversation when the user kills a process it watches', async () => {
  const { opened, root, host, deps, close } = await durable()
  try {
    const [conversation] = await opened.harness.commit(
      async (tx) => [(await tx.createConversation({ ownership: { kind: 'ownerless' } })).id],
      context,
    )
    const record = await start(deps, {
      command: 'pnpm dev',
      cwd: root,
      conversationId: conversation,
    })
    await watch(opened, host, conversation, record)
    opened.harness.resume()
    await watching(opened)
    await actions.kill({ id: record.id }, { host } as unknown as ActionContext)
    expect((await entryWhen(opened, conversation, 'processes.ended')).data).toMatchObject({
      state: 'stopped',
      reason: 'killed',
    })
  } finally {
    await close()
  }
})

it('sends nothing for a process that ended inside its own run call', async () => {
  const { opened, root, host, close } = await durable({
    onStart: (group) => {
      group.print('done\n')
      group.finish(0)
    },
  })
  try {
    const [conversation] = await opened.harness.commit(
      async (tx) => [(await tx.createConversation({ ownership: { kind: 'ownerless' } })).id],
      context,
    )
    const created: unknown[] = []
    const api = {
      conversationId: conversation,
      callId: 'call-run',
      agent: async () => ({ cwd: root }),
      createTask: async (...args: unknown[]) => {
        created.push(args)
        return 1
      },
    }
    const tool = processes(host).tools!.find((item) => item.name === 'process')!
    const result = await tool.execute(
      { operation: 'run', command: 'pnpm build' },
      api as never,
      context,
    )
    // The result carries the end already, so the call creates no task to watch it.
    expect(result.details).toMatchObject({ state: 'done', exitCode: 0 })
    expect(created).toEqual([])
    const entries = await entriesOf(opened, conversation)
    expect(entries.some((entry) => entry.kind === 'processes.ended')).toBe(false)
  } finally {
    await close()
  }
})

it('sends nothing when the conversation concludes while its process runs', async () => {
  const { opened, root, host, deps, close } = await durable()
  try {
    const [conversation] = await opened.harness.commit(
      async (tx) => [(await tx.createConversation({ ownership: { kind: 'ownerless' } })).id],
      context,
    )
    const watched = await start(deps, {
      command: 'pnpm dev',
      cwd: root,
      conversationId: conversation,
    })
    await watch(opened, host, conversation, watched)
    opened.harness.resume()
    await watching(opened)
    await host.need(ConversationsApi).conclude([conversation], {}, context)
    // Its task stops with the conclusion, and the end it would have reported stays unsaid.
    await until(async () => {
      const { tasks } = await opened.harness.inspect(context)
      return !tasks.some(({ record }) => record.kind === 'processes.run')
    })
    const entries = await entriesOf(opened, conversation)
    expect(entries.some((entry) => entry.kind === 'processes.ended')).toBe(false)
  } finally {
    await close()
  }
})
