import { updateSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { MessagesApi, Started } from '@ultimate/ext/messages/api.ts'
import type { MessagesService } from '@ultimate/ext/messages/api.ts'
import messagesExtension from '@ultimate/ext/messages/server.ts'
import { concludeIn } from '@ultimate/ext/conversations/server.ts'
import { Resumed } from '@ultimate/ext/conversations/api.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import { BACKGROUND_CONTEXT as context, awaitWithContext } from '@earendil-works/chord/context'
import { createModels } from '@earendil-works/pi-ai/models'
import { obj } from '@earendil-works/pi-schema'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import {
  configure,
  createRegistry,
  defineExtension,
  defineTask,
  defineTool,
  Harness,
  LiveDoc,
  MemoryStorage,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type {
  ConversationId,
  EntryRecord,
  TaskId,
  Task,
  ToolExecutionApi,
  Tx,
} from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import watchdog, { diagnose, RETRY_DELAYS_MS } from '../server.ts'
import { idleNote } from '../idle.ts'
import { quietWatch } from '../quiet.ts'
import type { WatchdogService } from '../api.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { Branch } from '@ultimate/ext/lineage/api.ts'
import {
  Standing,
  Subagents,
  SubagentsApi,
  SubagentsWorkflow,
} from '@ultimate/ext/subagents/api.ts'
import subagents from '@ultimate/ext/subagents/server.ts'
import { Workspaces } from '@ultimate/ext/workspaces/workspaces.ts'
import { concludedIn } from '@ultimate/ext/conversations/server.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { UiState } from '@ultimate/server/ui-state.ts'
import { guardToolArguments } from '@ultimate/server/tool-arguments.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'

const cleanups: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanups.splice(0)) await close()
})
const error = (text = 'invalid model configuration') =>
  fauxAssistantMessage('', { stopReason: 'error', errorMessage: text })

/** A faux handle whose provider reports `response` through `onResponse`, as an HTTP reply does. */
function reportedFaux(response: { status: number; headers: Record<string, string> }) {
  const plain = fauxProvider()
  return {
    ...plain,
    provider: {
      ...plain.provider,
      streamSimple: (
        model: Parameters<typeof plain.provider.streamSimple>[0],
        transcript: Parameters<typeof plain.provider.streamSimple>[1],
        options: Parameters<typeof plain.provider.streamSimple>[2],
      ) =>
        plain.provider.streamSimple(model, transcript, {
          ...options,
          onResponse: async (_received, responseModel) => {
            await options?.onResponse?.(response, responseModel)
          },
        }),
    },
  } satisfies ReturnType<typeof fauxProvider>
}
const overloaded = 'Our servers are currently overloaded. Please try again later.'
const rateHint =
  'Still rate limited after Pi’s retries; once the limit resets (or the agent has another model), resume this conversation with a message'
const model = { provider: 'faux', modelId: 'faux-1' }
const Anchor = defineTask<null, { phase: 'done' }, null>({
  name: 'watchdog-test.anchor',
  version: 1,
  initial: () => ({ phase: 'done' }),
  phases: {
    done: (_task, runtime, ctx) =>
      runtime.commit(
        () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
        ctx,
      ),
  },
  abort: (_task, runtime, ctx) =>
    runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
})
async function fixture(
  respond?: FauxResponseFactory,
  install = true,
  effectGate?: {
    phase: 'retry' | 'report' | 'wake'
    entered: boolean
    promise: Promise<void>
    before?: boolean
  },
  overrides: {
    guarded?: boolean
    maxRetries?: number
    faux?: ReturnType<typeof fauxProvider>
  } = {},
) {
  const userHome = await temp()
  let now = 1_000_000
  const registry = createRegistry()
  const collection = createModels()
  const faux = overrides.faux ?? fauxProvider()
  collection.setProvider(faux.provider)
  const models = overrides.guarded ? guardToolArguments(collection) : collection
  const route: FauxResponseFactory = (...args) => {
    faux.appendResponses([route])
    return respond?.(...args) ?? fauxAssistantMessage('ok')
  }
  faux.setResponses([route])
  const storage = new MemoryStorage()
  storage.close = async () => {}
  const options = {
    models,
    registry,
    now: () => now,
    settings: { retry: { maxRetries: overrides.maxRetries ?? 0, baseDelayMs: 0 } },
  }
  let harness = await Harness.open(storage, options, context)
  const root = await harness.root(context, { agent: { model } })
  const onOpen: (() => Promise<void>)[] = []
  const onClose: (() => Promise<void>)[] = []
  const notices: string[] = []
  /** The options each notice was raised with: a toast beside a recorded item records none. */
  const raisedWith: unknown[] = []
  const emitted: { name: string; data: unknown }[] = []
  let service: WatchdogService | undefined
  let configured = true
  let messages: MessagesService
  const services = new Map<string, unknown>()
  const host = {
    implement: (_api: unknown, implementation: WatchdogService) => {
      service = implementation
    },
    harness: () => harness,
    userHome,
    metadata: Metadata,
    notice: (text: string, noticeOptions?: unknown) => {
      notices.push(text)
      raisedWith.push(noticeOptions)
    },
    emit: async (_tx: Tx, event: { name: string; is(event: unknown): boolean }, data: unknown) => {
      emitted.push({ name: event.name, data })
    },
    onOpen: (callback: () => Promise<void>) => onOpen.push(callback),
    onClose: (callback: () => Promise<void>) => onClose.push(callback),
    onRelease: () => {},
    scanSubmissions: (...args: Parameters<MemoryStorage['scanSubmissions']>) =>
      storage.scanSubmissions(...args),
    doc: () => undefined,
    need: (api: { name: string }) => {
      if (api.name === MessagesApi.name) return messages
      if (api.name === SubagentsApi.name)
        return { defaultConversation: () => Promise.resolve(configured ? ultimate : undefined) }
      return api.name === 'conversations'
        ? {
            concludedIn,
            concludeIn: (tx: Tx, ids: ConversationId[]) => concludeIn(host, tx, ids),
            stopConcluded: async () => {},
          }
        : undefined
    },
    want: (api: { name: string }) =>
      services.get(api.name) ??
      (api.name === SubagentsWorkflow.name && configured
        ? { coordinatorName: () => 'ultimate' }
        : undefined),
  } as unknown as ExtensionHost
  const messagesBackend = messagesExtension({
    ...host,
    implement: (api, implementation) => {
      services.set(api.name, implementation)
    },
  })
  messages = services.get(MessagesApi.name) as MessagesService
  services.set(LineageApi.name, {
    working: async (tx: Tx, id: ConversationId) =>
      (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).queue.some(
        (item) => item.conversationId === id,
      ),
    queued: async (tx: Tx) =>
      (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).queue.map((item) => item.conversationId),
  })
  const original = watchdog(host)
  const backend = {
    ...original,
    tasks: original.tasks!.map((registered) => {
      if (!effectGate || !(effectGate.phase in registered.definition.phases)) return registered
      const task = registered as Task<
        null,
        { phase: 'wait' } | { phase: 'retry' } | { phase: 'report' } | { phase: 'wake' },
        null,
        object
      >
      const phase = effectGate.phase
      const runPhase = task.definition.phases[phase] as typeof task.definition.phases.retry
      return {
        definition: {
          ...task.definition,
          phases: {
            ...task.definition.phases,
            [phase]: async (
              ...[record, runtime, ctx]: Parameters<typeof task.definition.phases.retry>
            ) =>
              runPhase(
                record,
                {
                  ...runtime,
                  conversation: async (...args) => {
                    const pause = async () => {
                      if (!effectGate.entered) {
                        effectGate.entered = true
                        await awaitWithContext(effectGate.promise, ctx)
                      }
                    }
                    const handle = (await runtime.conversation(...args))!
                    // Wake submits inside a transaction. Pause before it opens so a new run can commit.
                    if (phase === 'wake') {
                      await pause()
                      return handle
                    }
                    return new Proxy(handle, {
                      get(target, key) {
                        if (key !== 'submit') return Reflect.get(target, key)
                        return async (...input: Parameters<typeof handle.submit>) => {
                          if (effectGate.before) await pause()
                          const receipt = await handle.submit(...input)
                          if (!effectGate.before) await pause()
                          return receipt
                        }
                      },
                    })
                  },
                },
                ctx,
              ),
          },
        },
      }
    }),
  }
  const hold = Promise.withResolvers<void>()
  let entered = false
  registry.install(
    defineExtension({
      name: 'test',
      tasks: [Anchor],
      tools: [
        defineTool({
          name: 'hold',
          description: 'Hold a run',
          parameters: obj({}),
          execute: async (_args, _api, ctx) => {
            entered = true
            await awaitWithContext(hold.promise, ctx)
            return { output: [{ type: 'text', text: 'released' }] }
          },
        }),
      ],
    }),
  )
  if (install) registry.install(backend)
  async function conversation(title: string, owner?: ConversationId) {
    return harness.commit(async (tx) => {
      const anchor =
        owner === undefined
          ? undefined
          : await tx.createTask(Anchor, null, {
              conversationId: owner,
              ownership: { kind: 'conversation' },
            })
      const child = await tx.createConversation({
        ownership: anchor === undefined ? { kind: 'ownerless' } : { kind: 'task', taskId: anchor },
      })
      await configure(tx, child.id, { model })
      Object.assign(await tx.doc(Metadata, child.id), { title })
      if (owner !== undefined)
        (await tx.doc(Subagents, owner)).agents[String(child.id)] = {
          conversationId: child.id,
          agent: 'scout',
          background: true,
          reported: [],
        }
      return child.id
    }, context)
  }
  const ultimate = await conversation('@ultimate')
  await harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = ultimate
  }, context)
  async function open() {
    for (const callback of onOpen) await callback()
    harness.resume()
  }
  async function close() {
    for (const callback of onClose) await callback()
    await harness.close(context)
  }
  if (install) await open()
  cleanups.push(close)
  const entries = async (id = ultimate, kind = 'watchdog.failure'): Promise<EntryRecord[]> =>
    (
      await harness.commit(
        (tx) => tx.scanEntries({ conversationId: id, order: 'ascending' }, 500),
        context,
      )
    ).items.filter((entry) => entry.kind === kind)
  const tasks = async () =>
    (await harness.commit((tx) => tx.scanTasks({ kind: 'watchdog.failure' }, 500), context)).items
  const submit = async (id: ConversationId, content: string, requestId?: string) =>
    (await harness.conversation(id, context))!.submit(
      { type: 'input', content, ...(requestId ? { requestId } : {}) },
      context,
    )
  return {
    get harness() {
      return harness
    },
    root,
    registry,
    messages,
    installMessages: () => registry.install(messagesBackend),
    settings: () =>
      updateSettings(userSettingsPath(userHome), (value) => {
        value.watchdog = { quietMinutes: 1, staleHours: 1 }
      }),
    host,
    failures: (since: number) => service!.failures(since),
    withoutDefault: () => {
      configured = false
    },
    ultimate,
    notices,
    raisedWith,
    emitted,
    conversation,
    entries,
    tasks,
    submit,
    held: () => entered,
    release: hold.resolve,
    stop: async (id: ConversationId, parent: ConversationId) => {
      const backendForStop = subagents({
        ...host,
        implement: () => {},
        onOpen: () => {},
        onClose: () => {},
        need: () => ({ get: async () => undefined }),
        want: () => undefined,
      } as unknown as Parameters<typeof subagents>[0])
      const tool = backendForStop.tools!.find((candidate) => candidate.name === 'subagent')!
      const memos = new Map<string, unknown>()
      return tool.execute(
        { action: 'stop', id },
        {
          conversationId: parent,
          callId: 'stop-test',
          snapshot: harness.snapshot.bind(harness),
          commit: harness.commit.bind(harness),
          waitForTask: harness.waitForTask.bind(harness),
          details: async () => {},
          memo: async (key: string, value: unknown) => {
            if (value === context) return memos.get(key)
            if (!memos.has(key)) memos.set(key, value)
            return memos.get(key)
          },
        } as unknown as ToolExecutionApi,
        context,
      )
    },
    open,
    install: async () => {
      registry.install(backend)
      await open()
    },
    detach: async () => {
      for (const callback of onClose) await callback()
    },
    reopen: async () => {
      await close()
      harness = await Harness.open(storage, options, context)
      await open()
    },
    crash: async () => {
      for (const callback of onClose) await callback()
      harness = await Harness.open(storage, options, context)
      await open()
    },
    advance: (ms: number) => {
      now += ms
      harness.resume()
    },
    now: () => now,
    sleeping: async () => {
      await until(async () => (await tasks()).some((task) => task.state.status === 'sleeping'))
      return (await tasks()).find((task) => task.state.status === 'sleeping')!
    },
  }
}
const inputText = (transcript: Parameters<FauxResponseFactory>[0]) => {
  const message = transcript.messages.findLast((candidate) => candidate.role === 'user')
  return typeof message?.content === 'string' ? message.content : ''
}

