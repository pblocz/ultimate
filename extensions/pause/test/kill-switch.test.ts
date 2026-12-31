import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { obj } from '@earendil-works/pi-schema'
import {
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
  fauxProvider,
} from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import {
  configure,
  defineExtension,
  defineTask,
  defineTool,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import { InboxDoc } from '@earendil-works/pi-durable'
import type { ConversationId, Conversation, TaskId } from '@earendil-works/pi-durable'
import { afterEach, expect, it } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { prepareHarness } from '@ultimate/server/harness.ts'
import type { OpenHost } from '@ultimate/server/harness.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { UiState } from '@ultimate/server/ui-state.ts'
import pauseExtension, { actions as pauseActions, docs, userActions } from '../server.ts'
import { PauseApi } from '../api.ts'
import type { PauseService } from '../api.ts'
import { temp, removeTemps, until } from '@ultimate/test/helpers.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import type { SubagentsService } from '@ultimate/ext/subagents/api.ts'
import conversationsExtension from '@ultimate/ext/conversations/server.ts'
import { ConversationsApi, OnConclude, Previews, Release } from '@ultimate/ext/conversations/api.ts'
import type { ConversationsService } from '@ultimate/ext/conversations/api.ts'
import { ConversationResumeAction, PausedConversationsDoc, StopAllAction } from '../refs.ts'
import type { PausedConversationsState } from '../refs.ts'

const model = { provider: 'faux', modelId: 'faux-1' }

const hosts: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of hosts.splice(0)) await close()
  await removeTemps()
})

/** A faux response that stays in flight until its request aborts, as a model answer does mid-run. */
const inFlight = (): FauxResponseFactory => (_context, options) =>
  new Promise((resolve) => {
    const finish = () => resolve(fauxAssistantMessage('', { stopReason: 'aborted' }))
    if (options?.signal?.aborted) finish()
    else options?.signal?.addEventListener('abort', finish, { once: true })
  })

const anAnswer =
  (text: string): FauxResponseFactory =>
  () =>
    fauxAssistantMessage([fauxText(text)])

interface TreeOptions {
  /** Called in the tool `work` before it waits, with the call's abort signal. */
  onWork?: (signal: AbortSignal | undefined) => void
}

