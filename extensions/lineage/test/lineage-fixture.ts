import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Message } from '@earendil-works/pi-ai'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { estimateMessageTokens } from '@earendil-works/pi-ai/utils/estimate'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { defineExtension, defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationDocToken, ConversationId, JsonObject } from '@earendil-works/pi-durable'
import { afterAll } from 'vitest'
import type { OpenHost, PreparedHost } from '@ultimate/server/harness.ts'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { seedHead, temp } from '@ultimate/test/helpers.ts'
import { Subagents } from '@ultimate/ext/subagents/api.ts'

/**
 * The lineage tests run on the shared extension harness: the real extension manager loads every built-in extension and
 * the real conversation backend serves their conversation list, so a file starts no full server and still reads what
 * the server gives an extension. A full server stays only where a check needs one (the HTTP routes).
 */
export type FixtureHost = {
  faux: FauxProviderHandle | undefined
  registry: PreparedHost['registry']
  modelRuntime: PreparedHost['modelRuntime']
  projectRoot: string
  userHome: string
  home: string
  /** The conversation list the real backend serves extensions. */
  conversations: () => ConversationSummary[]
  /** Find a loaded document by kind, as an extension's `host.doc(kind)` does. */
  doc: (kind: string) => ConversationDocToken<JsonObject> | undefined
}
export type Hosted = {
  harness: OpenHost['harness']
  host: { registry: PreparedHost['registry'] }
}
export type Server = {
  harness: OpenHost['harness']
  root: OpenHost['root']
  host: FixtureHost
  /** One loaded extension's action, as the browser route calls it: `{ result }`, or the action's error message. */
  call(name: string, action: string, args?: unknown): Promise<{ result?: unknown; error?: string }>
  close(): Promise<void>
}

export type FixtureOptions = {
  /** The durable home to reopen; a new one by default. */
  home?: string
  /** The project settings the extensions read, as the server reads `.ultimate/settings.json` of the project. */
  settings?: Record<string, unknown>
  /** The user settings, at the home's `.ultimate/settings.json`. */
  userSettings?: Record<string, unknown>
  /** The model answers, set before the harness opens so a resumed task finds them. */
  route?: (faux: FauxProviderHandle) => FauxResponseFactory
  /** More project extensions, written into `.ultimate/extensions/<name>/server.ts` and so loaded by the harness. */
  probes?: Record<string, string>
  /** The faux provider's models: one that reasons supports a thinking level, as a real one does. */
  models?: { id: string; reasoning?: boolean }[]
}

/** The project extension that starts a branch through the lineage service, which the harness does not expose: the
 * `branch` tool needs it and no action starts a branch. It also calls the lineage service's memory update for one
 * landing, which the lander does; and it defines the two documents lineage used to keep, so a test can give a project an
 * old tally and check that nothing writes it any more. The harness trusts the project, so it loads enabled; the project
 * sits outside the checkout, so the lineage contract comes in by its absolute path.
 */
const branchProbe = `import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { defineDoc } from '@earendil-works/pi-durable'
import { LineageApi } from ${JSON.stringify(resolve('extensions/lineage/api.ts'))}

export const Roots = defineDoc({
  kind: 'lineage.roots',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ roots: [1] }),
})

export const Tally = defineDoc({
  kind: 'lineage.tally',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ abstracts: {}, tokens: 0 }),
})

export const docs = [Roots, Tally]

export const actions = {
  branch: (input, { host }) => host.need(LineageApi).branch(input, BACKGROUND_CONTEXT),
  start: (input, { host }) => host.need(LineageApi).start(input, BACKGROUND_CONTEXT),
  // The memory update of one landing, as the lander asks for it: inside the caller's transaction.
  landingMemory: (input, { host }) =>
    host.harness().commit((tx) => host.need(LineageApi).landingMemory(input, tx), BACKGROUND_CONTEXT),
}

export default { name: 'lineage-probe' }
`

export const servers: Server[] = []
afterAll(async () => {
  for (const server of servers.splice(0)) await server.close()
})

