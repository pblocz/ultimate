import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { fauxAssistantMessage, fauxText, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import { awaitWithContext } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { afterEach, vi } from 'vitest'
import { obj, str } from '@earendil-works/pi-schema'
import { defineDoc, defineExtension, defineTask, defineTool } from '@earendil-works/pi-durable'
import type { OpenHost } from '@ultimate/server/harness.ts'
import { context, prepareHarness } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { MessagesService } from '@ultimate/ext/messages/api.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import messages from '@ultimate/ext/messages/server.ts'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import type { ConversationsService } from '@ultimate/ext/conversations/api.ts'
import codemodeExtension from '@ultimate/ext/codemode/server.ts'
import { createChild } from '@ultimate/ext/subagents/children.ts'
import type { SubagentsService } from '@ultimate/ext/subagents/api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'
import type { ExtensionInfo } from '@ultimate/shared/protocol.ts'
import { apis, eventHost, temp, until as waitFor } from '@ultimate/test/helpers.ts'
import automations, { actions, Automations } from '../server.ts'
import type { AutomationListItem } from '../types.ts'

/** Advance the scheduler's timers while the shared helper measures IO against a real deadline. */
export const until = (test: () => boolean | Promise<boolean>, timeout = 7000) =>
  waitFor(test, timeout, () => vi.advanceTimersByTimeAsync(50))

const hosts: OpenHost[] = []
afterEach(async () => {
  for (const host of hosts.splice(0)) await host.close()
  vi.useRealTimers()
})

/** A record of a shape this extension no longer reads, written straight into the ledger. */
export const OldShape = defineDoc<{ next: number; automations: Record<string, JsonValue> }>({
  kind: 'ultimate.automations',
  checkpointWhen: () => false,
  version: 4,
  scope: 'session',
  initial: () => ({ next: 1, automations: {} }),
})

/** Wait on the test's fake timers: the clock a fake process runner paces its checks with. */
export const fakeClock = {
  sleep: (ms: number) => new Promise<void>((resolve) => void setTimeout(resolve, ms)),
}

/** A task with no input: a conversation owned by it has an owner task without an automation field. */
export const NullAnchor = defineTask<null, { phase: 'done' }, null>({
  name: 'tester.null-anchor',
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

export async function fixture(config: { resources?: Record<string, unknown> } = {}) {
  const provided = new Map<string, unknown>()
  const root = await temp('ultimate-automations-')
  const userHome = await temp()
  await mkdir(join(root, 'agents'))
  await writeFile(
    join(root, 'agents/writer.md'),
    '---\nname: writer\ndescription: Writes\ntools: [hold]\nisolate: worktree\n---\nOnly write the report.\n',
  )
  await writeFile(
    join(root, 'agents/echoer.md'),
    '---\nname: echoer\ndescription: Echoes\ntools: [echo]\n---\nEcho the value.\n',
  )
  await writeFile(
    join(root, 'agents/helper.md'),
    '---\nname: helper\ndescription: Helps\ntools: [subagent]\n---\nStart subagents.\n',
  )
  await writeFile(
    join(root, 'agents/all.md'),
    '---\nname: all\ndescription: All tools\n---\nUses every tool.\n',
  )
  const prepared = await prepareHarness({
    ultimateRoot: root,
    userHome,
    home: join(root, 'home'),
    faux: fauxProvider(),
  })
  let opened: OpenHost
  let enabled = true
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  let base: ExtensionInfo[] = [
    { name: 'tester', enabled: true, events: ['tester.happened', 'tester.other'] },
  ] as ExtensionInfo[]
  const waiting = new Set<() => void>()
  const notices: string[] = []
  const resources = new Map<string, unknown>(Object.entries(config.resources ?? {}))
  const events = eventHost(() => opened.harness, 'automations')
  const releasers = new Set<() => Promise<void>>()
  prepared.registry.install(
    defineExtension({
      name: 'subagents',
      tasks: [NullAnchor],
      tools: [
        defineTool({
          name: 'hold',
          description: 'Wait',
          parameters: obj({}),
          replay: 'safe',
          execute: async (_args, _api, ctx) => {
            let finish = () => {}
            await awaitWithContext(
              new Promise<void>((resolve) => {
                finish = () => {
                  waiting.delete(finish)
                  resolve()
                }
                waiting.add(finish)
              }),
              ctx,
            ).finally(() => waiting.delete(finish))
            return { output: [{ type: 'text', text: 'Released' }] }
          },
        }),
        defineTool({
          name: 'echo',
          description: 'Echo a value',
          parameters: obj({ value: str() }),
          replay: 'safe',
          execute: async ({ value }) => ({ output: [{ type: 'text', text: value }] }),
        }),
        defineTool({
          name: 'plain',
          description: 'Returns the main agent value',
          parameters: obj({}),
          replay: 'safe',
          execute: async () => ({ output: [{ type: 'text', text: 'plain value' }] }),
        }),
        defineTool({
          name: 'subagent',
          description: 'Delegate',
          parameters: obj({}),
          replay: 'safe',
          execute: async () => ({ output: [{ type: 'text', text: 'Delegated' }] }),
        }),
      ],
    }),
  )
  /** One load of the extension: its host, its lifecycle callbacks and its own `home` folder. */
  function facet(home: string) {
    const opens: (() => Promise<void>)[] = []
    const closes: (() => Promise<void>)[] = []
    const own = new Set<() => Promise<void>>()
    const loadHost = {
      ...prepared,
      home,
      // The temporary clone has no extensions folder.
      agentFolders: () => [],
      resource: <T>(key: string, create: () => T) => {
        if (!resources.has(key)) resources.set(key, create())
        return resources.get(key) as T
      },
      ...events,
      notice: (message: string) => void notices.push(message),
      onOpen: (callback: () => Promise<void>) => void opens.push(callback),
      onRelease: (callback: () => Promise<void>) => {
        own.add(callback)
        releasers.add(callback)
      },
      onClose: (callback: () => Promise<void>) => void closes.push(callback),
      projectSetup: async () => ({ decision: false }),
      harness: () => opened.harness,
      metadata: Metadata,
      extensions: () => [...base, { name: 'subagents', enabled, events: [] }] as ExtensionInfo[],
      ...apis(provided),
    }
    const extension = automations(loadHost as unknown as Parameters<typeof automations>[0])
    return {
      host: loadHost,
      extension,
      /** Run this load's `onOpen` callbacks, as the extension manager does. */
      async open() {
        for (const callback of opens) await callback()
      },
      /** Run this load's `onClose` cleanups, as the extension manager does before a replacement opens. */
      async close() {
        for (const callback of closes.splice(0)) await callback()
        for (const callback of own) releasers.delete(callback)
      },
    }
  }
  const first = facet(join(root, 'home'))
  const host = first.host
  const extension = first.extension
  provided.set('subagents', {
    residents: async () => [],
    createChild: (tx, options) => createChild(host, tx, options),
    standing: async (name: string) => {
      throw new Error(`Unknown standing agent ${name}`)
    },
  } satisfies Partial<SubagentsService>)
  provided.set(ConversationsApi.name, {
    summaryModel: async () => undefined,
    accountResponse: async () => {},
  } satisfies Partial<ConversationsService>)
  prepared.registry.install(messages(host as unknown as Parameters<typeof messages>[0]))
  prepared.registry.install(extension)
  prepared.registry.install(
    codemodeExtension(host as unknown as Parameters<typeof codemodeExtension>[0]),
  )
  const route: FauxResponseFactory = (transcript) => {
    prepared.faux!.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text =
      typeof last.content === 'string'
        ? last.content
        : last.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('')
    if (last.role === 'user' && text === 'Fail the prompt')
      return fauxAssistantMessage('', {
        stopReason: 'error',
        errorMessage: 'Test provider failure',
      })
    if (last.role === 'user' && text === 'HOLD')
      return fauxAssistantMessage([fauxToolCall('hold', {})], { stopReason: 'toolUse' })
    return fauxAssistantMessage([fauxText(`Answer: ${text}\nSecond line`)])
  }
  /** A harness open host whose close also runs the loaded extensions' `onRelease` callbacks, as the server does. */
  const track = (open: OpenHost) => {
    const tracked: OpenHost = {
      ...open,
      async close() {
        for (const callback of releasers) await callback()
        await open.close()
      },
    }
    hosts.push(tracked)
    return tracked
  }
  prepared.faux!.setResponses([route])
  opened = track(await prepared.open())
  await first.open()
  await events.start()
  const action = async (
    name: keyof typeof actions,
    args: JsonValue = {},
    conversationId?: number,
  ): Promise<unknown> => actions[name](args, { host, conversationId } as unknown as ActionContext)
  const records = async () =>
    Object.values((await opened.harness.snapshot(Automations, context))?.automations ?? {})
  const listed = async () => (await action('list')) as AutomationListItem[]
  return {
    prepared,
    extension,
    host,
    first,
    /** Load the extension again over the same host resource, with its own `home` folder. */
    reload: (home = join(root, 'reloaded-home')) => facet(home),
    notices,
    get opened() {
      return opened
    },
    action,
    records,
    list: listed,
    messages: () => host.want(MessagesApi)!,
    useMessages: (service: MessagesService) => provided.set(MessagesApi.name, service),
    disableDependency: () => {
      enabled = false
    },
    /** The extension list the host reports: which events the selector offers follows it. */
    setExtensions: (list: ExtensionInfo[]) => {
      base = list
    },
    /** Hold until the reactors handled every event emitted so far. */
    settled: events.settled,
    held: () => waiting.size > 0,
    release: () => {
      for (const finish of waiting) finish()
    },
    /** Emit a durable event as another extension would, from `conversation` when given. */
    emit: async (name: string, data: JsonValue) =>
      opened.harness.commit((tx) => host.emit(tx, defineEvent(name), data), context),
    async reopen() {
      if (hosts.includes(opened)) {
        await first.close()
        await opened.close()
        hosts.splice(hosts.indexOf(opened), 1)
      }
      opened = track(await prepared.open())
      await first.open()
      await events.start()
    },
    async close() {
      await first.close()
      await opened.close()
      hosts.splice(hosts.indexOf(opened), 1)
    },
  }
}
export type Fixture = Awaited<ReturnType<typeof fixture>>