async function fixture(options: TreeOptions = {}) {
  const home = await temp('ultimate-pause-kill-')
  await mkdir(join(home, '.pi'), { recursive: true })
  await writeFile(join(home, '.pi/settings.json'), JSON.stringify({ retry: { baseDelayMs: 1 } }))
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test' }),
  )
  const prepared = await prepareHarness({
    ultimateRoot: home,
    projectRoot: home,
    userHome: home,
    home,
    faux: fauxProvider(),
  })
  const services = new Map<string, unknown>()
  const calls = {
    previews: [] as number[][],
    releases: [] as number[][],
    concludes: 0,
    notices: [] as string[],
  }
  const openers: (() => Promise<void> | void)[] = []
  const closers: (() => Promise<void> | void)[] = []
  const resources = new Map<string, unknown>()
  let opened: OpenHost | undefined
  const host = {
    ...prepared,
    metadata: Metadata,
    harness: () => opened!.harness,
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onOpen: (callback: () => Promise<void> | void) => void openers.push(callback),
    onClose: (callback: () => Promise<void> | void) => void closers.push(callback),
    onRelease: () => {},
    implement: (api: { name: string }, value: unknown) => void services.set(api.name, value),
    want: (api: { name: string }) => services.get(api.name),
    need: (api: { name: string }) =>
      new Proxy(
        {},
        { get: (_, key) => (services.get(api.name) as Record<string | symbol, unknown>)?.[key] },
      ),
    notice: (message: string) => void calls.notices.push(message),
    emit: async () => {},
    doc: () => undefined,
    conversations: () => [],
    extensions: () => [],
    projectSettings: async () => ({}),
  } as unknown as ExtensionHost

  services.set(Previews.name, {
    stop: async (ids: number[]) => {
      calls.previews.push([...ids])
      return []
    },
  })
  services.set(Release.name, {
    release: async (ids: number[]) => {
      calls.releases.push([...ids])
      return []
    },
  })
  services.set(OnConclude.name, {
    prepare: async () => {
      calls.concludes++
      return async () => {}
    },
  })
  services.set(SubagentsApi.name, {
    defaultConversation: async () => undefined,
  } satisfies Partial<SubagentsService>)

  let workAborted = 0
  let processAborted = 0
  const terminal = {
    status: 'terminal' as const,
    outcome: { status: 'completed' as const, result: null },
  }
  const aborted = {
    status: 'terminal' as const,
    outcome: { status: 'aborted' as const },
  }
  let slowEntered!: () => void
  const slowEnteredPromise = new Promise<void>((resolve) => (slowEntered = resolve))
  const slowGate = Promise.withResolvers<void>()
  const SlowAbort = defineTask<null, { phase: 'wait' }, null>({
    name: 'kill-test.slow-abort',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: async (task, runtime, ctx) => {
      slowEntered()
      await slowGate.promise
      await runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx)
    },
  })
  const Work = defineTask<null, { phase: 'wait' }, null>({
    name: 'kill-test.work',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async () => {
        await new Promise<void>(() => {})
      },
    },
    abort: (task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  const Anchor = defineTask<null, { phase: 'wait' }, null>({
    name: 'kill-test.anchor',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: (task, runtime, ctx) => runtime.commit(() => aborted, ctx),
  })
  const Process = defineTask<null, { phase: 'wait' }, null>({
    name: 'processes.run',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: (task, runtime, ctx) => {
      processAborted++
      return runtime.commit(() => aborted, ctx)
    },
  })
  const Deliver = defineTask<{ to: ConversationId; text: string }, { phase: 'deliver' }, null>({
    name: 'kill-test.deliver',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async (task, runtime, ctx) => {
        const target = (await runtime.conversation(task.input.to, ctx))!
        await target.submit({ type: 'input', content: task.input.text }, ctx)
        await runtime.commit(() => terminal, ctx)
      },
    },
    abort: (task, runtime, ctx) => runtime.commit(() => aborted, ctx),
  })
  const Reporter = defineTask<
    { parent: ConversationId; childTask: TaskId; order?: true },
    { phase: 'deliver' },
    null
  >({
    name: 'ultimate.subagent-reporter',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async (task, runtime, ctx) => {
        if (task.input.order) {
          await runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'deliver' }, ctx)
          return
        }
        await runtime.waitForTask(task.input.childTask, ctx)
        const parent = (await runtime.conversation(task.input.parent, ctx))!
        await parent.submit({ type: 'input', content: 'child report' }, ctx)
        await runtime.commit(() => terminal, ctx)
      },
    },
    abort: async (task, runtime, ctx) => {
      if (task.input.order) {
        reporterStarted()
        await reporterGate.promise
      }
      await runtime.commit(() => aborted, ctx)
    },
  })
  let reporterStarted!: () => void
  const reporterStartedPromise = new Promise<void>((resolve) => (reporterStarted = resolve))
  const reporterGate = Promise.withResolvers<void>()
  let watchdogStarted!: () => void
  const watchdogStartedPromise = new Promise<void>((resolve) => (watchdogStarted = resolve))
  const watchdogGate = Promise.withResolvers<void>()
  let orderObserved: boolean | undefined
  const OrderRun = defineTask<{ reporter: TaskId; watchdog: TaskId }, { phase: 'wait' }, null>({
    name: 'kill-test.order-run',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: async (task, runtime, ctx) => {
      const record = await opened!.harness.getTask(task.input.reporter, ctx)
      const watchdog = await opened!.harness.getTask(task.input.watchdog, ctx)
      orderObserved = record?.state.status === 'terminal' && watchdog?.state.status === 'terminal'
      await runtime.commit(() => aborted, ctx)
    },
  })
  const OtherRoot = defineTask<{ conversation: ConversationId }, { phase: 'wait' }, null>({
    name: 'kill-test.other-root',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: (task, runtime, ctx) => runtime.commit(() => aborted, ctx),
  })
  const SpawnOnAbort = defineTask<
    { parent: ConversationId; spawn?: 'both' | 'watchdog' },
    { phase: 'wait' },
    null
  >({
    name: 'kill-test.spawn-on-abort',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: async (task, runtime, ctx) => {
      await runtime.commit(async (tx) => {
        if (task.input.spawn !== 'watchdog')
          await tx.createTask(Anchor, null, {
            conversationId: task.input.parent,
            ownership: { kind: 'conversation' },
            background: true,
          })
        await tx.createTask(
          WatchdogRetry,
          { conversation: task.input.parent, childTask: 0 as TaskId },
          {
            conversationId: ROOT_CONVERSATION_ID,
            ownership: { kind: 'conversation' },
            background: true,
          },
        )
        return aborted
      }, ctx)
    },
  })
  const WatchdogRetry = defineTask<
    { conversation: ConversationId; childTask: TaskId; order?: true },
    { phase: 'wait' | 'retry' },
    null
  >({
    name: 'watchdog.failure',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async (task, runtime, ctx) => {
        if (task.input.childTask === 0)
          return runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'retry' }, ctx)
        await runtime.waitForTask(task.input.childTask, ctx)
        await runtime.commit(() => ({ status: 'running', checkpoint: { phase: 'retry' } }), ctx)
      },
      retry: async (task, runtime, ctx) => {
        const target = (await runtime.conversation(task.input.conversation, ctx))!
        await target.submit({ type: 'input', content: 'watchdog retry' }, ctx)
        await runtime.commit(() => terminal, ctx)
      },
    },
    abort: async (task, runtime, ctx) => {
      if (task.input.order) {
        watchdogStarted()
        await watchdogGate.promise
      }
      await runtime.commit(() => aborted, ctx)
    },
  })
  prepared.registry.install(
    defineExtension({
      name: 'kill-test',
      tasks: [
        Work,
        Anchor,
        SlowAbort,
        Process,
        Deliver,
        Reporter,
        WatchdogRetry,
        SpawnOnAbort,
        OtherRoot,
        OrderRun,
      ],
      tools: [
        defineTool({
          name: 'work',
          description: 'Work until aborted',
          parameters: obj({}),
          execute: async (_args, _api, ctx) => {
            options.onWork?.(ctx.abortSignal)
            await new Promise<void>((resolve, reject) => {
              const abort = () => {
                workAborted++
                reject(new Error('aborted'))
              }
              if (ctx.abortSignal?.aborted) abort()
              else ctx.abortSignal?.addEventListener('abort', abort, { once: true })
            })
            return { output: [{ type: 'text', text: 'worked' }] }
          },
        }),
      ],
    }),
  )
  prepared.registry.install(conversationsExtension(host))
  prepared.registry.install(pauseExtension(host))

  const open = async () => {
    opened = await prepared.open(false)
    for (const callback of openers) await callback()
    opened.harness.resume()
    return opened
  }
  const close = async () => {
    if (!opened) return
    for (const callback of closers) await callback()
    await opened.close()
    opened = undefined
  }
  hosts.push(close)
  await open()

  const harness = () => opened!.harness
  const action = (name: 'state' | 'pause' | 'play' | 'stopAll' | 'resume', args?: unknown) =>
    pauseActions[name](args as never, { host } as unknown as ActionContext)
  const paused = (): PauseService => services.get(PauseApi.name) as PauseService

  /** A top-level conversation with the faux model, optionally owned by a task of `owner`. */
  const conversation = async (owner?: ConversationId, title?: string) => {
    return harness().commit(async (tx) => {
      const anchor =
        owner === undefined
          ? undefined
          : await tx.createTask(Anchor, null, {
              conversationId: owner,
              ownership: { kind: 'conversation' },
              background: true,
            })
      const created = await tx.createConversation({
        ownership: anchor === undefined ? { kind: 'ownerless' } : { kind: 'task', taskId: anchor },
      })
      await configure(tx, created.id, { model })
      if (title) Object.assign(await tx.doc(Metadata, created.id), { title })
      return created.id
    }, context)
  }
  const conversationOf = async (id: ConversationId): Promise<Conversation> =>
    (await harness().conversation(id, context))!
  const submit = async (id: ConversationId, content: string) =>
    (await conversationOf(id)).submit({ type: 'input', content }, context)
  const tasks = async () => (await harness().inspect(context)).tasks
  const liveTasksIn = async (ids: readonly number[]) =>
    (await tasks()).filter(
      ({ record }) =>
        ids.includes(record.conversationId) &&
        record.state.status !== 'terminal' &&
        record.kind !== 'conversations.summary',
    )
  const pausedDoc = async () =>
    ((await harness().snapshot(docs[1], ROOT_CONVERSATION_ID, context)) ??
      {}) as PausedConversationsState
  const startSlowAbort = (conversationId: ConversationId) =>
    harness().commit(
      (tx) =>
        tx.createTask(SlowAbort, null, {
          conversationId,
          ownership: { kind: 'conversation' },
        }),
      context,
    )
  const startSpawnOnAbort = (parent: ConversationId, spawn?: 'both' | 'watchdog') =>
    harness().commit(
      (tx) =>
        tx.createTask(
          SpawnOnAbort,
          { parent, ...(spawn ? { spawn } : {}) },
          { conversationId: parent, ownership: { kind: 'conversation' }, background: true },
        ),
      context,
    )
  const startOrder = (conversationId: ConversationId) =>
    harness().commit(async (tx) => {
      const reporter = await tx.createTask(
        Reporter,
        { parent: conversationId, childTask: 0 as TaskId, order: true },
        { conversationId, ownership: { kind: 'conversation' }, background: true },
      )
      const watchdog = await tx.createTask(
        WatchdogRetry,
        { conversation: conversationId, childTask: 0 as TaskId, order: true },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      )
      await tx.createTask(
        OrderRun,
        { reporter, watchdog },
        { conversationId, ownership: { kind: 'conversation' } },
      )
      return reporter
    }, context)
  const startSummary = (conversationId: ConversationId, generation: TaskId) => {
    const task = prepared.registry.snapshot().task('conversations.summary')!
    return harness().commit(
      (tx) =>
        tx.createTask(task as never, { revision: 0, inputs: [], generation } as never, {
          conversationId,
          ownership: { kind: 'conversation' },
          background: true,
        }),
      context,
    )
  }
  const startOtherRoot = (target: ConversationId) =>
    harness().commit(
      (tx) =>
        tx.createTask(
          OtherRoot,
          { conversation: target },
          {
            conversationId: ROOT_CONVERSATION_ID,
            ownership: { kind: 'conversation' },
            background: true,
          },
        ),
      context,
    )
  const startForeground = (conversationId: ConversationId) =>
    harness().commit(
      (tx) =>
        tx.createTask(Anchor, null, {
          conversationId,
          ownership: { kind: 'conversation' },
        }),
      context,
    )
  const startProcess = (conversationId: ConversationId) =>
    harness().commit(
      (tx) =>
        tx.createTask(Process, null, {
          conversationId,
          ownership: { kind: 'conversation' },
          background: true,
        }),
      context,
    )
  const deliver = (from: ConversationId, to: ConversationId, text: string) =>
    harness().commit(
      (tx) =>
        tx.createTask(
          Deliver,
          { to, text },
          { conversationId: from, ownership: { kind: 'conversation' }, background: true },
        ),
      context,
    )
  const startReporter = (parent: ConversationId, childTask: TaskId) =>
    harness().commit(
      (tx) =>
        tx.createTask(
          Reporter,
          { parent, childTask },
          { conversationId: parent, ownership: { kind: 'conversation' }, background: true },
        ),
      context,
    )
  const startWatchdog = (target: ConversationId, childTask: TaskId) =>
    harness().commit(
      (tx) =>
        tx.createTask(
          WatchdogRetry,
          { conversation: target, childTask },
          {
            conversationId: ROOT_CONVERSATION_ID,
            ownership: { kind: 'conversation' },
            background: true,
          },
        ),
      context,
    )
  const entryTexts = async (id: ConversationId, kind: string) =>
    (await (await conversationOf(id)).context(context)).entries
      .filter((entry) => entry.kind === kind)
      .map((entry) => textOf(entry.model?.[0]?.content))
  const taskRecord = (id: TaskId) => harness().getTask(id, context)

  return {
    home,
    prepared,
    calls,
    host,
    action,
    paused,
    conversation,
    conversationOf,
    submit,
    tasks,
    liveTasksIn,
    pausedDoc,
    startSlowAbort,
    startSpawnOnAbort,
    startForeground,
    startOtherRoot,
    startOrder,
    startSummary,
    reporterStarted: reporterStartedPromise,
    watchdogStarted: watchdogStartedPromise,
    releaseOrder: () => {
      reporterGate.resolve()
      watchdogGate.resolve()
    },
    get orderObserved() {
      return orderObserved
    },
    services,
    startProcess,
    deliver,
    startReporter,
    startWatchdog,
    entryTexts,
    taskRecord,
    slowEntered: slowEnteredPromise,
    releaseSlow: () => slowGate.resolve(),
    get opened() {
      return opened!
    },
    get harness() {
      return harness()
    },
    get workAborted() {
      return workAborted
    },
    get processAborted() {
      return processAborted
    },
    open,
    close,
  }
}