/** Open the extensions and the conversation backend over one durable home, as the server does, without the server. */
export async function fixture(options: FixtureOptions = {}) {
  const home = options.home ?? (await temp('ultimate-lineage-'))
  // A project of its own, so a test's project settings read as the server reads them, apart from the user's.
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate/extensions/lineage-probe'), { recursive: true })
  await writeFile(join(projectRoot, '.ultimate/extensions/lineage-probe/server.ts'), branchProbe)
  for (const [name, source] of Object.entries(options.probes ?? {})) {
    await mkdir(join(projectRoot, '.ultimate/extensions', name), { recursive: true })
    await writeFile(join(projectRoot, '.ultimate/extensions', name, 'server.ts'), source)
  }
  // `web` needs the web channel and its bundle, `update` reaches the network: neither is a subject of these files.
  const settings = { extensions: { disable: ['web', 'update'] }, ...options.settings }
  await writeFile(join(projectRoot, '.ultimate/settings.json'), JSON.stringify(settings))
  if (options.userSettings) {
    await mkdir(join(home, '.ultimate'), { recursive: true })
    await writeFile(join(home, '.ultimate/settings.json'), JSON.stringify(options.userSettings))
  }
  const opened = await extensionHarness(
    {
      ultimateRoot: resolve('.'),
      projectRoot,
      userHome: home,
      home,
      ...(options.models ? { faux: fauxProvider({ models: options.models }) } : {}),
    },
    (prepared) => {
      if (options.route) prepared.faux!.setResponses([options.route(prepared.faux!)])
    },
  )
  const server: Server = {
    get harness() {
      return opened.harness
    },
    get root() {
      return opened.root
    },
    host: {
      faux: opened.host.faux,
      registry: opened.host.registry,
      modelRuntime: opened.host.modelRuntime,
      projectRoot,
      userHome: home,
      home,
      conversations: () => opened.conversations(),
      doc: opened.extensions.doc,
    },
    async call(name: string, action: string, args: unknown = {}) {
      try {
        return {
          result: await opened.extensions.invoke(
            name,
            action,
            args as JsonValue,
            // The fixture stands in for the browser: an action that never aborts.
            new AbortController().signal,
          ),
        }
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) }
      }
    },
    close: () => opened.close(),
  }
  servers.push(server)
  return { server, home }
}

export const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/** The loaded `lineage` prompt section as it renders for `id`. */
export function section(server: Server | Hosted, id: ConversationId) {
  const lineage = server.host.registry.snapshot().extension('lineage')!.sections![0]
  return lineage.render({ conversationId: id } as Parameters<typeof lineage.render>[0], context)
}

/** The default settings of these files: summaries are off, so a title comes from what a branch was asked for. */
const defaultSettings = { summaryModel: 'unavailable/test' }

/**
 * A fixture whose provider answers lineage summaries with LINEAGE SUMMARY (or waits on `gate.condense`), memory
 * distillation with an empty batch, one-shot summaries with a fixed summary, and everything else with the last user
 * text echoed; `requests` keeps every conversation request's messages, `condensed` every compaction prompt,
 * `distilled` every distillation input and `summaries` every summary request.
 */
export async function echoFixture(options: Omit<FixtureOptions, 'route'> = {}) {
  const state = {
    requests: [] as Message[][],
    condensed: [] as string[],
    distilled: [] as string[],
    summaries: [] as { system: string; input: string }[],
    gate: {} as { condense?: Promise<void> },
  }
  const route = (faux: FauxProviderHandle): FauxResponseFactory => {
    const respond: FauxResponseFactory = async (transcript) => {
      faux.appendResponses([respond])
      const [system, first] = transcript.messages
      if (textOf(system.content).startsWith('You condense')) {
        state.condensed.push(textOf(first.content))
        await state.gate.condense
        return fauxAssistantMessage(`LINEAGE SUMMARY of ${textOf(first.content).slice(0, 40)}`)
      }
      if (textOf(system.content).startsWith('You keep a software project')) {
        state.distilled.push(textOf(first.content))
        return fauxAssistantMessage('{"ops":[]}')
      }
      if (/"(activity|title)"/.test(textOf(system.content))) {
        state.summaries.push({ system: textOf(system.content), input: textOf(first.content) })
        return fauxAssistantMessage(
          JSON.stringify({
            activity: 'Worked on the sidebar.',
            title: 'Polish the sidebar',
            summary: 'It polishes the sidebar.',
            feature: 'Sidebar',
          }),
        )
      }
      state.requests.push([...transcript.messages])
      const final = transcript.messages.at(-1)!
      if (final.role === 'toolResult') return fauxAssistantMessage(`Tool: ${textOf(final.content)}`)
      const last = transcript.messages.findLast((message) => message.role === 'user')
      if (textOf(last?.content).startsWith('NOTIFY '))
        return fauxAssistantMessage(
          [fauxToolCall('notify', JSON.parse(textOf(last?.content).slice(7)))],
          { stopReason: 'toolUse' },
        )
      return fauxAssistantMessage(`echo ${textOf(last?.content)}`)
    }
    return respond
  }
  const { server, home } = await fixture({
    ...options,
    settings: { ...defaultSettings, ...options.settings },
    route,
  })
  return { server, home, ...state }
}

