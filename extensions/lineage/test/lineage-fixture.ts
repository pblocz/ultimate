import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Message } from '@earendil-works/pi-ai'
import {
  fauxAssistantMessage,
  fauxToolCall,
  fauxProvider,
} from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { estimateMessageTokens } from '@earendil-works/pi-ai/utils/estimate'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, Extension } from '@earendil-works/pi-durable'
import type { JsonValue } from '@earendil-works/chord/json'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { afterAll } from 'vitest'
import { NoticeEvent } from '@ultimate/shared/events.ts'
import { prepareHarness } from '@ultimate/server/harness.ts'
import type { OpenHost, PreparedHost } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { eventHost, managerAgentFolders, seedTally, temp } from '@ultimate/test/helpers.ts'
import { onCommit } from '@ultimate/lib/commits.ts'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import * as conversationsModule from '@ultimate/ext/conversations/server.ts'
import * as messagesModule from '@ultimate/ext/messages/server.ts'
import * as planModule from '@ultimate/ext/plan/server.ts'
import * as subagentsModule from '@ultimate/ext/subagents/server.ts'
import * as supercoordinatorModule from '@ultimate/ext/supercoordinator/server.ts'
import * as lineageModule from '../server.ts'
import { LineageApi } from '../api.ts'
import type { LineageService } from '../api.ts'

/**
 * The lineage tests run on the core harness with the extensions they assert installed by hand, not a full server:
 * `prepareHarness` opens storage and the models at about a tenth of a server start. A file uses a full server only
 * where its check needs one (the HTTP routes, the extension manager's trace).
 */
export type FixtureHost = {
  faux: FauxProviderHandle | undefined
  registry: PreparedHost['registry']
  modelRuntime: PreparedHost['modelRuntime']
  projectRoot: string
  userHome: string
  home: string
  need: (api: { name: string }) => unknown
  want: (api: { name: string }) => unknown
  implement: (api: { name: string }, value: unknown) => void
}
export type Hosted = {
  harness: OpenHost['harness']
  host: { registry: PreparedHost['registry'] }
}
export type Server = {
  harness: OpenHost['harness']
  root: OpenHost['root']
  host: FixtureHost
  /** One installed extension's action, as the browser route calls it: `{ result }`, or the action's error message. */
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
  /** Installed by hand; the default set is `defaultExtensions`. */
  extensions?: readonly string[]
  /** The model answers, set before the harness opens so a resumed task finds them. */
  route?: (faux: FauxProviderHandle) => FauxResponseFactory
}

/** An extension's server facet as the extension manager reads it: its factory and its module's actions. */
type Module = {
  default: (host: ExtensionHost) => Extension
  actions?: Record<string, (args: JsonValue, ctx: ActionContext) => unknown>
}
const modules: Record<string, Module> = {
  conversations: conversationsModule,
  lineage: lineageModule,
  messages: messagesModule,
  plan: planModule,
  subagents: subagentsModule,
  supercoordinator: supercoordinatorModule,
}
/** The extensions these files assert; supercoordinator comes before the subagents that need its workflow. */
const defaultExtensions = ['conversations', 'lineage', 'plan', 'supercoordinator', 'subagents']
export const servers: Server[] = []
afterAll(async () => {
  for (const server of servers.splice(0)) await server.close()
})