it('defines the paused conversations document as a root-scoped latest document', () => {
  expect(PausedConversationsDoc.kind).toBe('pause.conversations')
  expect(StopAllAction).toMatchObject({ extension: 'pause', name: 'stopAll' })
  expect(ConversationResumeAction).toMatchObject({ extension: 'pause', name: 'resume' })
  expect(docs[1].definition).toMatchObject({
    kind: 'pause.conversations',
    version: 1,
    scope: 'conversation',
    history: 'latest',
    fork: 'initial',
  })
  expect((docs[1].definition.checkpointWhen as () => boolean)()).toBe(false)
  expect((docs[1].definition.initial as () => unknown)()).toEqual({})
})

it('stops the conversation and all its subagents at every depth, including one started during the stop', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([inFlight(), inFlight(), inFlight()])
  const parent = await f.conversation(undefined, 'parent')
  const child = await f.conversation(parent, 'child')
  const grandchild = await f.conversation(child, 'grandchild')
  const parentRun = await f.submit(parent, 'parent work')
  await until(() => f.prepared.faux!.state.callCount === 1)
  await f.submit(child, 'child work')
  await until(() => f.prepared.faux!.state.callCount === 2)
  await f.submit(grandchild, 'grandchild work')
  await until(() => f.prepared.faux!.state.callCount === 3)
  await f.startSlowAbort(parent)

  // A child starts while the stop waits for a task to end.
  const stopping = f.action('stopAll', { id: parent })
  await f.slowEntered
  expect((await f.pausedDoc()).paused?.[parent]?.tree).toEqual(
    [parent, child, grandchild].toSorted((a, b) => a - b),
  )
  f.prepared.faux!.appendResponses([inFlight()])
  const late = await f.conversation(parent, 'late child')
  await f.submit(late, 'late work')
  await until(() => f.prepared.faux!.state.callCount === 4)
  f.releaseSlow()

  await stopping
  expect((await f.pausedDoc()).paused?.[parent]?.tree).toEqual(
    [parent, child, grandchild, late].toSorted((a, b) => a - b),
  )
  expect(await f.liveTasksIn([parent, child, grandchild, late])).toEqual([])
  const calls = f.prepared.faux!.state.callCount
  expect(calls).toBe(4)
  for (let turn = 0; turn < 20; turn++) await new Promise((resolve) => setImmediate(resolve))
  expect(f.prepared.faux!.state.callCount).toBe(calls)
  expect((await parentRun.status(context)).status).toBe('unanswered')
})

