import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ConversationId, JsonObject } from '@earendil-works/pi-durable'
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, temp } from '@ultimate/test/helpers.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import type { GuardsService } from '@ultimate/ext/coding-tools/api.ts'
import { guardService } from '@ultimate/ext/coding-tools/guards.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import type { MessagesService, ParkOutcome } from '@ultimate/ext/messages/api.ts'
import { CliPermissionRules } from '../api.ts'
import type { CliPermissionRulesService } from '../api.ts'
import cliPermissions from '../server.ts'

/** Default ids of the calls the fixture makes. */
export const ids = { conversationId: 42 as ConversationId, callId: 'call-42' }

/** A host of its own with two temporary settings files and the real guard registry. */
export async function fixture(
  options: {
    user?: JsonObject
    project?: JsonObject
    trusted?: boolean
    now?: () => number
    messages?: Partial<MessagesService>
    docs?: Map<string, unknown>
  } = {},
) {
  const root = await temp('ultimate-cli-permissions-')
  const userHome = join(root, 'home')
  const projectRoot = join(root, 'project')
  const userFile = join(userHome, '.ultimate/settings.json')
  const projectFile = join(projectRoot, '.ultimate/settings.json')
  const write = async (path: string, value: JsonObject | undefined) => {
    if (value === undefined) {
      await rm(path, { force: true })
      return
    }
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, JSON.stringify(value))
  }
  await write(userFile, options.user)
  await write(projectFile, options.project)
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const provided = new Map<string, unknown>()
  const opens: (() => Promise<void>)[] = []
  const closes: (() => Promise<void>)[] = []
  const releases: (() => Promise<void>)[] = []
  const docStore = options.docs ?? new Map<string, unknown>()
  const observers = new Set<{
    advance: (publication: unknown, ctx: unknown) => void
    end: (end: unknown) => void
  }>()
  let seq = 0
  const docKey = (token: { definition: { kind: string } }, id: unknown) =>
    `${token.definition.kind}:${String(id)}`
  const publish = (changes: unknown[]) => {
    for (const observer of observers) observer.advance({ seq: seq++, changes }, BACKGROUND_CONTEXT)
  }
  const harness = {
    snapshot: async (token: { definition: { kind: string } }, id: unknown) => {
      const stored = docStore.get(docKey(token, id))
      return stored === undefined ? undefined : structuredClone(stored)
    },
    commit: async (fn: (tx: unknown) => Promise<unknown>) => {
      const touched = new Map<string, { token: { definition: { kind: string } }; id: unknown }>()
      const tx = {
        doc: async (
          token: { definition: { kind: string; initial: () => unknown } },
          id: unknown,
        ) => {
          const key = docKey(token, id)
          if (!docStore.has(key)) docStore.set(key, token.definition.initial())
          touched.set(key, { token, id })
          return docStore.get(key)
        },
      }
      const result = await fn(tx)
      if (touched.size) {
        const changes = [...touched].map(([key, { token, id }]) => ({
          type: 'document',
          kind: 'change',
          record: { kind: token.definition.kind },
          conversationId: id,
          version: 1,
          value: structuredClone(docStore.get(key)),
          ops: [],
        }))
        publish(changes)
      }
      return result
    },
    observeCommits: (observer: {
      advance: (publication: unknown, ctx: unknown) => void
      end: (end: unknown) => void
    }) => {
      observers.add(observer)
      return { detach: () => observers.delete(observer) }
    },
  }
  const now = options.now ?? (() => Date.now())
  let trusted = options.trusted === true
  const messages: Partial<MessagesService> = options.messages ?? {
    park: async (): Promise<ParkOutcome> => ({
      status: 'waiting',
      park: {
        kind: 'sleep',
        signals: [],
        until: 0,
        checkpoint: {},
      },
    }),
    dismiss: async (messageId: number) => messageId,
  }
  provided.set(MessagesApi.name, messages)
  const host = {
    userHome,
    projectRoot,
    projectSettings: async (): Promise<JsonObject> => {
      const text = await readFile(projectFile, 'utf8').catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return '{}'
        throw error
      })
      return JSON.parse(text) as JsonObject
    },
    projectSetup: async () => ({
      config: true,
      decision: trusted,
    }),
    projectAccess: {
      trusted: () => trusted,
    },
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    harness: () => harness,
    ...apis(provided),
    onOpen: (callback: () => Promise<void>) => void opens.push(callback),
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
    onRelease: (callback: () => Promise<void>) => void releases.push(callback),
  } as unknown as ExtensionHost
  const guards: GuardsService = guardService(host)
  provided.set(ToolGuards.name, guards)
  const extension = cliPermissions(host, now)
  return {
    extension,
    userHome,
    projectRoot,
    userFile,
    projectFile,
    host,
    notices,
    guards,
    messages: messages as MessagesService,
    rules: provided.get(CliPermissionRules.name) as CliPermissionRulesService,
    tool: extension.tools?.find((entry) => entry.name === 'request_permission'),
    docStore,
    publish,
    allowanceList: () =>
      (resources.get('cli-permissions.allowances') as { allowances?: unknown[] } | undefined)
        ?.allowances,
    writeUser: (value: JsonObject | undefined) => write(userFile, value),
    writeProject: (value: JsonObject | undefined) => write(projectFile, value),
    readUser: async () => JSON.parse(await readFile(userFile, 'utf8')) as JsonObject,
    readProject: async () => JSON.parse(await readFile(projectFile, 'utf8')) as JsonObject,
    open: async () => {
      for (const callback of opens) await callback()
    },
    close: async () => {
      for (const callback of closes) await callback()
    },
    release: async () => {
      for (const callback of releases) await callback()
    },
    setTrusted: (value: boolean) => {
      trusted = value
    },
    refuse: (command: string, callIds = ids) => guards.refuseBash(command, callIds),
  }
}