it('reports a branch failure once, with its title, error and last tool step; replay sends no duplicate', async () => {
  const f = await fixture((transcript) =>
    inputText(transcript) === 'fail' ? error() : fauxAssistantMessage('ok'),
  )
  const branch = await f.conversation('Fix the build')
  await f.harness.commit(async (tx) => {
    await tx.appendEntry(branch, {
      kind: 'pi.assistant',
      model: [
        fauxAssistantMessage([fauxToolCall('read', { path: 'README.md' })], {
          stopReason: 'toolUse',
        }),
      ],
    })
  }, context)
  await (await f.submit(branch, 'fail')).wait(context)
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toEqual({
    conversation: branch,
    title: 'Fix the build',
    error: 'invalid model configuration',
    step: 'read',
    retried: false,
  })
  await f.reopen()
  await f.open()
  await f.harness.waitForIdle(context)
  expect(await f.entries()).toHaveLength(1)
  expect(await f.tasks()).toHaveLength(1)
  expect(f.notices).toEqual([])
  expect(await f.failures(0)).toEqual([
    {
      conversation: branch,
      title: 'Fix the build',
      error: 'invalid model configuration',
      step: 'read',
      retried: false,
      at: 1_000_000,
    },
  ])
  expect(await f.failures(1_000_001)).toEqual([])
})

it('recovers an ownerless failure without a default and records it without waking anyone', async () => {
  const f = await fixture(() => error())
  f.withoutDefault()
  const chat = await f.conversation('Ordinary chat')
  await f.detach()
  await (await f.submit(chat, 'fail')).wait(context)
  await f.reopen()
  await until(async () => (await f.failures(0)).length === 1)
  expect(await f.failures(0)).toMatchObject([{ conversation: chat, title: 'Ordinary chat' }])
  expect(f.notices).toEqual([expect.stringContaining('invalid model configuration')])
  // The toast is toast-only: the failure event above is the run's one record, so the Inbox lists it once.
  expect(f.raisedWith).toEqual([{ record: false }])
  expect(await f.entries()).toEqual([])
  expect(await f.entries(chat)).toEqual([])
  // The report emits one failure event, which is where the Inbox lists the run from.
  expect(f.emitted).toEqual([
    {
      name: 'watchdog.run-failed',
      data: {
        conversation: chat,
        title: 'Ordinary chat',
        error: 'invalid model configuration',
        step: 'model request',
        retried: false,
        at: 1_000_000,
      },
    },
  ])
  await f.reopen()
  expect(await f.tasks()).toHaveLength(1)
  expect(f.notices).toHaveLength(1)
  expect(f.emitted).toHaveLength(1)
})

it('routes an owned child failure only to its parent', async () => {
  const f = await fixture((transcript) =>
    inputText(transcript) === 'fail' ? error() : fauxAssistantMessage('ok'),
  )
  const parent = await f.conversation('Coordinator')
  const child = await f.conversation('Scout', parent)
  await (await f.submit(child, 'fail')).wait(context)
  await until(async () => (await f.entries(parent)).length === 1)
  expect(await f.entries()).toHaveLength(0)
  expect(await f.entries(parent, 'subagents.report')).toHaveLength(0)
})

it('reports a run that a crash interrupted at once, without a retry', async () => {
  let answering = false
  const f = await fixture((transcript) => {
    if (inputText(transcript) !== 'answer slowly') return fauxAssistantMessage('ok')
    answering = true
    return new Promise(() => {})
  })
  const branch = await f.conversation('Long task')
  await f.submit(branch, 'answer slowly')
  await until(() => answering)
  await f.crash()
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toEqual({
    conversation: branch,
    title: 'Long task',
    error: 'The host stopped while the model was answering, on attempt 1',
    step: 'model request',
    retried: false,
  })
  await f.harness.waitForIdle(context)
  const [task] = await f.tasks()
  expect(task.state.status).toBe('terminal')
  expect(task.input).toMatchObject({ temporary: false })
})