const textOf = (content: unknown) => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .flatMap((part) =>
      part && typeof part === 'object' && 'text' in part ? [String(part.text)] : [],
    )
    .join('')
}

const tick = async (rounds = 20) => {
  for (let turn = 0; turn < rounds; turn++) await new Promise((resolve) => setImmediate(resolve))
}

it('ends running processes and tool calls of the tree with the kill switch', async () => {
  const started = Promise.withResolvers<void>()
  const f = await fixture({
    onWork: (signal) => {
      expect(signal?.aborted).toBe(false)
      started.resolve()
    },
  })
  f.prepared.faux!.setResponses([
    () => fauxAssistantMessage([fauxToolCall('work', {})], { stopReason: 'toolUse' }),
  ])
  const parent = await f.conversation(undefined, 'parent')
  await f.submit(parent, 'run work')
  await started.promise
  const processId = await f.startProcess(parent)
  await until(async () => (await f.tasks()).some(({ record }) => record.kind === 'processes.run'))
  const toolId = (await f.tasks()).find(({ record }) => record.kind === 'pi.tool')!.record.id
  await f.action('stopAll', { id: parent })
  expect(f.workAborted).toBe(1)
  expect(f.processAborted).toBe(1)
  expect((await f.taskRecord(processId))?.state).toMatchObject({
    status: 'terminal',
    outcome: { status: 'aborted' },
  })
  expect((await f.taskRecord(toolId))?.state).toMatchObject({
    status: 'terminal',
    outcome: { status: 'aborted' },
  })
})