/**
 * A fixture where `NOTIFY {json}` calls the notify tool, `SEND {json}` the message tool, and `HOLD` answers only once
 * released.
 */
export async function notifyFixture(options: Omit<FixtureOptions, 'route'> = {}) {
  const hold = Promise.withResolvers<void>()
  const route = (faux: FauxProviderHandle): FauxResponseFactory => {
    const respond: FauxResponseFactory = async (transcript, stream) => {
      faux.appendResponses([respond])
      // A system prompt that changed since the last run follows the history.
      const last = transcript.messages.findLast((message) => message.role !== 'system')!
      const text = textOf(last.content)
      if (last.role === 'toolResult') return fauxAssistantMessage(`Tool: ${text}`)
      if (text.startsWith('NOTIFY '))
        return fauxAssistantMessage([fauxToolCall('notify', JSON.parse(text.slice(7)))], {
          stopReason: 'toolUse',
        })
      if (text.startsWith('SEND '))
        return fauxAssistantMessage([fauxToolCall('agent_message', JSON.parse(text.slice(5)))], {
          stopReason: 'toolUse',
        })
      if (text === 'HOLD')
        await Promise.race([
          hold.promise,
          new Promise((_, fail) =>
            stream?.signal?.addEventListener('abort', () => fail(new Error('aborted'))),
          ),
        ])
      return fauxAssistantMessage(`echo ${text}`)
    }
    return respond
  }
  const { server, home } = await fixture({
    ...options,
    settings: { ...defaultSettings, ...options.settings },
    route,
  })
  return { server, home, release: () => hold.resolve() }
}

/** Start a branch from `args.from`, as the `branch` tool does. */
export async function branchFrom(server: Server, args: Record<string, unknown>) {
  // An empty first conversation is a root that read nothing yet; one with history stays an ordinary root.
  if (args.from === 1) await seedHead(server.harness)
  const { result, error } = await server.call('lineage-probe', 'branch', args)
  if (error) throw new Error(error)
  return (result as { id: ConversationId }).id
}

/** Call the memory update of one landing through the probe, as the lander calls it. */
export async function landingMemory(server: Server, input: Record<string, unknown>) {
  const { result, error } = await server.call('lineage-probe', 'landingMemory', input)
  if (error) throw new Error(error)
  return result
}

/** Wait until `id`'s prompt is delivered and answered. */
export const settled = async (server: Hosted, id: ConversationId) => {
  const conversation = (await server.harness.conversation(id, context))!
  await conversation.waitForIdle(context)
  return conversation
}

/** The model's view of a conversation as [role, text] pairs, system messages left out. */
export const said = (messages: readonly Message[]) =>
  messages
    .filter((message) => message.role !== 'system')
    .map((message) => [message.role, textOf(message.content)])

export const tallyTokens = async (server: Hosted, id: ConversationId) =>
  (await (await server.harness.conversation(id, context))!.context(context)).messages.reduce(
    (sum, message) => sum + estimateMessageTokens(message),
    0,
  )

export const image = { type: 'image', data: 'aW1n', mimeType: 'image/png' } as const

/** A second top-level conversation with the root's model. */
export async function second(server: Server) {
  const { model } = await server.root.agent(context)
  return server.harness.createConversation(
    { ownership: { kind: 'ownerless' }, agent: { model } },
    context,
  )
}