it('ignores user Stop', async () => {
  const f = await fixture((transcript) =>
    inputText(transcript) === 'hold'
      ? fauxAssistantMessage([fauxToolCall('hold', {})], { stopReason: 'toolUse' })
      : fauxAssistantMessage('ok'),
  )
  const branch = await f.conversation('Stop me')
  const submitted = await f.submit(branch, 'hold')
  await until(async () => f.held())
  const run = (await f.harness.snapshot(LiveDoc, branch, context))!.run!
  await f.harness.abortTask(run.taskId, context)
  expect(await submitted.wait(context)).toMatchObject({ status: 'unanswered', reason: 'aborted' })
  f.release()
  await f.detach()
  expect(await f.tasks()).toHaveLength(0)
  expect(await f.entries()).toHaveLength(0)
})

it.each([false, true])(
  'subagent Stop cancels a delayed watchdog retry across reopen: %s',
  async (reopen) => {
    const seen: string[] = []
    const f = await fixture((transcript) => {
      const text = inputText(transcript)
      seen.push(text)
      return text === 'fail' ? error(overloaded) : fauxAssistantMessage('ok')
    })
    const parent = await f.conversation('Coordinator')
    const child = await f.conversation('Scout', parent)
    await (await f.submit(child, 'fail')).wait(context)
    await f.sleeping()
    if (reopen) await f.reopen()
    await f.stop(child, parent)
    await f.reopen()
    f.advance(60_000)
    await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
    expect(seen).toEqual(['fail'])
    expect(await f.entries(parent)).toHaveLength(0)
    expect(
      (await f.host.scanSubmissions({ conversationId: child }, 100, undefined, context)).items.some(
        (input) => input.requestId?.startsWith('watchdog-retry:'),
      ),
    ).toBe(false)
  },
)

it.each(['queued', 'running'] as const)(
  'subagent Stop cancels a %s watchdog continuation',
  async (state) => {
    const barrier = Promise.withResolvers<void>()
    const admission = {
      phase: 'retry' as const,
      entered: false,
      promise: barrier.promise,
      before: true,
    }
    const f = await fixture(
      (transcript) => {
        const text = inputText(transcript)
        if (text === 'fail') return error(overloaded)
        return fauxAssistantMessage([fauxToolCall('hold', {})], { stopReason: 'toolUse' })
      },
      true,
      state === 'queued' ? admission : undefined,
    )
    const parent = await f.conversation('Coordinator')
    const child = await f.conversation('Scout', parent)
    await (await f.submit(child, 'fail')).wait(context)
    await f.sleeping()
    f.advance(60_000)
    if (state === 'queued') {
      await until(async () => admission.entered)
      await f.submit(child, 'hold')
      await until(async () => f.held())
      barrier.resolve()
    }
    await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
    await until(async () =>
      (await f.host.scanSubmissions({ conversationId: child }, 100, undefined, context)).items.some(
        (input) => input.requestId?.startsWith('watchdog-retry:'),
      ),
    )
    await f.stop(child, parent)
    f.release()
    const inputs = (
      await f.host.scanSubmissions({ conversationId: child }, 100, undefined, context)
    ).items
    expect(inputs.find((input) => input.requestId?.startsWith('watchdog-retry:'))).toMatchObject({
      status: 'unanswered',
      reason: 'aborted',
    })
    expect((await f.harness.snapshot(LiveDoc, child, context))?.run).toBeUndefined()
    expect(await f.entries(parent)).toHaveLength(0)
  },
)

it('waits 60 s, then continues once, and a reopen repeats nothing', async () => {
  const seen: string[] = []
  const f = await fixture((transcript) => {
    const text = inputText(transcript)
    if (text === 'fail' || text.startsWith('Your previous run')) {
      seen.push(text)
      return text === 'fail'
        ? error('Model stream stalled: faux/faux-1 sent nothing for 300 s')
        : fauxAssistantMessage('recovered')
    }
    return fauxAssistantMessage('ok')
  })
  const branch = await f.conversation('Provider blip')
  await (await f.submit(branch, 'fail')).wait(context)
  const sleeping = await f.sleeping()
  expect(sleeping.state).toMatchObject({ status: 'sleeping', until: 1_060_000 })
  f.advance(59_999)
  await f.harness.waitForIdle(context)
  expect(seen).toEqual(['fail'])
  await f.reopen()
  f.advance(1)
  await until(async () => seen.length === 2)
  await f.harness.waitForIdle(context)
  expect(await f.entries()).toHaveLength(0)
  await f.reopen()
  await f.harness.waitForIdle(context)
  expect(seen).toHaveLength(2)
})

it('backs off over four continuations, then reports once after all of them', async () => {
  const seen: string[] = []
  const f = await fixture((transcript) => {
    const text = inputText(transcript)
    if (text !== 'fail' && !text.startsWith('Your previous run')) return fauxAssistantMessage('ok')
    seen.push(text)
    return error('Claude Code stream timed out')
  })
  const branch = await f.conversation('Outage')
  await (await f.submit(branch, 'fail')).wait(context)
  for (const [attempt, delay] of RETRY_DELAYS_MS.entries()) {
    const sleeping = await f.sleeping()
    const { until: wakeAt } = sleeping.state as { until: number }
    f.advance(delay - 1)
    await f.harness.waitForIdle(context)
    expect(seen).toHaveLength(attempt + 1)
    expect(wakeAt).toBe(f.now() + 1)
    f.advance(1)
    await until(async () => seen.length === attempt + 2)
    await f.harness.waitForIdle(context)
    if (attempt === 1) await f.reopen()
  }
  await until(async () => (await f.entries()).length === 1)
  await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
  expect((await f.entries())[0].data).toMatchObject({ retried: true, retries: 4 })
  expect(seen).toHaveLength(5)
  const requests = (
    await f.host.scanSubmissions({ conversationId: branch }, 100, undefined, context)
  ).items.flatMap((input) =>
    input.requestId?.startsWith('watchdog-retry:') ? [input.requestId] : [],
  )
  expect(new Set(requests).size).toBe(4)
})

it('drops a pending continuation once the conversation ran again, even if that run failed too', async () => {
  const seen: string[] = []
  const f = await fixture((transcript) => {
    const text = inputText(transcript)
    seen.push(text)
    return text === 'fail' || text === 'again' ? error(overloaded) : fauxAssistantMessage('ok')
  })
  const branch = await f.conversation('Moved on')
  await (await f.submit(branch, 'fail')).wait(context)
  await f.sleeping()
  await (await f.submit(branch, 'manual')).wait(context)
  f.advance(60_000)
  await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
  expect(seen).toEqual(['fail', 'manual'])
})

it.each(['retry', 'report'] as const)(
  'deduplicates %s after a crash between submit and its checkpoint',
  async (phase) => {
    const barrier = Promise.withResolvers<void>()
    const held = { phase, entered: false, promise: barrier.promise }
    const f = await fixture(
      (transcript) => {
        const text = inputText(transcript)
        if (phase === 'retry')
          return text === 'fail' ? error(overloaded) : fauxAssistantMessage('recovered')
        return text === 'fail' ? error('invalid model configuration') : fauxAssistantMessage('ok')
      },
      true,
      held,
    )
    const branch = await f.conversation('Crash gap')
    await (await f.submit(branch, 'fail')).wait(context)
    if (phase === 'retry') {
      await f.sleeping()
      f.advance(60_000)
    }
    await until(async () => held.entered)
    await f.reopen()
    barrier.resolve()
    if (phase === 'report') await until(async () => (await f.entries()).length === 1)
    await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
    await f.reopen()
    await f.harness.waitForIdle(context)
    expect(await f.entries()).toHaveLength(phase === 'report' ? 1 : 0)
    const requests = (
      await f.host.scanSubmissions({ conversationId: branch }, 100, undefined, context)
    ).items
    expect(requests.filter((input) => input.requestId?.startsWith('watchdog-retry:'))).toHaveLength(
      phase === 'retry' ? 1 : 0,
    )
  },
)

it('recognizes pi-ai retryable errors, and leaves a conversation that somebody resumed alone', async () => {
  const f = await fixture((transcript) => {
    const text = inputText(transcript)
    if (text === 'fail') return error(overloaded)
    if (text === 'hold')
      return fauxAssistantMessage([fauxToolCall('hold', {})], { stopReason: 'toolUse' })
    return fauxAssistantMessage('ok')
  })
  const branch = await f.conversation('Resumed')
  await (await f.submit(branch, 'fail')).wait(context)
  await f.sleeping()
  await f.submit(branch, 'hold')
  await until(async () => f.held())
  f.advance(60_000)
  await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
  expect(await f.entries()).toHaveLength(0)
  const inputs = (await f.host.scanSubmissions({ conversationId: branch }, 100, undefined, context))
    .items
  expect(inputs.some((input) => input.requestId?.startsWith('watchdog-retry:'))).toBe(false)
  f.release()
})

