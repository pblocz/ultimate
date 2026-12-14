import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { fauxAssistantMessage, fauxText, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import { awaitWithContext } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { afterEach, vi } from 'vitest'
import { obj } from '@earendil-works/pi-schema'
import { defineDoc, defineExtension, defineTool } from '@earendil-works/pi-durable'
import type { OpenHost } from '@ultimate/server/harness.ts'
import { context, prepareHarness } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { MessagesService } from '@ultimate/ext/messages/api.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import messages from '@ultimate/ext/messages/server.ts'
import { createChild } from '@ultimate/ext/subagents/children.ts'
import type { SubagentsService } from '@ultimate/ext/subagents/api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'
import type { ExtensionInfo } from '@ultimate/shared/protocol.ts'
import { apis, eventHost, temp, until as waitFor } from '@ultimate/test/helpers.ts'
import automations, { actions, Automations } from '../server.ts'
import type { Automation, AutomationListItem } from '../types.ts'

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

export async function fixture(config: { resources?: Record<string, unknown> } = {}) {
  const provided = new Map<string, unknown>()
  const root = await temp('ultimate-automations-')
  const userHome = await temp()
  await mkdir(join(root, 'agents'))
  await writeFile(
    join(root, 'agents/writer.md'),
    '---\nname: writer\ndescription: Writes\ntools: [hold]\nisolate: worktree\n---\nOnly write the report.\n',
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
  let release: (() => void) | undefined
  const notices: string[] = []
  const onOpens: (() => Promise<void>)[] = []
  const events = eventHost(() => opened.harness, 'automations')
  prepared.registry.install(
    defineExtension({
      name: 'subagents',
      tools: [
        defineTool({
          name: 'hold',
          description: 'Wait',
          parameters: obj({}),
          replay: 'safe',
          execute: async (_args, _api, ctx) => {
            await awaitWithContext(
              new Promise<void>((resolve) => {
                release = resolve
              }),
              ctx,
            )
            return { output: [{ type: 'text', text: 'Released' }] }
          },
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
  const resources = new Map<string, unknown>(Object.entries(config.resources ?? {}))
  const closes: (() => Promise<void>)[] = []
  const host = {
    ...prepared,
    // The temporary clone has no extensions folder.
    agentFolders: () => [],
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    ...events,
    notice: (message: string) => void notices.push(message),
    onOpen: (callback: () => Promise<void>) => void onOpens.push(callback),
    onRelease: () => {},
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
    projectSetup: async () => ({ decision: false }),
    harness: () => opened.harness,
    metadata: Metadata,
    extensions: () => [...base, { name: 'subagents', enabled, events: [] }] as ExtensionInfo[],
    ...apis(provided),
  }
  provided.set('subagents', {
    residents: async () => [],
    createChild: (tx, options) => createChild(host, tx, options),
    standing: async (name: string) => {
      throw new Error(`Unknown standing agent ${name}`)
    },
  } satisfies Partial<SubagentsService>)
  prepared.registry.install(messages(host as unknown as Parameters<typeof messages>[0]))
  const extension = automations(host as unknown as Parameters<typeof automations>[0])
  prepared.registry.install(extension)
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
  prepared.faux!.setResponses([route])
  opened = await prepared.open()
  hosts.push(opened)
  for (const callback of onOpens) await callback()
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
    held: () => !!release,
    release: () => release!(),
    /** Emit a durable event as another extension would, from `conversation` when given. */
    emit: async (name: string, data: JsonValue) =>
      opened.harness.commit((tx) => host.emit(tx, defineEvent(name), data), context),
    async reopen() {
      if (hosts.includes(opened)) await shut()
      opened = await prepared.open()
      hosts.push(opened)
      for (const callback of onOpens) await callback()
      await events.start()
    },
    close: shut,
  }
  async function shut() {
    for (const callback of closes) await callback()
    await opened.close()
    hosts.splice(hosts.indexOf(opened), 1)
  }
}
export type Fixture = Awaited<ReturnType<typeof fixture>>
export type { Automation }