/** Open the extensions over one durable home the way the extension manager does, without the server around them. */
export async function fixture(options: FixtureOptions = {}) {
  const home = options.home ?? (await temp('ultimate-lineage-'))
  // A project of its own, so a test's project settings read as the server reads them, apart from the user's.
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  const settingsFile = join(projectRoot, '.ultimate/settings.json')
  await writeFile(settingsFile, JSON.stringify(options.settings ?? {}))
  if (options.userSettings) {
    await mkdir(join(home, '.ultimate'), { recursive: true })
    await writeFile(join(home, '.ultimate/settings.json'), JSON.stringify(options.userSettings))
  }
  new ProjectTrustStore(join(home, '.ultimate')).set(projectRoot, true)
  const notices: string[] = []
  const projectSettings = async () =>
    JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}')) as Record<string, unknown>
  const ultimateRoot = resolve('.')
  const prepared = await prepareHarness({
    ultimateRoot,
    projectRoot,
    userHome: home,
    home,
    faux: fauxProvider(),
    report: (notice) => notices.push(notice.message),
  })
  // The `agents/` folders of the built-in extensions the project has, as the extension manager gives them.
  const agentFolders = await managerAgentFolders({ ultimateRoot, projectRoot, userHome: home })
  const provided = new Map<string, unknown>()
  const resources = new Map<string, unknown>()
  // The conversation list the core backend keeps for extensions, as `metadata.title ?? inputTitle`.
  const summaries = new Map<number, ConversationSummary>()
  const refreshSummaries = async () => {
    const opening = opened
    if (!opening) return
    const records = await opening.harness.commit(async (tx) => {
      const found = []
      let cursor: Parameters<typeof tx.scanConversations>[2]
      do {
        const page = await tx.scanConversations({}, 256, cursor)
        found.push(...page.items)
        cursor = page.next
      } while (cursor !== undefined)
      return found
    }, context)
    for (const record of records) {
      const metadata = await opening.harness.snapshot(Metadata, record.id, context)
      const title = metadata?.title ?? metadata?.inputTitle
      summaries.set(record.id, {
        id: record.id,
        ...(title ? { title } : {}),
        ...(metadata?.label ? { label: metadata.label } : {}),
        ...(metadata?.inputAt === undefined ? {} : { inputAt: metadata.inputAt }),
        busy: false,
      })
    }
  }
  const facetHosts = new Map<string, ExtensionHost>()
  const starts: (() => Promise<unknown>)[] = []
  const stops: (() => Promise<unknown>)[] = []
  const openers: (() => Promise<void>)[] = []
  const closers: (() => Promise<void>)[] = []
  let opened: OpenHost | undefined
  const harness = () => {
    if (!opened) throw new Error('The fixture is not open')
    return opened.harness
  }
  const handle = (name: string) =>
    new Proxy(
      {},
      {
        get: (_target, key) => {
          const provider = provided.get(name) as Record<string | symbol, unknown> | undefined
          if (!provider) throw new Error(`No provider for ${name}`)
          const value = provider[key]
          return typeof value === 'function' ? value.bind(provider) : value
        },
      },
    ) as never
  const attach = (name: string) => {
    const log = eventHost(harness, name)
    starts.push(log.start)
    stops.push(log.stop)
    const facet = {
      ultimateRoot,
      projectRoot,
      userHome: home,
      home,
      metadata: Metadata,
      modelRuntime: prepared.modelRuntime,
      settings: prepared.settings,
      projectAccess: prepared.projectAccess,
      build: prepared.build,
      chapter: prepared.chapter,
      access: { allow: () => () => {} },
      trace: prepared.callTrace,
      harness,
      emit: log.emit,
      react: log.react,
      eventLog: log.eventLog,
      doc: log.doc,
      implement: (api: { name: string }, value: unknown) => void provided.set(api.name, value),
      need: (api: { name: string }) => handle(api.name),
      want: (api: { name: string }) => (provided.has(api.name) ? handle(api.name) : undefined),
      catalogue: () => ({ apis: [], missing: [], cycles: [] }),
      notice: (message: string) => {
        void harness()
          .commit(
            (tx) => log.emit(tx, NoticeEvent, { extension: name, message, level: 'warning' }),
            context,
          )
          .catch(() => {})
      },
      resource: (key: string, create: () => unknown) => {
        if (!resources.has(key)) resources.set(key, create())
        return resources.get(key)
      },
      onOpen: (callback: () => Promise<void>) => void openers.push(callback),
      onReady: () => {},
      onRelease: () => {},
      onClose: (callback: () => Promise<void>) => void closers.push(callback),
      onLoadError: () => {},
      onBeforeLoad: () => {},
      uiState: (caller: Parameters<PreparedHost['uiState']>[0]) => prepared.uiState(caller),
      scanSubmissions: (...args: Parameters<PreparedHost['scanSubmissions']>) =>
        prepared.scanSubmissions(...args),
      models: (...args: Parameters<PreparedHost['models']>) => prepared.models(...args),
      restart: async () => {
        throw new Error('A fixture restarts nothing')
      },
      system: () => {
        throw new Error('A fixture has no system info')
      },
      conversations: () => [...summaries.values()],
      projects: async () => [],
      extensions: () => [],
      invoke: async () => {
        throw new Error('A fixture invokes no extension')
      },
      skills: () => [],
      projectSettings,
      projectExtensions: async () => [],
      projectSetup: async () => ({ config: false, decision: null }),
      setProjectDecision: async () => {},
      reloadExtensions: async () => {},
      setEnabled: async () => {},
      // The built-in extensions' agent folders, as the extension manager lists them.
      agentFolders: () => agentFolders,
      channelHost: () => {
        throw new Error('A fixture has no channel host')
      },
      webChannel: () => {
        throw new Error('A fixture has no web channel')
      },
      watchWebEndpoint: () => () => {},
    }
    const extension = modules[name].default(facet as unknown as ExtensionHost)
    prepared.registry.install(extension)
    facetHosts.set(extension.name, facet as unknown as ExtensionHost)
    return extension
  }
  for (const name of options.extensions ?? defaultExtensions) attach(name)
  if (options.route) prepared.faux!.setResponses([options.route(prepared.faux!)])
  opened = await prepared.open()
  for (const start of starts) await start()
  for (const opener of openers) await opener()
  const stopSummaries = onCommit(harness(), () => void refreshSummaries())
  await refreshSummaries()
  const close = async () => {
    stopSummaries()
    for (const closer of closers.splice(0)) await closer()
    for (const stop of stops.splice(0)) await stop()
    await opened?.close()
    opened = undefined
  }
  const server: Server = {
    get harness() {
      return harness()
    },
    get root() {
      if (!opened) throw new Error('The fixture is closed')
      return opened.root
    },
    host: {
      faux: prepared.faux,
      registry: prepared.registry,
      modelRuntime: prepared.modelRuntime,
      projectRoot,
      userHome: home,
      home,
      need: (api: { name: string }) => handle(api.name),
      want: (api: { name: string }) => (provided.has(api.name) ? handle(api.name) : undefined),
      implement: (api, value) => void provided.set(api.name, value),
    },
    async call(name: string, action: string, args: unknown = {}) {
      const found = modules[name]?.actions
      const fn = found && Object.hasOwn(found, action) ? found[action] : undefined
      if (!fn) throw new Error(`Unknown extension action: ${name}/${action}`)
      // The fixture stands in for the browser: no request, no device, an action that never aborts.
      const ctx = {
        host: facetHosts.get(name)!,
        signal: new AbortController().signal,
        exec: async () => ({ stdout: '', stderr: '' }),
      } as ActionContext
      try {
        return { result: await fn(args as JsonValue, ctx) }
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) }
      }
    },
    close,
  }
  servers.push(server)
  return { server, home, notices }
}