it('reports failures of reply-expected message runs during recovery', async () => {
  const f = await fixture((transcript) =>
    inputText(transcript) === 'fail' ? error() : fauxAssistantMessage('ok'),
  )
  const branch = await f.conversation('Messaged')
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.push({
      id: 7,
      from: f.ultimate,
      to: branch,
      text: 'fail',
      at: 0,
      reply: true,
      state: 'delivered',
    })
  }, context)
  await f.detach()
  await (await f.submit(branch, 'fail', 'board:7')).wait(context)
  await f.reopen()
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toMatchObject({ conversation: branch, retried: false })
  expect(await f.tasks()).toHaveLength(1)
})

it('reports a faulted message delivery to its sender, once', async () => {
  const f = await fixture()
  const branch = await f.conversation('Favourites')
  const Delivery = defineTask<
    { message: { id: number; from: number; to: number } },
    { phase: 'deliver' },
    null
  >({
    name: 'board.delivery',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: () => {
        throw new Error('messages needs subagents, which no enabled extension provides')
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  f.registry.install(defineExtension({ name: 'messages', tasks: [Delivery] }))
  await f.harness.commit(
    (tx) =>
      tx.createTask(
        Delivery,
        { message: { id: 5, from: f.ultimate, to: branch } },
        { conversationId: ROOT_CONVERSATION_ID, ownership: { kind: 'conversation' } },
      ),
    context,
  )
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toEqual({
    conversation: branch,
    title: 'Favourites',
    error:
      'Message 5 to #' +
      branch +
      ' was not delivered: messages needs subagents, which no enabled extension provides',
    step: 'message delivery',
    retried: false,
  })
  await f.reopen()
  await f.harness.waitForIdle(context)
  expect(await f.entries()).toHaveLength(1)
})

it('reports a faulted delivery from the user to @ultimate as a card, not a notice', async () => {
  const f = await fixture()
  const Delivery = defineTask<
    { message: { id: number; from: 'user'; to: number } },
    { phase: 'deliver' },
    null
  >({
    name: 'board.delivery',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: () => {
        throw new Error('disposed')
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  f.registry.install(defineExtension({ name: 'messages', tasks: [Delivery] }))
  await f.harness.commit(
    (tx) =>
      tx.createTask(
        Delivery,
        { message: { id: 9, from: 'user', to: f.ultimate } },
        { conversationId: ROOT_CONVERSATION_ID, ownership: { kind: 'conversation' } },
      ),
    context,
  )
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toMatchObject({ step: 'message delivery' })
  expect(f.notices).toEqual([])
})

it('reports a generation running at installation without backfilling newer historical failures', async () => {
  const f = await fixture((transcript) => {
    if (inputText(transcript).startsWith('[run failed]')) return fauxAssistantMessage('ok')
    if (inputText(transcript) === 'historical') return error('old failure')
    return transcript.messages.at(-1)?.role === 'toolResult'
      ? error('in-flight failure')
      : fauxAssistantMessage([fauxToolCall('hold', {})], { stopReason: 'toolUse' })
  }, false)
  const running = await f.conversation('In flight at install')
  const pending = await f.submit(running, 'in flight')
  await until(async () => f.held())
  const historical = await f.conversation('Already failed')
  await (await f.submit(historical, 'historical')).wait(context)
  await f.install()
  f.release()
  await pending.wait(context)
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toMatchObject({
    conversation: running,
    error: 'in-flight failure',
  })
  await f.reopen()
  await f.harness.waitForIdle(context)
  expect(await f.entries()).toHaveLength(1)
  expect(await f.tasks()).toHaveLength(1)
})

it('recovers missed failures without reporting historical failures on fresh install', async () => {
  const f = await fixture(
    (transcript) => (inputText(transcript) === 'fail' ? error() : fauxAssistantMessage('ok')),
    false,
  )
  const branch = await f.conversation('Offline failure')
  await (await f.submit(branch, 'fail')).wait(context)
  await f.install()
  await f.harness.waitForIdle(context)
  expect(await f.tasks()).toHaveLength(0)
  await f.detach()
  await (await f.submit(branch, 'fail')).wait(context)
  await f.reopen()
  await until(async () => (await f.entries()).length === 1)
  await f.reopen()
  await f.harness.waitForIdle(context)
  expect(await f.entries()).toHaveLength(1)
})

it.each([false, true])(
  'does not borrow retryability from history (no model: %s)',
  async (noModel) => {
    const f = await fixture((transcript) =>
      inputText(transcript) === 'fail'
        ? error('invalid configuration')
        : fauxAssistantMessage('ok'),
    )
    const branch = await f.conversation('Current failure')
    await f.harness.commit(async (tx) => {
      await tx.appendEntry(branch, {
        kind: 'pi.assistant',
        model: [
          fauxAssistantMessage([fauxToolCall('read', { path: 'README.md' })], {
            stopReason: 'toolUse',
          }),
        ],
      })
      await tx.appendEntry(branch, {
        kind: 'pi.assistant',
        model: [error(overloaded)],
      })
      if (noModel)
        await configure(tx, branch, { model: { provider: 'missing', modelId: 'missing' } })
    }, context)
    await (await f.submit(branch, 'fail')).wait(context)
    await until(async () => (await f.entries()).length === 1)
    expect((await f.entries())[0].data).toMatchObject({
      conversation: branch,
      step: 'read',
      retried: false,
      error: noModel ? 'Model missing/missing is not available' : 'invalid configuration',
    })
    f.advance(60_000)
    await f.harness.waitForIdle(context)
    expect((await f.tasks()).map((task) => task.state.status)).toEqual(['terminal'])
    expect(
      (
        await f.host.scanSubmissions({ conversationId: branch }, 100, undefined, context)
      ).items.some((input) => input.requestId?.startsWith('watchdog-retry:')),
    ).toBe(false)
  },
)

it('recovers no-model failures separately from earlier reply-expecting inputs and retry runs', async () => {
  const f = await fixture((transcript) =>
    inputText(transcript) === 'fail' ? error() : fauxAssistantMessage('ok'),
  )
  const branch = await f.conversation('Missing provider')
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.push({
      id: 7,
      from: f.ultimate,
      to: branch,
      text: 'fail',
      at: 0,
      reply: true,
      state: 'delivered',
    })
  }, context)
  await f.detach()
  await (await f.submit(branch, 'fail', 'board:7')).wait(context)
  await f.harness.commit(
    (tx) => configure(tx, branch, { model: { provider: 'missing', modelId: 'missing' } }),
    context,
  )
  await (await f.submit(branch, 'retry', 'watchdog-retry:fixture')).wait(context)
  await (await f.submit(branch, 'manual')).wait(context)
  await f.reopen()
  await until(async () => (await f.entries()).length === 3)
  expect(
    (await f.entries())
      .map((entry) => entry.data)
      .filter(
        (data) => (data as { error?: string }).error === 'Model missing/missing is not available',
      ),
  ).toEqual([
    {
      conversation: branch,
      title: 'Missing provider',
      error: 'Model missing/missing is not available',
      step: 'model request',
      retried: true,
    },
    {
      conversation: branch,
      title: 'Missing provider',
      error: 'Model missing/missing is not available',
      step: 'model request',
      retried: false,
    },
  ])
  expect(await f.tasks()).toHaveLength(3)
})

it('injects idle changes before @ultimate inputs only, never as a system section', async () => {
  const f = await fixture()
  const branch = await f.conversation('Idle feature')
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Branch, branch)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'idle' }
    ;(await tx.doc(Metadata, branch)).inputAt = Date.now() - 3 * 3_600_000
  }, context)
  const other = await f.conversation('Other agent')
  await (await f.submit(other, 'hello')).wait(context)
  expect(await f.entries(other, 'watchdog.idle')).toHaveLength(0)
  await (await f.submit(f.ultimate, 'hello')).wait(context)
  await (await f.submit(f.ultimate, 'again')).wait(context)
  expect(await f.entries(f.ultimate, 'watchdog.idle')).toHaveLength(1)
  const transcript = await (await f.harness.conversation(f.ultimate, context))!.context(context)
  expect(
    transcript.messages
      .filter((message) => message.role === 'system')
      .map((message) => JSON.stringify(message.content))
      .join(''),
  ).not.toContain('Open branches idle')
})