it('drops the queued inputs of the conversation and its subagents', async () => {
  const started = Promise.withResolvers<void>()
  let count = 0
  const f = await fixture({
    onWork: () => {
      count++
      if (count === 2) started.resolve()
    },
  })
  f.prepared.faux!.setResponses([
    () => fauxAssistantMessage([fauxToolCall('work', {})], { stopReason: 'toolUse' }),
    () => fauxAssistantMessage([fauxToolCall('work', {})], { stopReason: 'toolUse' }),
    anAnswer('parent should not answer'),
    anAnswer('child should not answer'),
  ])
  const parent = await f.conversation(undefined, 'parent')
  const child = await f.conversation(parent, 'child')
  await f.submit(parent, 'parent work')
  await until(() => count === 1)
  await f.submit(child, 'child work')
  await started.promise
  await f.submit(parent, 'queued parent')
  await f.submit(child, 'queued child')
  const inbox = async (id: ConversationId) =>
    (await f.harness.snapshot(InboxDoc, id, context))?.items ?? []
  await until(async () => (await inbox(parent)).length === 1 && (await inbox(child)).length === 1)
  await f.action('stopAll', { id: parent })
  expect(f.prepared.faux!.state.callCount).toBe(2)
  expect(await inbox(parent)).toEqual([])
  expect(await inbox(child)).toEqual([])
  await f.action('resume', { id: parent })
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(2)
})

it('stops the tree previews without concluding the conversation or releasing its checkout', async () => {
  const f = await fixture()
  const parent = await f.conversation(undefined, 'parent')
  const child = await f.conversation(parent, 'child')
  const tree = [parent, child].toSorted((a, b) => a - b)
  await f.action('stopAll', { id: parent })
  expect(f.calls.previews).toEqual([tree])
  expect(f.calls.concludes).toBe(0)
  expect(f.calls.releases).toEqual([])
  expect((await f.prepared.uiState(context))['ext.conversations.concluded']).toBeUndefined()
  const paused = (await f.pausedDoc()).paused?.[parent]
  expect(paused?.tree).toEqual(tree)
  // Pausing a paused conversation changes nothing and stops no second time.
  await f.action('stopAll', { id: parent })
  expect((await f.pausedDoc()).paused?.[parent]).toEqual(paused)
  expect(f.calls.previews).toEqual([tree])
  // Resuming a conversation that is not paused changes nothing.
  const other = await f.conversation(undefined, 'other')
  const resumed = (await f.action('resume', { id: other })) as PausedConversationsState
  expect(resumed.paused?.[other]).toBeUndefined()
  expect(userActions).toEqual(expect.arrayContaining(['stopAll', 'resume']))
})