export const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/** The installed `lineage` prompt section as it renders for `id`. */
export function section(server: Server | Hosted, id: ConversationId) {
  const lineage = server.host.registry.snapshot().extension('lineage')!.sections![0]
  return lineage.render({ conversationId: id } as Parameters<typeof lineage.render>[0], context)
}

/** The default settings of these files: summaries are off, so a title comes from what a branch was asked for. */
const defaultSettings = { summaryModel: 'unavailable/test' }

/**
 * A fixture whose provider answers lineage summaries with LINEAGE SUMMARY (or waits on `gate.condense`) and everything
 * else with the last user text echoed; `requests` keeps every conversation request's messages, `condensed` every
 * summary prompt.
 */
export async function echoFixture(options: Omit<FixtureOptions, 'route'> = {}) {
  const state = {
    requests: [] as Message[][],
    condensed: [] as string[],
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
  const { server, home, notices } = await fixture({
    ...options,
    settings: { ...defaultSettings, ...options.settings },
    route,
  })
  return { server, home, notices, ...state }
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
  const { server, home, notices } = await fixture({
    ...options,
    // The notify flow wakes a conversation with `agent_message`, so the messages extension answers it.
    extensions: options.extensions ?? [...defaultExtensions, 'messages'],
    settings: { ...defaultSettings, ...options.settings },
    route,
  })
  return { server, home, notices, release: () => hold.resolve() }
}

/** Start a branch from `args.from`, as the `branch` tool does. */
export async function branchFrom(server: Server, args: Record<string, unknown>) {
  // An empty first conversation is a root that read nothing yet; one with history stays an ordinary root.
  if (args.from === 1) await seedTally(server.harness)
  const lineage = server.host.need(LineageApi) as LineageService
  const branch = await lineage.branch(args as never, context)
  return branch.id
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
