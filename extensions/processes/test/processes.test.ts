import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { expect, it } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, eventHost, temp, until } from '@ultimate/test/helpers.ts'
import { prepareHarness, context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import conversations from '@ultimate/ext/conversations/server.ts'
import { ProcessLaunchers } from '../api.ts'
import type { Launch, Launcher, Running } from '../api.ts'
import { KILLED_REASON, linesOf, list, read, settle, start, stop } from '../runner.ts'
import processes, { actions, depsOf, runTask } from '../server.ts'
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

/** A host of its own: a record store, a launcher that starts nothing, and its own close. */
async function setup(config: { onStart?: (group: Group) => void } = {}) {
  const home = await temp()
  const groups = fake(config)
  const resources = new Map<string, unknown>()
  const closes: (() => Promise<void>)[] = []
  const host = {
    userHome: home,
    home: join(home, 'state'),
    want: () => groups.launcher,
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
  }
  const live = depsOf(host as unknown as ExtensionHost)
  // A fast test waits for nothing: `run` reports a process it started at once, whether it ended or not.
  const deps = { ...live, settleWait: 0 }
  const action = (name: keyof typeof actions, args: unknown) =>
    actions[name](args as never, { host, conversationId: 5 } as unknown as ActionContext)
  return {
    home,
    host,
    groups,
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

it('fails an id it does not know', async () => {
  const { action } = await setup()
  await expect(action('status', { id: 'p9' })).rejects.toThrow('Unknown process: p9')
  await expect(action('output', { id: '../etc' })).rejects.toThrow('Unknown process: ../etc')
})

/**
 * A durable runtime with this extension and the conversations of it, on a home of its own: the tasks are real, and
 * only the process groups are a test's.
 */
async function durable() {
  const root = await temp('ultimate-processes-')
  await mkdir(join(root, 'agents'), { recursive: true })
  const userHome = await temp()
  const prepared = await prepareHarness({
    ultimateRoot: root,
    userHome,
    home: join(root, 'home'),
    faux: fauxProvider(),
  })
  const groups = fake()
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
  const facets = host as unknown as ExtensionHost
  prepared.registry.install(processes(facets))
  prepared.registry.install(conversations(facets))
  opened = await prepared.open()
  await events.start()
  return {
    opened,
    root,
    host: facets,
    groups,
    deps: { ...depsOf(facets), settleWait: 0 },
    close: () => opened.close(),
  }
}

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