it('holds a user message and a message from another conversation until Resume, then answers both in order', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([anAnswer('first answer'), anAnswer('second answer')])
  const target = await f.conversation(undefined, 'target')
  const other = await f.conversation(undefined, 'other')
  await f.action('stopAll', { id: target })
  await f.submit(target, 'from the user')
  await f.deliver(other, target, 'from another conversation')
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(0)
  await f.action('resume', { id: target })
  await until(() => f.prepared.faux!.state.callCount === 2)
  await (await f.conversationOf(target)).waitForIdle(context)
  const entries = (await (await f.conversationOf(target)).context(context)).entries
  const assistant = entries
    .filter((entry) => entry.kind === 'pi.assistant')
    .map((entry) => textOf(entry.model?.[0]?.content))
  expect(assistant).toEqual(['first answer', 'second answer'])
  const inputs = entries
    .filter((entry) => entry.kind === 'pi.user')
    .map((entry) => textOf(entry.model?.[0]?.content))
  expect(inputs).toEqual(['from the user', 'from another conversation'])
})

it('leaves other conversations running while one is paused', async () => {
  const f = await fixture()
  const paused = await f.conversation(undefined, 'paused')
  const other = await f.conversation(undefined, 'other')
  await f.action('stopAll', { id: paused })
  const delayed = Promise.withResolvers<ReturnType<typeof fauxAssistantMessage>>()
  f.prepared.faux!.setResponses([() => delayed.promise])
  const firstRun = await f.submit(other, 'long work')
  await until(() => f.prepared.faux!.state.callCount === 1)
  expect(
    (await f.liveTasksIn([other])).some(
      ({ record }) => record.kind === 'pi.generation' && record.state.status === 'running',
    ),
  ).toBe(true)
  delayed.resolve(fauxAssistantMessage([fauxText('first done')]))
  expect((await firstRun.wait(context)).status).toBe('done')
  expect(await f.entryTexts(other, 'pi.assistant')).toContain('first done')
  f.prepared.faux!.appendResponses([anAnswer('second done')])
  const secondRun = await f.submit(other, 'another message')
  expect((await secondRun.wait(context)).status).toBe('done')
  expect(f.prepared.faux!.state.callCount).toBe(2)
})

it('keeps host Pause and a conversation pause independent', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([anAnswer('finally runs')])
  const paused = await f.conversation(undefined, 'paused')
  await f.action('stopAll', { id: paused })
  const run = await f.submit(paused, 'wait for both')
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(0)
  await f.action('pause')
  expect(f.paused().paused()).toBe(true)
  await f.action('play')
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(0)
  await f.action('pause')
  await f.action('resume', { id: paused })
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(0)
  await f.action('play')
  expect(await run.wait(context)).toMatchObject({ status: 'done' })
  expect(f.prepared.faux!.state.callCount).toBe(1)
})

it('keeps a paused conversation paused across a restart and runs its queued message after Resume', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([anAnswer('parent after'), anAnswer('child after')])
  const paused = await f.conversation(undefined, 'paused')
  const child = await f.conversation(paused, 'child')
  await f.action('stopAll', { id: paused })
  await f.submit(paused, 'queued across restart')
  await f.submit(child, 'child queued across restart')
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(0)
  await f.close()
  await f.open()
  await tick()
  expect(f.prepared.faux!.state.callCount).toBe(0)
  expect((await f.pausedDoc()).paused?.[paused]?.tree).toEqual(
    [paused, child].toSorted((a, b) => a - b),
  )
  await f.action('resume', { id: paused })
  await until(() => f.prepared.faux!.state.callCount === 2)
  await (await f.conversationOf(paused)).waitForIdle(context)
  await (await f.conversationOf(child)).waitForIdle(context)
  expect(await f.entryTexts(paused, 'pi.assistant')).toHaveLength(1)
  expect(await f.entryTexts(child, 'pi.assistant')).toHaveLength(1)
})

it('refuses unknown, owned and concluded conversations and changes nothing', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([inFlight()])
  const parent = await f.conversation(undefined, 'parent')
  await f.submit(parent, 'running')
  await until(() => f.prepared.faux!.state.callCount === 1)
  const child = await f.conversation(parent, 'child')
  const concluded = await f.conversation(undefined, 'concluded')
  await f.harness.commit(async (tx) => {
    const ui = await tx.doc(UiState, ROOT_CONVERSATION_ID)
    ui['ext.conversations.concluded'] = [concluded]
  }, context)
  await expect(f.action('stopAll', { id: 999999 })).rejects.toThrow(/Unknown conversation/)
  await expect(f.action('stopAll', { id: child })).rejects.toThrow(/owned/)
  await expect(f.action('stopAll', { id: concluded })).rejects.toThrow(/concluded/)
  await expect(f.action('resume', { id: 999999 })).rejects.toThrow(/Unknown conversation/)
  await expect(f.action('resume', { id: child })).rejects.toThrow(/owned/)
  expect((await f.pausedDoc()).paused).toBeUndefined()
  expect(f.prepared.faux!.state.callCount).toBe(1)
  const running = await f.liveTasksIn([parent])
  expect(running.length).toBeGreaterThan(0)
  expect(running.every(({ record }) => !record.abortRequested)).toBe(true)
  expect(f.calls.previews).toEqual([])
})