it('keeps one display-only card after a standing agent exhausts its retries and the report replays', async () => {
  let modelCalls = 0
  const barrier = Promise.withResolvers<void>()
  const held = { phase: 'report' as const, entered: false, promise: barrier.promise }
  const f = await fixture(
    () => {
      modelCalls++
      return error(overloaded)
    },
    true,
    held,
  )
  await (await f.submit(f.ultimate, 'fail')).wait(context)
  for (const delay of RETRY_DELAYS_MS) {
    const retry = await f.sleeping()
    f.advance(delay)
    await until(
      async () =>
        (await f.tasks()).find((task) => task.id === retry.id)?.state.status === 'terminal',
    )
  }
  await until(() => held.entered)
  const cards = () => f.entries(f.ultimate, 'watchdog.standing-failure')
  expect(await cards()).toHaveLength(1)
  await f.reopen()
  barrier.resolve()
  await until(async () => (await f.tasks()).every((task) => task.state.status === 'terminal'))
  await f.harness.waitForIdle(context)
  expect(await cards()).toHaveLength(1)
  expect((await cards())[0].data).toMatchObject({
    conversation: f.ultimate,
    retried: true,
    retries: 4,
  })
  expect(await f.entries()).toHaveLength(0)
  expect(f.notices).toEqual([])
  expect(modelCalls).toBe(1 + RETRY_DELAYS_MS.length)
})

it('reports a broken login at once, with a hint to log in again and no retry', async () => {
  const f = await fixture((transcript) => {
    const text = inputText(transcript)
    return text === 'fail'
      ? error('OAuth refresh failed for anthropic: invalid_grant')
      : fauxAssistantMessage('ok')
  })
  const branch = await f.conversation('Logged out')
  await (await f.submit(branch, 'fail')).wait(context)
  await until(async () => (await f.entries()).length === 1)
  expect((await f.entries())[0].data).toMatchObject({
    retried: false,
    hint: 'Log in to anthropic again: ⌘K → Log in to a provider',
  })
  const inputs = (await f.host.scanSubmissions({ conversationId: branch }, 100, undefined, context))
    .items
  expect(inputs.some((input) => input.requestId?.startsWith('watchdog-retry:'))).toBe(false)
})

it('reports an Anthropic account quota once without a retry or rate-limit hint', async () => {
  const providerMessage =
    '429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account\'s rate limit. Please try again later."}}'
  let childCalls = 0
  const f = await fixture(
    (transcript) => {
      if (inputText(transcript) !== 'go') return fauxAssistantMessage('ok')
      childCalls++
      return error(providerMessage)
    },
    true,
    undefined,
    {
      guarded: true,
      maxRetries: 3,
      faux: reportedFaux({
        status: 429,
        headers: { 'anthropic-ratelimit-unified-7d-status': 'rejected' },
      }),
    },
  )
  const parent = await f.conversation('Coordinator')
  const child = await f.conversation('Scout', parent)
  expect(await (await f.submit(child, 'go')).wait(context)).toMatchObject({
    status: 'unanswered',
    reason: 'model_error',
  })
  await until(async () => (await f.entries(parent)).length === 1)
  const [report] = await f.entries(parent)
  expect(childCalls).toBe(1)
  expect(report.data).toMatchObject({ conversation: child, retried: false })
  expect(report.data).not.toHaveProperty('hint')
  const inputs = (
    await f.host.scanSubmissions({ conversationId: child }, 100, undefined, context)
  ).items
  expect(inputs.some((input) => input.requestId?.startsWith('watchdog-retry:'))).toBe(false)
})

// Real errors from failed runs, and what the card's next step is.
it('has no Claude Code login hint or incomplete-response retry rule', () => {
  const incomplete =
    'Incomplete Claude Code upstream response (status unknown, capture incomplete, relay failure Error)'
  expect(diagnose(incomplete, error(incomplete))).toEqual({ temporary: false })
  const loggedOut =
    'Claude Code is installed but not logged in. Run `claude auth login` and try again.'
  expect(diagnose(loggedOut, error(loggedOut))).toEqual({ temporary: false })
})

it.each([
  [
    'OAuth refresh failed for anthropic: Anthropic token refresh request failed. url=https://platform.claude.com/v1/oauth/token; details=Error: HTTP request failed. status=400; body={"error": "invalid_grant", "error_description": "Refresh token not found or invalid"}',
    false,
    'Log in to anthropic again: ⌘K → Log in to a provider',
  ],
  [
    'OAuth refresh failed for openai: OpenAI OAuth token request failed (400): {\n  "error": "invalid_grant"\n}',
    false,
    'Log in to openai again: ⌘K → Log in to a provider',
  ],
  [
    'Claude Code is installed but not logged in. Run `claude auth login` and try again.',
    false,
    undefined,
  ],
  [
    'Incomplete Claude Code upstream response (status unknown, capture incomplete, relay failure Error)',
    false,
    undefined,
  ],
  [
    'Incomplete Claude Code upstream response (status unknown, capture incomplete, relay failure AggregateError)',
    false,
    undefined,
  ],
  [
    'Incomplete Claude Code upstream response (status 200, capture incomplete, relay failure Error, native retries denied 1)',
    false,
    undefined,
  ],
  [
    'Incomplete Claude Code upstream response (status 400, capture incomplete, upstream said: A maximum of 4 blocks with cache_control may be provided. Found 5.)',
    false,
    undefined,
  ],
  [overloaded, true, undefined],
  // A provider that went silent: no silent retries from Pi, one visible retry here.
  ['Model stream stalled: proxy/shopify/dev sent nothing for 300 s', true, undefined],
  [
    "Incomplete Claude Code upstream response (status 429, capture incomplete, upstream said: This request would exceed your account's rate limit. Please try again later.)",
    false,
    rateHint,
  ],
  ['429 Too Many Requests', false, rateHint],
  // Quota and billing errors are not rate limits Pi retries: they fail as usual, without the pause's hint.
  [
    'You exceeded your current quota, please check your plan and billing details. (insufficient_quota)',
    false,
    undefined,
  ],
  [
    'Claude Code billing: this request was charged to Claude usage credits instead of your plan limits (rate limit status allowed_warning, five_hour).',
    false,
    undefined,
  ],
  ['Overloaded (529)', true, undefined],
  // A conversation pinned to a provider whose login was removed (rog, 2026-10-25).
  [
    'Provider is not configured: openrouter',
    false,
    'openrouter has no login here. Log in again (⌘K → Log in to a provider), or message the conversation: its next run switches to a model that has one',
  ],
  [
    'Claude Code is not installed. Install it with `npm install -g @anthropic-ai/claude-code` or set PI_CLAUDE_CODE_COMMAND to the executable.',
    false,
    undefined,
  ],
] as const)('diagnoses %s', (text, temporary, hint) => {
  const message = error(text)
  expect(diagnose(text, message)).toEqual(hint ? { hint, temporary } : { temporary })
})

it('checks all siblings of a dense owner and times idleNote with 1500 conversations', async () => {
  const f = await fixture()
  const branch = await f.conversation('Dense branch')
  const last = await f.harness.commit(async (tx) => {
    ;(await tx.doc(Branch, branch)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'idle' }
    ;(await tx.doc(Metadata, branch)).inputAt = 1
    const anchor = await tx.createTask(Anchor, null, {
      conversationId: branch,
      ownership: { kind: 'conversation' },
    })
    let child = branch
    for (let i = 0; i < 1497; i++)
      child = (await tx.createConversation({ ownership: { kind: 'task', taskId: anchor } })).id
    ;(await tx.doc(LiveDoc, child)).run = { taskId: anchor, inputs: [], turns: 0 }
    return child
  }, context)
  let started = performance.now()
  const busy = await f.harness.commit((tx) => idleNote(tx, f.host, f.ultimate, 20_000_000), context)
  const busyMs = performance.now() - started
  expect(busy).toBeUndefined()
  await f.harness.commit(async (tx) => {
    delete (await tx.doc(LiveDoc, last)).run
  }, context)
  started = performance.now()
  const idle = await f.harness.commit((tx) => idleNote(tx, f.host, f.ultimate, 20_000_000), context)
  const idleMs = performance.now() - started
  expect(idle?.entries[0].data.ids).toEqual([branch])
  console.info(
    `idleNote (1500 conversations): busy ${busyMs.toFixed(2)} ms; idle ${idleMs.toFixed(2)} ms`,
  )
})

