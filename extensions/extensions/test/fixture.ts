/**
 * Onboarding's own test fixtures. One real server start covers the critical path (`onboarding-flow.test.ts`); every
 * other check runs against a real harness in this process (`prepareHarness`: storage, documents and conversations, no
 * HTTP server, no web build) and a stand-in `ExtensionHost` that wires the settings and trust writes the actions use.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { Harness, JsonObject } from '@earendil-works/pi-durable'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import {
  createProjectAccess,
  projectSettings,
  projectSetup,
} from '@ultimate/server/project-setup.ts'
import type { ProjectIdentity } from '@ultimate/server/project-setup.ts'
import {
  extensionSettingsFiles,
  writeExtensionChoices,
} from '@ultimate/server/extension-settings.ts'
import { prepareHarness } from '@ultimate/server/harness.ts'
import type { Catalogue } from '@ultimate/shared/extension-api.ts'
import type { ExtensionInfo } from '@ultimate/shared/protocol.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'

/** One folder row as the extension manager reports it, for `extensions()` and `projectExtensions()`. */
export const info = (name: string, overrides: Partial<ExtensionInfo> = {}): ExtensionInfo => ({
  name,
  enabled: true,
  source: 'builtin',
  layer: 'default',
  path: join(resolve('extensions'), name),
  actions: [],
  events: [],
  facets: { server: true, web: true },
  ...overrides,
})

/** The project's own `extensions/` folder, as `projectExtensions()` lists it: off until the project is chosen. */
export const projectInfo = (name: string, dir: string, overrides: Partial<ExtensionInfo> = {}) =>
  info(name, {
    source: 'project',
    layer: 'folder',
    enabled: false,
    path: join(dir, name),
    ...overrides,
  })

export type Home = Awaited<ReturnType<typeof onboardingHome>>

/**
 * A temporary home with a project folder, its files and its user settings. The harness opens on demand: a check that
 * reads files, settings or trust only never pays for storage.
 */
export async function onboardingHome(
  options: {
    /** Files under the project folder, by relative path. */
    files?: Record<string, string>
    /** The user's `~/.ultimate/settings.json`, written when given. */
    userSettings?: JsonObject
    /** `~/.ultimate/onboarding.json`: the first run is done when it exists. */
    firstRunDone?: boolean
  } = {},
) {
  const dir = await temp('ultimate-onboarding-')
  const projectRoot = join(dir, 'project')
  const userHome = dir
  await mkdir(projectRoot, { recursive: true })
  for (const [path, content] of Object.entries(options.files ?? {})) {
    await mkdir(dirname(join(projectRoot, path)), { recursive: true })
    await writeFile(join(projectRoot, path), content)
  }
  if (options.userSettings !== undefined) {
    await mkdir(join(userHome, '.ultimate'), { recursive: true })
    await writeFile(
      join(userHome, '.ultimate/settings.json'),
      JSON.stringify(options.userSettings, null, 2),
    )
  }
  if (options.firstRunDone) await markFirstRun(userHome)
  const faux = fauxProvider()
  let opened: Awaited<ReturnType<Awaited<ReturnType<typeof prepareHarness>>['open']>> | undefined
  return {
    dir,
    projectRoot,
    userHome,
    faux,
    /** Open the real harness over this home; repeated calls return the same one. */
    async open() {
      opened ??= await (
        await prepareHarness({
          ultimateRoot: resolve('.'),
          projectRoot,
          userHome,
          home: join(dir, 'state'),
          faux,
        })
      ).open()
      return opened
    },
    harness(): Harness {
      if (!opened) throw new Error('Open the home before using its harness')
      return opened.harness
    },
    async close() {
      await opened?.close()
      await removeTemp(dir)
    },
  }
}

/** Write `~/.ultimate/onboarding.json`, the first run's marker. */
export async function markFirstRun(userHome: string) {
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(join(userHome, '.ultimate/onboarding.json'), '{"firstRunDone":true}\n')
}

/** What the stand-in host recorded, so a check can assert what the action asked of it. */
export type HostCalls = {
  enabled: { changes: Record<string, boolean>; scope: 'user' | 'project' }[]
  decisions: boolean[]
  reloads: number
}

/**
 * The `ExtensionHost` parts onboarding's actions use, over a real home: the project setup and settings readers are the
 * server's own, and enabling or deciding writes the real settings and trust files. Reloading is counted, not run: a
 * reload builds the browser facet, which needs the server the fast suite boots once.
 */
export function fakeHost(
  home: Pick<Home, 'projectRoot' | 'userHome' | 'harness'>,
  options: {
    /** The installed extensions, as `host.extensions()` lists them. */
    extensions?: ExtensionInfo[]
    /** The project's folders, as `projectExtensions()` lists them. */
    project?: ExtensionInfo[]
    /** Who provides and consumes each API, as `host.catalogue()` reports it. */
    catalogue?: Catalogue
    /** The services `host.need(api)` and `host.want(api)` answer, by `api.name`. */
    services?: Record<string, unknown>
    /** The installation's project identity, as the server resolves it, so a worktree decides for its checkout. */
    identity?: ProjectIdentity
  } = {},
) {
  const { projectRoot, userHome } = home
  const access = createProjectAccess(projectRoot, userHome, options.identity)
  const calls: HostCalls = { enabled: [], decisions: [], reloads: 0 }
  const resources = new Map<string, unknown>()
  const host = {
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome,
    home: join(userHome, 'state'),
    harness: () => home.harness(),
    need(api: { name: string }) {
      const service = options.services?.[api.name]
      if (service === undefined) throw new Error(`No enabled extension provides ${api.name}`)
      return service
    },
    want: (api: { name: string }) => options.services?.[api.name],
    projectSetup: () => projectSetup(projectRoot, userHome, access),
    projectSettings: () => projectSettings(projectRoot, userHome, () => {}, access),
    projectExtensions: async () => options.project ?? [],
    extensions: () => options.extensions ?? [],
    catalogue: () => options.catalogue ?? { apis: [], missing: [], cycles: [] },
    async setProjectDecision(local: boolean) {
      calls.decisions.push(local)
      access.setDecision(local)
    },
    async setEnabled(changes: Record<string, boolean>, scope: 'user' | 'project') {
      // As the server's host: a project's list changes only after the project is chosen.
      if (
        scope === 'project' &&
        (await projectSetup(projectRoot, userHome, access)).decision !== true
      )
        throw new Error("Choose this project's local setup before changing project extensions")
      const [user, project] = extensionSettingsFiles(projectRoot, userHome)
      await writeExtensionChoices(scope === 'user' ? user : project, changes)
      calls.enabled.push({ changes, scope })
    },
    async reloadExtensions() {
      calls.reloads++
    },
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
  return { host: host as unknown as ExtensionHost, calls }
}

/** The context the browser's action call gives a handler. */
export function actionContext(host: ExtensionHost, conversationId?: number): ActionContext {
  const controller = new AbortController()
  return {
    host,
    ...(conversationId === undefined ? {} : { conversationId }),
    signal: controller.signal,
    exec: async () => {
      throw new Error('These actions run no command')
    },
  }
}