it('starts nothing from the stopped tree after Resume: no report, retry or model request', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([inFlight(), inFlight()])
  const parent = await f.conversation(undefined, 'parent')
  const child = await f.conversation(parent, 'child')
  const parentRun = await f.submit(parent, 'parent work')
  await until(() => f.prepared.faux!.state.callCount === 1)
  await f.submit(child, 'child work')
  await until(() => f.prepared.faux!.state.callCount === 2)
  const childTask = (await f.tasks()).find(
    ({ record }) => record.kind === 'pi.generation' && record.conversationId === child,
  )!.record.id
  const reporter = await f.startReporter(parent, childTask)
  const watchdog = await f.startWatchdog(parent, childTask)
  await tick()
  await f.action('stopAll', { id: parent })
  expect((await f.taskRecord(reporter))?.state).toMatchObject({
    status: 'terminal',
    outcome: { status: 'aborted' },
  })
  expect((await f.taskRecord(watchdog))?.state).toMatchObject({
    status: 'terminal',
    outcome: { status: 'aborted' },
  })
  const before = (await (await f.conversationOf(parent)).context(context)).entries.length
  await f.action('resume', { id: parent })
  await tick(30)
  expect((await (await f.conversationOf(parent)).context(context)).entries.length).toBe(before)
  expect(f.prepared.faux!.state.callCount).toBe(2)
  expect((await parentRun.status(context)).status).toBe('unanswered')
})

it('refuses malformed ids and resumes one of several paused conversations, deleting the empty record', async () => {
  const f = await fixture()
  for (const args of [
    null,
    'x',
    [1],
    Object.assign([5], { id: 5 }),
    {},
    { id: 0 },
    { id: 1.5 },
    { id: '1' },
  ]) {
    await expect(f.action('stopAll', args)).rejects.toThrow('Expected a conversation id')
    await expect(f.action('resume', args)).rejects.toThrow('Expected a conversation id')
  }
  const first = await f.conversation(undefined, 'first')
  const second = await f.conversation(undefined, 'second')
  await f.action('stopAll', { id: first })
  await f.action('stopAll', { id: second })
  expect(Object.keys((await f.pausedDoc()).paused ?? {})).toHaveLength(2)
  await f.action('resume', { id: first })
  const one = (await f.pausedDoc()).paused
  expect(one?.[first]).toBeUndefined()
  expect(one?.[second]).toBeDefined()
  await f.action('resume', { id: second })
  expect('paused' in (await f.pausedDoc())).toBe(false)
  // Resuming without a pause document changes nothing, and id 1 is a valid top-level id.
  expect((await f.action('resume', { id: first })) as PausedConversationsState).toEqual({})
  expect((await f.action('resume', { id: 1 })) as PausedConversationsState).toEqual({})
})

it('stops what an abort handler starts in the tree, including a watchdog retry targeting it', async () => {
  const f = await fixture()
  const parent = await f.conversation(undefined, 'parent')
  await f.startSpawnOnAbort(parent)
  await until(async () =>
    (await f.tasks()).some(({ record }) => record.kind === 'kill-test.spawn-on-abort'),
  )
  await f.action('stopAll', { id: parent })
  const watchdog = (await f.tasks()).filter(({ record }) => record.kind === 'watchdog.failure')
  expect(watchdog).toEqual([])
  const live = await f.liveTasksIn([parent, ROOT_CONVERSATION_ID])
  expect(live).toEqual([])
  // Nothing left in the root retry task: every task of the tree is terminal.
  expect(
    (await f.harness.inspect(context)).tasks.some(
      ({ record }) => record.kind === 'watchdog.failure' && record.state.status !== 'terminal',
    ),
  ).toBe(false)
})

it('does not require a Previews provider and stops when the tree keeps growing', async () => {
  const f = await fixture()
  const parent = await f.conversation(undefined, 'parent')
  f.services.delete('conversations.previews')
  await f.action('stopAll', { id: parent })
  expect((await f.pausedDoc()).paused?.[parent]).toBeDefined()

  const g = await fixture()
  const target = await g.conversation(undefined, 'growing')
  let next = 9_000
  let calls = 0
  const service = g.services.get('conversations') as {
    stopTree: () => Promise<{ tree: number[]; stopped: number[] }>
  }
  service.stopTree = async () => {
    calls++
    return { tree: [++next], stopped: [] }
  }
  await expect(g.action('stopAll', { id: target })).rejects.toThrow(/Could not stop/)
  expect(calls).toBe(65)
})