it('includes only idle open branches, does not repeat unchanged IDs, clears the note, and caps it', async () => {
  const f = await fixture()
  const ids: Record<string, ConversationId> = {}
  for (const name of [
    'idle',
    'concluded',
    'running',
    'recent',
    'question',
    'queued',
    'childWorking',
  ]) {
    const id = await f.conversation(name)
    ids[name] = id
    await f.harness.commit(async (tx) => {
      ;(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: name }
      Object.assign(await tx.doc(Metadata, id), {
        inputAt: 1,
        answerAt: name === 'recent' ? 20_000_000 : 1,
      })
    }, context)
  }
  const child = await f.conversation('Working child', ids.childWorking)
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(UiState, ROOT_CONVERSATION_ID))['ext.conversations.concluded'] = [ids.concluded]
    for (const id of [ids.running, child])
      (await tx.doc(LiveDoc, id)).run = { taskId: 999 as TaskId, inputs: [], turns: 0 }
    ;(await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.push({
      id: 1,
      from: ids.question,
      to: 'user',
      text: 'Help?',
      at: 0,
      reply: true,
      state: 'delivered',
    })
    ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).queue.push({
      conversationId: ids.queued,
    } as never)
  }, context)
  const note = () => f.harness.commit((tx) => idleNote(tx, f.host, f.ultimate, 20_000_000), context)
  const first = await note()
  expect(first?.entries[0].data.ids).toEqual([ids.idle])
  expect(first?.entries[0].model[0].content).toContain(`- #${ids.idle} idle (idle 5h)`)
  expect(await note()).toBeUndefined()
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(UiState, ROOT_CONVERSATION_ID))['ext.conversations.concluded'] = [
      ids.concluded,
      ids.idle,
    ]
  }, context)
  expect((await note())?.entries[0].model[0].content).toBe('No branches are idle.')
  expect(await note()).toBeUndefined()
  for (let i = 0; i < 12; i++) {
    const id = await f.conversation(`idle ${i}`)
    await f.harness.commit(async (tx) => {
      ;(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'idle' }
      ;(await tx.doc(Metadata, id)).inputAt = 1
    }, context)
  }
  expect((await note())?.entries[0].model[0].content).toContain('and 2 more')
})

it('reports a branch idle after 30 minutes, and one awaiting a reply only after 2 h', async () => {
  const f = await fixture()
  const ids: Record<string, ConversationId> = {}
  for (const name of ['stalled', 'fresh', 'asking']) {
    const id = await f.conversation(name)
    ids[name] = id
    await f.harness.commit(async (tx) => {
      ;(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: name }
      ;(await tx.doc(Metadata, id)).answerAt = name === 'fresh' ? 20 * 60_000 : 0
    }, context)
  }
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.push({
      id: 1,
      from: ids.asking,
      to: f.ultimate,
      text: 'Which option?',
      at: 0,
      reply: true,
      state: 'delivered',
    })
  }, context)
  const note = (now: number) =>
    f.harness.commit((tx) => idleNote(tx, f.host, f.ultimate, now), context)
  const early = await note(45 * 60_000)
  expect(early?.entries[0].data.ids).toEqual([ids.stalled])
  expect(early?.entries[0].model[0].content).toContain(`- #${ids.stalled} stalled (idle 45m)`)
  expect((await note(2 * 3_600_000 + 1))?.entries[0].data.ids).toEqual([
    ids.stalled,
    ids.fresh,
    ids.asking,
  ])
})

/** A lineage branch, started by @ultimate unless `starter` is false. */
async function quietBranch(
  f: Awaited<ReturnType<typeof fixture>>,
  title = 'Quiet branch',
  starter = true,
) {
  await f.settings()
  const branch = await f.conversation(title)
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Branch, branch)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: title }
    if (starter) (await tx.doc(Started, branch)).by = f.ultimate
  }, context)
  return branch
}

const quietTasks = (f: Awaited<ReturnType<typeof fixture>>, conversationId: ConversationId) =>
  f.harness.commit(
    async (tx) => (await tx.scanTasks({ conversationId, kind: 'watchdog.quiet' }, 20)).items,
    context,
  )
const messageLog = (f: Awaited<ReturnType<typeof fixture>>) =>
  f.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context).then((log) => log?.messages ?? [])

const quietPhase = (task: { state: { checkpoint?: unknown } }) =>
  (task.state.checkpoint as { phase: string } | undefined)?.phase

it('recovers a committed resume across restart and checks quiet from the resume time', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  await f.detach()
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'test' }
    ;(await tx.doc(Resumed, ROOT_CONVERSATION_ID)).at[id] = f.now()
  }, context)
  expect(await quietTasks(f, id)).toHaveLength(0)
  await f.reopen()
  await until(async () =>
    (await quietTasks(f, id)).some((task) => task.state.status === 'sleeping'),
  )
  const [watch] = await quietTasks(f, id)
  expect(watch.state).toMatchObject({ status: 'sleeping', until: f.now() + 60_000 })
  await f.reopen()
  f.advance(60_000)
  await until(async () => (await f.entries(f.ultimate, 'watchdog.quiet')).length === 1)
  expect(await quietTasks(f, id)).toHaveLength(1)
})

it('defers a resumed branch’s quiet check while its first turn is still running', async () => {
  const reply = Promise.withResolvers<ReturnType<typeof fauxAssistantMessage>>()
  const f = await fixture(() => reply.promise)
  const id = await quietBranch(f)
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'test' }
    ;(await tx.doc(Resumed, ROOT_CONVERSATION_ID)).at[id] = f.now()
  }, context)
  try {
    const turn = await f.submit(id, 'still working')
    await until(async () =>
      (await quietTasks(f, id)).some((task) => task.state.status === 'sleeping'),
    )
    const [watch] = await quietTasks(f, id)
    f.advance(60_000)
    await until(async () => {
      const state = (await f.harness.getTask(watch.id, context))?.state
      return state?.status === 'sleeping' && state.until === f.now() + 60_000
    })
    expect(await f.entries(f.ultimate, 'watchdog.quiet')).toHaveLength(0)
    reply.resolve(fauxAssistantMessage('Done.'))
    await turn.wait(context)
    expect((await f.harness.waitForTask(watch.id, context)).state.outcome.status).toBe('aborted')
  } finally {
    reply.resolve(fauxAssistantMessage('Done.'))
  }
})

it('keeps only the newest quiet task after ten branch runs', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  for (let run = 1; run <= 10; run++) await (await f.submit(id, `run ${run}`)).wait(context)
  const tasks = await quietTasks(f, id)
  expect(tasks).toHaveLength(10)
  const newest = tasks.reduce((a, b) => (a.id > b.id ? a : b))
  for (const task of tasks.filter((t) => t.id !== newest.id)) {
    expect((await f.harness.waitForTask(task.id, context)).state.outcome.status).toBe('aborted')
  }
  expect(
    (await quietTasks(f, id)).filter((t) => t.state.status !== 'terminal').map((t) => t.id),
  ).toEqual([newest.id])
})

it('ends the old quiet task and dismisses its open card after another run', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  await (await f.submit(id, 'first')).wait(context)
  f.advance(3_600_000)
  await until(async () => (await messageLog(f)).some((m) => m.from === id && m.parked?.system))
  const card = (await messageLog(f)).find((m) => m.from === id && m.parked?.system)!
  await (await f.submit(id, 'new work')).wait(context)
  expect((await f.harness.waitForTask(card.parked!.task, context)).state.status).toBe('terminal')
  expect((await messageLog(f)).find((m) => m.id === card.id)?.state).toBe('dismissed')
})

it('lets a superseded wake send its committed notice without returning to sleep', async () => {
  const release = Promise.withResolvers<void>()
  const gate = { phase: 'wake' as const, entered: false, promise: release.promise }
  const f = await fixture(undefined, true, gate)
  const id = await quietBranch(f)
  await (await f.submit(id, 'first')).wait(context)
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  const [old] = await quietTasks(f, id)
  try {
    f.advance(60_000)
    await until(() => gate.entered)
    await (await f.submit(id, 'new work')).wait(context)
    const record = await f.harness.getTask(old.id, context)
    expect(record?.abortRequested).toBeFalsy()
    expect(quietPhase(record!)).toBe('wake')
  } finally {
    release.resolve()
  }
  expect((await f.harness.waitForTask(old.id, context)).state.outcome.status).toBe('completed')
  await until(async () => (await f.entries(f.ultimate, 'watchdog.quiet')).length === 1)
})

it('stops an untracked quiet sleeper on open and retains the current one', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  await (await f.submit(id, 'current run')).wait(context)
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  const [current] = await quietTasks(f, id)
  const task = quietWatch(f.host).task
  const older = await f.harness.commit(
    (tx) =>
      tx.createTask(
        task,
        current.input as unknown as Parameters<typeof task.definition.initial>[0],
        {
          conversationId: id,
          ownership: { kind: 'conversation' },
          background: true,
        },
      ),
    context,
  )
  f.harness.resume()
  await until(async () => (await f.harness.getTask(older, context))?.state.status === 'sleeping')
  await f.reopen()
  expect((await f.harness.waitForTask(older, context)).state.outcome.status).toBe('aborted')
  expect((await f.harness.getTask(current.id, context))?.state.status).toBe('sleeping')
})

