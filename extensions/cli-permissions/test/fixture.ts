import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ConversationId, JsonObject } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, temp } from '@ultimate/test/helpers.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import type { GuardsService } from '@ultimate/ext/coding-tools/api.ts'
import { guardService } from '@ultimate/ext/coding-tools/guards.ts'
import { CliPermissionRules } from '../api.ts'
import type { CliPermissionRulesService } from '../api.ts'
import cliPermissions from '../server.ts'

/** Default ids of the calls the fixture makes. */
export const ids = { conversationId: 42 as ConversationId, callId: 'call-42' }

/** A host of its own with two temporary settings files and the real guard registry. */
export async function fixture(options: { user?: JsonObject; project?: JsonObject } = {}) {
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
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    ...apis(provided),
    onOpen: (callback: () => Promise<void>) => void opens.push(callback),
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
    onRelease: (callback: () => Promise<void>) => void releases.push(callback),
  } as unknown as ExtensionHost
  const guards: GuardsService = guardService(host)
  provided.set(ToolGuards.name, guards)
  const extension = cliPermissions(host)
  return {
    extension,
    userHome,
    projectRoot,
    userFile,
    projectFile,
    notices,
    guards,
    rules: provided.get(CliPermissionRules.name) as CliPermissionRulesService,
    writeUser: (value: JsonObject | undefined) => write(userFile, value),
    writeProject: (value: JsonObject | undefined) => write(projectFile, value),
    open: async () => {
      for (const callback of opens) await callback()
    },
    close: async () => {
      for (const callback of closes) await callback()
    },
    release: async () => {
      for (const callback of releases) await callback()
    },
    refuse: (command: string, callIds = ids) => guards.refuseBash(command, callIds),
  }
}
