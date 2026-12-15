/**
 * The memory tests run on the shared extension harness: the real extension manager loads every built-in extension and
 * the real conversation backend serves their conversation list, so a file starts no full server. A project extension
 * calls the memory service for one landing and calls an action as an agent would, and an optional classify stub
 * answers the recall questions by the message text.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { JsonValue } from '@earendil-works/chord/json'
import type { ConversationDocToken, JsonObject } from '@earendil-works/pi-durable'
import type { Catalogue } from '@ultimate/shared/extension-api.ts'
import { afterAll } from 'vitest'
import type { OpenHost, PreparedHost } from '@ultimate/server/harness.ts'
import type { ExtensionInfo } from '@ultimate/shared/protocol.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp } from '@ultimate/test/helpers.ts'

export type FixtureOptions = {
  /** The durable home to reopen; a new one by default. */
  home?: string
  /** The project settings, over the default of `web` and `update` off. */
  settings?: Record<string, unknown>
  /** The user settings, at the home's `.ultimate/settings.json`. */
  userSettings?: Record<string, unknown>
  /** The model answers, set before the harness opens so a resumed task finds them. */
  route?: (faux: FauxProviderHandle) => FauxResponseFactory
  /** More project extensions, written into `.ultimate/extensions/<name>/server.ts`. */
  probes?: Record<string, string>
  /** Per message substring, the choice probabilities a classify stub answers; adds the `classify-fake` probe. */
  classify?: Record<string, Record<string, number>>
}

export type Server = {
  harness: OpenHost['harness']
  root: OpenHost['root']
  host: {
    faux: FauxProviderHandle | undefined
    registry: PreparedHost['registry']
    projectRoot: string
    home: string
    doc: (kind: string) => ConversationDocToken<JsonObject> | undefined
  }
  /** The discovered extension list, as the server's System snapshot gives it. */
  info(): ExtensionInfo[]
  /** The provider catalogue: each API's provider, needs and wants, and the missing providers. */
  catalogue(): Catalogue
  /** The system diagnostics of this start. */
  diagnostics(): string[]
  /** One loaded extension's action, as the browser route calls it: `{ result }`, or the action's error message. */
  call(name: string, action: string, args?: unknown): Promise<{ result?: unknown; error?: string }>
  close(): Promise<void>
}

export const servers: Server[] = []
afterAll(async () => {
  for (const server of servers.splice(0)) await server.close()
})

/** Calls the memory service for one landing and calls an action as an agent would, from a project extension. */
const probe = `import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { MemoryApi } from ${JSON.stringify(resolve('extensions/memory/api.ts'))}

export const actions = {
  landingMemory: (input, { host }) =>
    host.harness().commit((tx) => host.want(MemoryApi).landingMemory(input, tx), BACKGROUND_CONTEXT),
  remember: (input, { host }) =>
    host.want(MemoryApi).remember(input.ops, BACKGROUND_CONTEXT, input.now),
  memoriesOf: (_input, { host }) => host.want(MemoryApi).memoriesOf(BACKGROUND_CONTEXT),
  askAsAgent: (input, { host }) =>
    host.invoke(input.extension, input.action, input.args, new AbortController().signal),
}

export default { name: 'memory-probe' }
`

/** A classify stub that answers a choice by the first substring of the message that matches its table. */
function classifier(table: Record<string, Record<string, number>>) {
  return `import { defineExtension } from '@earendil-works/pi-durable'
import { ClassifyApi } from ${JSON.stringify(resolve('extensions/classify/api.ts'))}
const table = ${JSON.stringify(table)}
const asked = []

export const actions = { asked: () => asked }

export default (host) => {
  host.implement(ClassifyApi, {
    ask: async (request) => {
      asked.push(request)
      const message = String((request.state ?? {}).message ?? '')
      const hit = Object.keys(table).find((needle) => message.includes(needle))
      const probabilities = hit ? table[hit] : {}
      const entry = Object.entries(probabilities).sort((a, b) => b[1] - a[1])[0]
      const choice = entry ? entry[0] : 'none'
      const confidence = entry ? entry[1] : 0
      return {
        model: 'fake',
        answers: { memory: { type: 'choice', choice, confidence, probabilities } },
        usage: { inputTokens: 0 },
      }
    },
  })
  return defineExtension({ name: 'classify-fake' })
}
`
}

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/** Answers echo, a memory distillation writes nothing, and summaries return empty fields. */
function echoRoute(): (faux: FauxProviderHandle) => FauxResponseFactory {
  return (faux) => {
    const respond: FauxResponseFactory = async (transcript) => {
      faux.appendResponses([respond])
      const [system] = transcript.messages
      if (textOf(system?.content).startsWith('You keep a software project'))
        return fauxAssistantMessage('{"ops":[]}')
      if (textOf(system?.content).startsWith('You condense')) return fauxAssistantMessage('{}')
      if (/"(activity|title|summary)"/.test(textOf(system?.content)))
        return fauxAssistantMessage(
          JSON.stringify({ activity: '', title: '', summary: '', feature: '' }),
        )
      const last = transcript.messages.findLast((message) => message.role === 'user')
      return fauxAssistantMessage(`echo ${textOf(last?.content)}`)
    }
    return respond
  }
}

/** Open the extensions and the conversation backend over one durable home, as the server does, without the server. */
export async function fixture(options: FixtureOptions = {}) {
  const home = options.home ?? (await temp('ultimate-memory-'))
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate/extensions/memory-probe'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/extensions/memory-probe/server.ts'),
    probe,
  )
  if (options.classify) {
    await mkdir(join(projectRoot, '.ultimate/extensions/classify-fake'), { recursive: true })
    await writeFile(
      join(projectRoot, '.ultimate/extensions/classify-fake/server.ts'),
      classifier(options.classify),
    )
  }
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
    },
    (prepared) => {
      const route = options.route ?? echoRoute()
      prepared.faux!.setResponses([route(prepared.faux!)])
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
      projectRoot,
      home,
      doc: opened.extensions.doc,
    },
    info: () => opened.extensions.info(),
    catalogue: () => opened.extensions.catalogue(),
    diagnostics: () => opened.system().extensionDiagnostics,
    async call(name: string, action: string, args: unknown = {}) {
      try {
        return {
          result: await opened.extensions.invoke(
            name,
            action,
            args as JsonValue,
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