it('wakes the starter once after quiet, including across restart, and cancels superseded checks', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  await f.submit(id, 'first')
  await until(async () =>
    (await quietTasks(f, id)).some((task) => task.state.status === 'sleeping'),
  )
  f.advance(30_000)
  await f.submit(id, 'the latest input')
  await until(
    async () =>
      (await quietTasks(f, id)).filter((task) => task.state.status === 'terminal').length === 1 &&
      (await quietTasks(f, id)).filter((task) => task.state.status === 'sleeping').length === 1,
  )
  await f.reopen()
  f.advance(29_999)
  expect(await f.entries(f.ultimate, 'watchdog.quiet')).toHaveLength(0)
  f.advance(30_001)
  await until(async () => (await f.entries(f.ultimate, 'watchdog.quiet')).length === 1)
  expect((await f.entries(f.ultimate, 'watchdog.quiet'))[0].data).toMatchObject({
    text: `#${id} is quiet for 1 min. The last input came from the user.`,
  })
  await f.reopen()
  expect(await f.entries(f.ultimate, 'watchdog.quiet')).toHaveLength(1)
})

it('gives no quiet wake while a submission is queued or landing, and gives one when it clears before the check', async () => {
  const f = await fixture()
  const queued = await quietBranch(f, 'Queued branch')
  const landing = await quietBranch(f, 'Landing branch')
  const cleared = await quietBranch(f, 'Cleared branch')
  const setQueue = (items: { conversationId: number; state?: 'queued' | 'landing' }[]) =>
    f.harness.commit(async (tx) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      index.queue = items.map(
        (item, position) =>
          ({
            id: `q${position}`,
            conversationId: item.conversationId,
            source: '/repo',
            state: item.state ?? 'queued',
            steps: [],
            tip: 't',
          }) as never,
      )
    }, context)
  await setQueue([
    { conversationId: queued, state: 'queued' },
    { conversationId: landing, state: 'landing' },
    { conversationId: cleared, state: 'queued' },
  ])
  for (const id of [queued, landing, cleared]) await f.submit(id, 'first')
  await until(async () => {
    for (const id of [queued, landing, cleared])
      if (!(await quietTasks(f, id)).some((task) => task.state.status === 'sleeping')) return false
    return true
  })
  // The cleared branch's submission is gone before its quiet check; the other two still wait in the lander queue.
  await setQueue([
    { conversationId: queued, state: 'queued' },
    { conversationId: landing, state: 'landing' },
  ])
  f.advance(60_000)
  await until(async () => {
    const stale = async (id: ConversationId) =>
      (await quietTasks(f, id)).some(
        (task) =>
          task.state.status === 'sleeping' &&
          (task.state.checkpoint as { phase?: string } | undefined)?.phase === 'stale',
      )
    return (await stale(queued)) && (await stale(landing)) && (await stale(cleared))
  })
  const wakes = await f.entries(f.ultimate, 'watchdog.quiet')
  expect(wakes).toHaveLength(1)
  expect(wakes[0].data).toMatchObject({
    text: `#${cleared} is quiet for 1 min. The last input came from the user.`,
  })
})

it.each(['Yes', 'dismiss', 'movement'])(
  'settles one stale confirmation (%s) without answering in a branch run',
  async (decision) => {
    const f = await fixture()
    const id = await quietBranch(f)
    await f.submit(id, 'do some work')
    await until(async () =>
      (await quietTasks(f, id)).some((task) => task.state.status === 'sleeping'),
    )
    f.advance(3_600_000)
    await until(async () => (await messageLog(f)).some((m) => m.from === id && m.to === 'user'))
    await f.reopen()
    const [card] = (await messageLog(f)).filter((m) => m.from === id && m.to === 'user')
    expect(card.questions).toEqual([
      { kind: 'confirm', ref: '1', text: `Conclude #${id} Quiet branch?` },
    ])
    const other = await f.conversation('Other agent')
    const records = await f.harness.commit(async (tx) => {
      const incoming = await f.messages.append(tx, {
        from: other,
        to: id,
        text: 'Can you reply?',
        reply: true,
        state: 'delivered',
      })
      const outgoing = await f.messages.append(tx, {
        from: id,
        to: other,
        text: 'Any news?',
        reply: true,
        state: 'delivered',
      })
      return [incoming.id, outgoing.id]
    }, context)
    if (decision === 'movement') await f.submit(id, 'keep working')
    else if (decision === 'dismiss') await f.messages.dismiss(card.id, context)
    else await f.messages.answer(card.id, `1: ${decision}`, context)
    await until(
      async () =>
        (await messageLog(f)).find((message) => message.id === card.id)?.state ===
        (decision === 'Yes' ? 'answered' : 'dismissed'),
    )
    await until(async () =>
      (await quietTasks(f, id)).some((task) => task.state.status === 'terminal'),
    )
    expect((await f.harness.commit(concludedIn, context)).has(id)).toBe(decision === 'Yes')
    expect((await messageLog(f)).filter((m) => records.includes(m.id)).map((m) => m.state)).toEqual(
      Array(2).fill(decision === 'Yes' ? 'unanswered' : 'delivered'),
    )
    expect(await f.entries(id, 'pi.user')).toHaveLength(decision === 'movement' ? 2 : 1)
    if (decision === 'dismiss') f.advance(3_600_000)
    expect((await messageLog(f)).filter((m) => m.from === id && m.to === 'user')).toHaveLength(1)
  },
)

it('gives a branch with no starter the stale card and no quiet wake', async () => {
  const f = await fixture()
  const id = await quietBranch(f, 'Lone branch', false)
  await f.submit(id, 'do some work')
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  f.advance(3_600_000)
  await until(async () => (await messageLog(f)).some((m) => m.from === id && m.parked?.system))
  const [card] = (await messageLog(f)).filter((m) => m.from === id && m.parked?.system)
  expect(card.questions).toEqual([
    { kind: 'confirm', ref: '1', text: `Conclude #${id} Lone branch?` },
  ])
  // The quiet check ran before the card: nobody was woken.
  expect(await f.entries(f.ultimate, 'watchdog.quiet')).toHaveLength(0)
})

it('closes a stale card and ends its waiter when Pi continues without placing input', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  const branch = (await f.harness.conversation(id, context))!
  const open = async () =>
    (await messageLog(f)).filter(
      (m) => m.from === id && m.parked?.system && m.state === 'delivered',
    )
  await f.submit(id, 'finish some work')
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  f.advance(3_600_000)
  await until(async () => (await open()).length === 1)
  const [old] = await open()
  const continuation = await branch.submit({ type: 'continue' }, context)
  expect(await continuation.wait(context)).toMatchObject({ status: 'unanswered' })
  expect(await f.harness.waitForTask(old.parked!.task, context)).toMatchObject({
    state: { status: 'terminal', outcome: { status: 'completed' } },
  })
  expect((await messageLog(f)).find((m) => m.id === old.id)?.state).toBe('dismissed')
  expect(await open()).toEqual([])
  await expect(f.messages.answer(old.id, 'Yes', context)).rejects.toThrow('no longer open')
  expect(await f.entries(id, 'pi.user')).toHaveLength(1)

  await f.submit(id, 'do some more work')
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  f.advance(3_600_000)
  await until(async () => (await open()).length === 1)
  expect((await open())[0].id).not.toBe(old.id)
  expect((await f.harness.commit(concludedIn, context)).has(id)).toBe(false)
})

it('starts a full new stale period on No and asks once after restart without waking either model', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  const cards = async () => (await messageLog(f)).filter((m) => m.from === id && m.parked?.system)
  await f.submit(id, 'do some work')
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  f.advance(3_600_000)
  await until(async () => (await cards()).length === 1)
  const [old] = await cards()
  const starterWakes = (await f.entries(f.ultimate, 'watchdog.quiet')).length
  f.advance(600_000)
  const answeredAt = f.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(answeredAt)
  try {
    await f.messages.answer(old.id, 'No', context)
  } finally {
    clock.mockRestore()
  }
  const due = answeredAt + 3_600_000
  await until(async () =>
    (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping' && t.state.until === due),
  )
  await f.reopen()
  f.advance(3_599_999)
  expect(await cards()).toHaveLength(1)
  f.advance(1)
  await until(async () => (await cards()).length === 2)
  expect((await cards()).map((m) => m.state)).toEqual(['answered', 'delivered'])
  expect((await f.harness.commit(concludedIn, context)).has(id)).toBe(false)
  expect(await f.entries(id, 'pi.user')).toHaveLength(1)
  expect(await f.entries(f.ultimate, 'watchdog.quiet')).toHaveLength(starterWakes)
})