export const ask = async (server: Server, id: ConversationId, content: string) =>
  (
    await (await server.harness.conversation(id, context))!.submit(
      { type: 'input', content },
      context,
    )
  ).wait(context)

export const pendingNotifies = (server: Server) =>
  server.harness.commit(
    async (tx) =>
      (
        await tx.scanTasks({ conversationId: ROOT_CONVERSATION_ID, kind: 'lineage.notify' }, 50)
      ).items.filter((task) => task.state.status !== 'terminal'),
    context,
  )

export const kinds = async (server: Server, id: ConversationId) =>
  (await (await server.harness.conversation(id, context))!.context(context)).entries.map(
    (entry) => entry.kind,
  )

export const anchor = defineTask<null, { phase: 'done' }, null>({
  name: 'lineage-test.anchor',
  version: 1,
  initial: () => ({ phase: 'done' }),
  phases: {
    done: (_task, runtime, caller) =>
      runtime.commit(
        () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
        caller,
      ),
  },
  abort: (_task, runtime, caller) =>
    runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), caller),
})

/** A tool of the delivered extension `extension`, as its folder publishes it. */
export function toolOf(server: Server, extension: string, name: string) {
  return server.host.registry
    .snapshot()
    .extension(extension)!
    .tools!.find((candidate) => candidate.name === name)!
}

/**
 * The api a run of `conversation` gives its tools: a live task of its own, whose records a second call finds. `callId`
 * names the call, so a second tool call with the same api is a replay of the first.
 */
export async function toolApi(server: Server, conversation: ConversationId, callId = 'call-1') {
  const release = Promise.withResolvers<void>()
  const hold = defineTask<null, { phase: 'wait' }, null>({
    name: 'lineage-test.hold',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async (_task, runtime, caller) => {
        await release.promise
        return runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          caller,
        )
      },
    },
    abort: (_task, runtime, caller) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), caller),
  })
  server.host.registry.install(defineExtension({ name: 'lineage-test-hold', tasks: [hold] }))
  const task = await server.harness.commit(
    (tx) =>
      tx.createTask(hold, null, {
        conversationId: conversation,
        ownership: { kind: 'conversation' },
        background: true,
      }),
    context,
  )
  const memos = new Map<string, unknown>()
  const api = {
    conversationId: conversation,
    taskId: task,
    callId,
    now: () => Date.now(),
    memo: async (key: string, value?: unknown, caller?: unknown) =>
      caller === undefined ? memos.get(key) : (memos.set(key, value), value),
    commit: (change: Parameters<typeof server.harness.commit>[0]) =>
      server.harness.commit(change, context),
  } as unknown as Parameters<ReturnType<typeof toolOf>['execute']>[1]
  return { api, task, release: () => release.resolve() }
}

/** Run a tool as a run of `conversation` calls it, and answer its result text. */
export async function runTool(
  server: Server,
  conversation: ConversationId,
  extension: string,
  name: string,
  input: unknown,
  callId = 'call-1',
) {
  const { api, release } = await toolApi(server, conversation, callId)
  const result = await toolOf(server, extension, name).execute(input, api, context)
  release()
  return { result, text: textOf((result as { output?: unknown }).output) }
}

/**
 * A conversation that a subagent holds, as the subagents extension records one when it spawns: the start refuses it as
 * a branch's starter. The task and the register entry stand in for that spawn, which no action offers.
 */
export async function subagentOf(server: Server) {
  server.host.registry.install(defineExtension({ name: 'lineage-test-owner', tasks: [anchor] }))
  return server.harness.commit(async (tx) => {
    const owner = await tx.createTask(anchor, null, {
      conversationId: ROOT_CONVERSATION_ID,
      ownership: { kind: 'conversation' },
      background: true,
    })
    const child = await tx.createConversation({ ownership: { kind: 'task', taskId: owner } })
    ;(await tx.doc(Subagents, ROOT_CONVERSATION_ID)).agents[String(child.id)] = {
      conversationId: ROOT_CONVERSATION_ID,
      agent: 'worker',
      background: false,
      reported: [],
    }
    return child.id
  }, context)
}