it('stops through the conversations service: sorted tree, foreground stops, optional inputs and preview default', async () => {
  const f = await fixture()
  f.prepared.faux!.setResponses([
    () => fauxAssistantMessage([fauxToolCall('work', {})], { stopReason: 'toolUse' }),
  ])
  const parent = await f.conversation(undefined, 'parent')
  const child = await f.conversation(parent, 'child')
  const service = f.services.get(ConversationsApi.name) as ConversationsService
  const tree = [parent, child].toSorted((a, b) => a - b)
  expect(await service.ownedTree([parent], context)).toEqual(tree)
  expect(await service.ownedTree([child, parent], context)).toEqual(tree)
  await f.submit(parent, 'work')
  await until(async () => (await f.tasks()).some(({ record }) => record.kind === 'pi.tool'))
  await f.submit(parent, 'queued')
  const inbox = async () => (await f.harness.snapshot(InboxDoc, parent, context))?.items ?? []
  await until(async () => (await inbox()).length === 1)
  const foreground = await f.startForeground(parent)
  const kept = await service.stopTree([parent], { withdrawTopLevel: false }, context)
  expect(kept).toEqual({ tree, stopped: [parent] })
  expect(await inbox()).toHaveLength(1)
  expect((await f.taskRecord(foreground))?.state).toMatchObject({
    status: 'terminal',
    outcome: { status: 'aborted' },
  })
  const withdrawn = await service.stopTree([child, parent], { withdrawTopLevel: true }, context)
  expect(withdrawn.tree).toEqual(tree)
  expect(await inbox()).toEqual([])

  const legacy = await service.conclude([parent], { from: parent }, context)
  expect(legacy).toMatchObject({ concluded: [parent], stopped: [], previews: [] })

  // Conclude keeps a top-level queued input; only the kill switch withdraws it.
  f.prepared.faux!.appendResponses([
    () => fauxAssistantMessage([fauxToolCall('work', {})], { stopReason: 'toolUse' }),
  ])
  const queued = await f.conversation(undefined, 'queued')
  await f.submit(queued, 'work')
  await until(async () => (await f.tasks()).some(({ record }) => record.kind === 'pi.tool'))
  await f.submit(queued, 'queued input')
  const queuedInbox = async () => (await f.harness.snapshot(InboxDoc, queued, context))?.items ?? []
  await until(async () => (await queuedInbox()).length === 1)
  await f.action('pause')
  await service.conclude([queued], {}, context)
  expect(await queuedInbox()).toHaveLength(1)

  const concluded = await f.conversation(undefined, 'concluded')
  f.services.delete(Previews.name)
  expect(await service.conclude([concluded], {}, context)).toMatchObject({
    concluded: [concluded],
    previews: [],
  })
})

it('stops a watchdog retry that targets the tree and leaves another root task that names it', async () => {
  const f = await fixture()
  const parent = await f.conversation(undefined, 'parent')
  const other = await f.startOtherRoot(parent)
  await f.startSpawnOnAbort(parent, 'watchdog')
  await until(async () =>
    (await f.tasks()).some(({ record }) => record.kind === 'kill-test.spawn-on-abort'),
  )
  await f.action('stopAll', { id: parent })
  expect(
    (await f.harness.inspect(context)).tasks.some(
      ({ record }) => record.kind === 'watchdog.failure' && record.state.status !== 'terminal',
    ),
  ).toBe(false)
  expect((await f.taskRecord(other))?.state.status).not.toBe('terminal')
})

it('ends a reporter task before the child run tasks of the tree', async () => {
  const f = await fixture()
  const parent = await f.conversation(undefined, 'parent')
  await f.startOrder(parent)
  await until(async () =>
    (await f.tasks()).some(({ record }) => record.kind === 'kill-test.order-run'),
  )
  const stopping = f.action('stopAll', { id: parent })
  await Promise.all([f.reporterStarted, f.watchdogStarted])
  await tick(5)
  f.releaseOrder()
  await stopping
  expect(f.orderObserved).toBe(true)
})

it('leaves a live summary task of the tree going', async () => {
  const f = await fixture()
  const parent = await f.conversation(undefined, 'parent')
  const other = await f.conversation(undefined, 'other')
  const generation = await f.startProcess(other)
  const summary = await f.startSummary(parent, generation)
  await tick(3)
  await f.action('stopAll', { id: parent })
  expect((await f.taskRecord(summary))?.state.status).not.toBe('terminal')
  expect((await f.taskRecord(generation))?.state.status).not.toBe('terminal')
})