it('defers stale confirmation while a landing is pending and ignores Yes if one starts', async () => {
  const f = await fixture()
  const id = await quietBranch(f)
  const landing = (pending: boolean) =>
    f.harness.commit(async (tx) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      index.queue = pending ? [{ conversationId: id } as never] : []
    }, context)
  const cards = async () => (await messageLog(f)).filter((m) => m.from === id && m.parked?.system)
  const deferred = () => {
    const untilAt = f.now() + 60_000
    return until(async () =>
      (await quietTasks(f, id)).some(
        (t) => t.state.status === 'sleeping' && t.state.until === untilAt,
      ),
    )
  }
  await landing(true)
  await f.submit(id, 'do some work')
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  f.advance(3_600_000)
  await deferred()
  f.advance(60_000)
  await deferred()
  expect(await cards()).toEqual([])

  await landing(false)
  f.advance(60_000)
  await until(async () => (await cards()).length === 1)
  await landing(true)
  await f.messages.answer((await cards())[0].id, 'Yes', context)
  await deferred()
  expect((await f.harness.commit(concludedIn, context)).has(id)).toBe(false)
  expect(await f.entries(id, 'pi.user')).toHaveLength(1)
})

it('only watches an ordinary chat while it owes an agent a reply', async () => {
  let reply: { to: string; re: number; text: string } | undefined
  const f = await fixture(() => {
    if (!reply) return fauxAssistantMessage('Done.')
    const args = reply
    reply = undefined
    return fauxAssistantMessage([fauxToolCall('agent_message', args)], { stopReason: 'toolUse' })
  })
  f.installMessages()
  await f.settings()
  const sender = await f.conversation('Sender')
  const id = await f.conversation('Ordinary chat')
  await f.harness.commit(async (tx) => {
    ;(await tx.doc(Metadata, id)).label = 'chat'
  }, context)
  const chat = (await f.harness.conversation(id, context))!
  await (await f.submit(id, 'A normal input')).wait(context)
  expect(await quietTasks(f, id)).toEqual([])

  const send = (text: string, expectsReply: boolean) =>
    f.messages.dispatch(sender, { to: `#${id}`, text, reply: expectsReply }, context)
  const note = await send('For your information', false)
  await until(async () => (await messageLog(f)).find((m) => m.id === note)?.state === 'delivered')
  await chat.waitForIdle(context)
  expect(await quietTasks(f, id)).toEqual([])

  const asked = await send('Will you answer?', true)
  await until(async () => (await quietTasks(f, id)).some((t) => t.state.status === 'sleeping'))
  const [watch] = await quietTasks(f, id)
  reply = { to: `#${sender}`, re: asked, text: 'Here is my reply.' }
  await (await f.submit(id, 'Answer the agent now')).wait(context)
  expect((await messageLog(f)).find((m) => m.id === asked)?.state).toBe('answered')
  expect((await f.harness.waitForTask(watch.id, context)).state.outcome.status).toBe('aborted')
  expect(await quietTasks(f, id)).toHaveLength(1)
})

it.each(['chat', 'subagent', 'concluded sender'])(
  'nudges %s once, then closes the record and delivery after a second miss',
  async (kind) => {
    const f = await fixture()
    f.installMessages()
    await f.settings()
    const sender = await f.conversation('Sender')
    const recipient = await f.conversation('Recipient', kind === 'subagent' ? sender : undefined)
    if (kind === 'chat')
      await f.harness.commit(async (tx) => {
        ;(await tx.doc(Metadata, recipient)).label = 'chat'
      }, context)
    const message = await f.messages.dispatch(
      sender,
      { to: `#${recipient}`, text: 'Will you answer?', reply: true },
      context,
    )
    const delivery = async () =>
      f.harness.commit(
        async (tx) => (await tx.scanTasks({ kind: 'board.delivery' }, 1)).items[0],
        context,
      )
    await until(
      async () => (await messageLog(f)).find((m) => m.id === message)?.state === 'delivered',
    )
    await until(async () =>
      (await quietTasks(f, recipient)).some((t) => t.state.status === 'sleeping'),
    )
    f.advance(30_000)
    await f.submit(recipient, 'New input before the quiet period ends')
    await until(
      async () =>
        (await quietTasks(f, recipient)).filter((t) => t.state.status === 'terminal').length ===
          1 &&
        (await quietTasks(f, recipient)).filter((t) => t.state.status === 'sleeping').length === 1,
    )
    await f.reopen()
    f.advance(59_999)
    expect(await f.entries(recipient, 'watchdog.quiet')).toHaveLength(0)
    f.advance(1)
    await until(async () => (await f.entries(recipient, 'watchdog.quiet')).length === 1)
    expect((await messageLog(f)).find((m) => m.id === message)).toMatchObject({
      nudged: 1,
      state: 'delivered',
    })
    expect((await delivery()).state.status).not.toBe('terminal')
    if (kind === 'concluded sender')
      await f.harness.commit(async (tx) => {
        const ui = await tx.doc(UiState, ROOT_CONVERSATION_ID)
        ui['ext.conversations.concluded'] = [sender]
      }, context)
    await until(
      async () =>
        (await quietTasks(f, recipient)).length === 3 &&
        (await quietTasks(f, recipient)).some((t) => t.state.status === 'sleeping'),
    )
    await f.reopen()
    f.advance(60_000)
    await until(async () => (await delivery()).state.status === 'terminal')
    expect((await messageLog(f)).find((m) => m.id === message)?.state).toBe('unanswered')
    if (kind !== 'concluded sender')
      await until(async () => (await f.entries(sender, 'watchdog.quiet')).length === 1)
    expect(await f.entries(sender, 'watchdog.quiet')).toHaveLength(
      kind === 'concluded sender' ? 0 : 1,
    )
    expect(await f.entries(recipient, 'watchdog.quiet')).toHaveLength(1)
  },
)

it('does not nudge a recipient while a branch started after the message arrived remains open', async () => {
  const f = await fixture()
  f.installMessages()
  await f.settings()
  const sender = await f.conversation('Sender')
  const recipient = await f.conversation('Recipient')
  const message = await f.messages.dispatch(
    sender,
    { to: `#${recipient}`, text: 'Delegate this', reply: true },
    context,
  )
  await until(
    async () => (await messageLog(f)).find((m) => m.id === message)?.state === 'delivered',
  )
  const branch = await f.conversation('Delegated')
  await f.harness.commit(async (tx) => {
    const started = await tx.doc(Started, branch)
    started.by = recipient
    started.at = Math.max(Date.now(), f.now()) + 1
  }, context)
  await until(async () =>
    (await quietTasks(f, recipient)).some((t) => t.state.status === 'sleeping'),
  )
  f.advance(60_000)
  await until(async () =>
    (await quietTasks(f, recipient)).every((t) => t.state.status === 'terminal'),
  )
  expect(await f.entries(recipient, 'watchdog.quiet')).toHaveLength(0)
  expect((await messageLog(f)).find((m) => m.id === message)?.nudged).toBeUndefined()
  await f.harness.commit((tx) => concludeIn(f.host, tx, [branch]), context)
  await f.submit(recipient, 'The delegated work ended.')
  await until(async () =>
    (await quietTasks(f, recipient)).some((t) => t.state.status === 'sleeping'),
  )
  f.advance(60_000)
  await until(async () => (await f.entries(recipient, 'watchdog.quiet')).length === 1)
})

it('ends a parked confirmation when the branch is concluded elsewhere', async () => {
  const f = await fixture()
  const branch = await quietBranch(f)
  await f.submit(branch, 'answer once')
  await until(async () => (await quietTasks(f, branch)).some((t) => t.state.status === 'sleeping'))
  f.advance(3_600_000)
  await until(async () => (await messageLog(f)).some((m) => m.from === branch && m.to === 'user'))
  await f.harness.commit((tx) => concludeIn(f.host, tx, [branch]), context)
  await until(async () => (await quietTasks(f, branch)).every((t) => t.state.status === 'terminal'))
  expect((await messageLog(f)).find((m) => m.from === branch && m.to === 'user')?.state).toBe(
    'unanswered',
  )
  expect(await f.entries(branch, 'pi.user')).toHaveLength(1)
})
