import { existsSync } from 'node:fs'
import { lstat, mkdir, realpath } from 'node:fs/promises'
import { runtimePaths } from './project.ts'
import type { Source } from './project.ts'
import { compareExtensions } from './discovery.ts'
import { acquireLock } from './lock.ts'
import { identify } from '../lib/process-group.ts'
import { join } from 'node:path'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { FauxProviderHandle } from '@earendil-works/pi-ai/providers/faux'
import { ModelRuntime, SettingsManager } from '@earendil-works/pi-coding-agent'
import { AgentDoc, createRegistry, Harness } from '@earendil-works/pi-durable'
import type { Context } from '@earendil-works/chord/context'
import { UiState } from './ui-state.ts'
import { listModels } from './models.ts'
import { guardToolArguments, modelTrace } from './tool-arguments.ts'
import { imageBudget } from './image-budget.ts'
import { readFamilies } from '../lib/families-settings.ts'
import { createProjectAccess, loadProjectIdentity, projectSettings } from './project-setup.ts'
import { createEnvController } from '../lib/env.ts'
import type { EnvWatch } from '../lib/env.ts'
import { watchRoots } from './watch-roots.ts'
import { callTrace, readTraceRetention } from './trace.ts'
import { writeProject } from './project.ts'
import { requestSwap } from './supervisor-protocol.ts'
import { defaultAgent } from '../lib/agents.ts'
import type {
  ConversationId,
  Cursor,
  EnvTarget,
  Extension,
  HarnessSettings,
  ModelRef,
  Report,
  CompactionPolicy,
  Page,
  SubmissionQuery,
  SubmissionRecord,
} from '@earendil-works/pi-durable'
import { NodeExecutionEnv } from '@earendil-works/pi-durable/env/node'
import { openNodeSqliteStorage } from '@earendil-works/pi-durable/storage/sqlite/node'
import { createBuild } from './build.ts'
import { spawn } from '../lib/spawn.ts'
import { applyHttpProxySettings, configureHttpDispatcher } from './http.ts'
import type { Notice } from '../shared/protocol.ts'

export { context }

/** A notice of a Pi Durable report, led by what failed: the task and conversation, extension or host callback. */
export function reportMessage({ error, ...info }: Report): string {
  const parts: string[] = []
  if ('task' in info && info.task)
    parts.push(`task #${info.task.id} (${info.task.kind}) in #${info.task.conversationId}`)
  else if ('conversationId' in info && info.conversationId !== undefined)
    parts.push(`#${info.conversationId}`)
  if ('extension' in info && info.extension) parts.push(`extension ${info.extension}`)
  if (info.kind === 'host_error') parts.push(`host callback ${info.callback}`)
  const reason = 'reason' in info ? ` (${info.reason.replaceAll('_', ' ')})` : ''
  const about = parts.length > 0 ? `: ${parts.join(', ')}` : ''
  return `${info.kind.replaceAll('_', ' ')}${reason}${about}. ${String(error)}`
}

/**
 * Compaction for a model's context window, over Pi's defaults (reserve 16k, keep 20k, background 32k), which suit a
 * ~200k window. Larger windows keep more room for the answer, more recent context verbatim, and start the background
 * compaction earlier, so a long turn rarely waits on a blocking one. A `compaction.modelOverrides` entry in Pi's
 * settings files replaces these field by field.
 */
function compactionProfile(contextWindow: number): Partial<CompactionPolicy> {
  // 1M windows: blocking at ~967k, background from ~836k.
  if (contextWindow >= 1_000_000)
    return { reserveTokens: 32768, keepRecentTokens: 60000, backgroundTokens: 131072 }
  // 500k windows: blocking at ~467k, background from ~400k.
  if (contextWindow >= 500_000)
    return { reserveTokens: 32768, keepRecentTokens: 40000, backgroundTokens: 65536 }
  return {}
}

export function createHarnessSettings(
  settings: SettingsManager,
  contextWindow: (provider: string, modelId: string) => number | undefined,
  extensions: () => Extension[],
): HarnessSettings {
  return {
    get extensions() {
      return extensions()
    },
    get stream() {
      const provider = settings.getProviderRetrySettings()
      const idle = settings.getHttpIdleTimeoutMs()
      return {
        timeoutMs: provider.timeoutMs ?? (idle === 0 ? 2147483647 : idle),
        maxRetryDelayMs: provider.maxRetryDelayMs,
        ...(provider.maxRetries === undefined ? {} : { maxRetries: provider.maxRetries }),
      }
    },
    get compaction() {
      const configured = settings.getSettings().compaction?.modelOverrides ?? {}
      // Pi Durable reads settings many times a turn and looks up one "provider/modelId" at a time: resolve that model
      // instead of listing every registered one.
      const modelOverrides = new Proxy(configured, {
        get(entries, key) {
          if (typeof key !== 'string' || !key.includes('/')) return Reflect.get(entries, key)
          const slash = key.indexOf('/')
          const window = contextWindow(key.slice(0, slash), key.slice(slash + 1)) ?? 0
          return { ...compactionProfile(window), ...entries[key] }
        },
      })
      return { ...settings.getCompactionSettings(), modelOverrides }
    },
    get retry() {
      return settings.getRetrySettings()
    },
    get steeringMode() {
      return settings.getSteeringMode()
    },
    // Every follow-up queued while a run works starts the next run together, whatever Pi's one-at-a-time default.
    followUpMode: 'all',
  }
}
export interface HostOptions {
  ultimateRoot: string
  projectRoot?: string
  userHome?: string
  home?: string
  /** Tests only: a faux provider, registered with the configured ones; new conversations default to its model. */
  faux?: FauxProviderHandle
  report?: (notice: Notice) => void
}
export async function prepareHarness(options: HostOptions) {
  const { ultimateRoot } = options
  const projectRoot = await realpath(options.projectRoot ?? ultimateRoot)
  // ULTIMATE_USER_HOME: where `.ultimate/` user config lives when it is not HOME's (a preview's private copy).
  const { userHome, home } = runtimePaths(projectRoot, options)
  const projectAccess = createProjectAccess(
    projectRoot,
    userHome,
    await loadProjectIdentity(ultimateRoot),
  )
  const projectEnv = join(projectRoot, '.ultimate/env')
  const envFiles = await createEnvController({
    userHome,
    projectRoot,
    // Skip the trust read when the project has no env file: the trust store creates `~/.ultimate` for its lock.
    trusted: async () => {
      const present = await lstat(projectEnv).then(
        () => true,
        (error: NodeJS.ErrnoException) => error.code !== 'ENOENT',
      )
      return present && projectAccess.trusted()
    },
    report: options.report,
  })
  const builds = createBuild(ultimateRoot)
  await mkdir(home, { recursive: true })
  const database = join(home, 'state.sqlite')
  const runtime = await ModelRuntime.create()
  const settings = SettingsManager.create(projectRoot)
  applyHttpProxySettings(settings.getGlobalSettings().httpProxy)
  configureHttpDispatcher(settings.getHttpIdleTimeoutMs())
  const registry = createRegistry()
  const extensionOrders = new Map<string, number>()
  const extensionSources = new Map<string, Source>()
  const envs = new Map<string, NodeExecutionEnv>()
  const env = ({ cwd = projectRoot }: EnvTarget) => {
    let found = envs.get(cwd)
    if (!found) {
      // Agents' commands start from the process helper (the patched spawn option), never by forking this process.
      found = new NodeExecutionEnv({ cwd, spawn })
      envs.set(cwd, found)
    }
    return found
  }
  // Read once here, as the harness prepares: `traceRetention` changes and a newly trusted project apply at the next
  // start. The resource map holds the settings notices and the trace's secret matcher cache and notices while this
  // harness runs.
  const settingsResources = new Map<string, unknown>()
  const resource = <T>(key: string, create: () => T): T => {
    if (!settingsResources.has(key)) settingsResources.set(key, create())
    return settingsResources.get(key) as T
  }
  const reportSettings = (message: string) => options.report?.({ level: 'warning', message })
  const retention = await readTraceRetention({
    userHome,
    // Extension discovery reports a malformed project settings file; reporting it again here would duplicate it.
    // Skip the gated read when the project sets no settings file: the trust check creates `~/.ultimate` for its lock.
    projectSettings: async () => {
      if (!existsSync(join(projectRoot, '.ultimate/settings.json'))) return {}
      return projectSettings(projectRoot, userHome, undefined, projectAccess)
    },
    notice: reportSettings,
    resource,
  })
  // Here, not with the extensions: model calls are traced through the models the harness opens with, and through the
  // runtime extensions call directly (health's pings), so `modelRuntime` below is the guarded one too.
  const trace = callTrace(join(home, 'trace.sqlite'), retention, {
    userHome,
    resource,
    notice: reportSettings,
  })
  const modelCalls = modelTrace(trace)
  registry.install(modelCalls.extension)
  registry.install(imageBudget())
  const modelRuntime = guardToolArguments(runtime, modelCalls)
  const contextWindow = (provider: string, modelId: string) =>
    modelRuntime.getModel(provider, modelId)?.contextWindow
  const { faux } = options
  if (faux) {
    runtime.registerNativeProvider(faux.provider)
    await runtime.refresh({ allowNetwork: false })
  }
  /** The default model and thinking level, read when the harness opens, after extensions registered theirs. */
  const preferred = async () => {
    const family = (await readFamilies(userHome, projectRoot, undefined, projectAccess)).families
      .default
    const agent = defaultAgent(await modelRuntime.getAvailable(), settings, family)
    return faux
      ? { ...agent, model: { provider: faux.getModel().provider, modelId: faux.getModel().id } }
      : agent
  }
  let active:
    | {
        harness: Harness
        root: { id: ConversationId }
        storage: Awaited<ReturnType<typeof openNodeSqliteStorage>>
      }
    | undefined
  return {
    async uiState(caller: Context) {
      if (!active) throw new Error('Harness is not open')
      return (await active.harness.snapshot(UiState, active.root.id, caller)) ?? {}
    },
    /** Committed submission records; exists until Pi Durable exposes submission scans publicly. */
    scanSubmissions(
      query: SubmissionQuery,
      limit: number,
      cursor: Cursor | undefined,
      caller: Context,
    ): Promise<Page<SubmissionRecord, Cursor>> {
      if (!active) throw new Error('Harness is not open')
      return active.storage.scanSubmissions(query, limit, cursor, caller)
    },
    models: async () => (await listModels(modelRuntime)).models,
    model: (ref: ModelRef) => modelRuntime.getModel(ref.provider, ref.modelId),
    restart: (approved: (generation: number) => Promise<void>) =>
      requestSwap(approved, builds.current()),
    ultimateRoot,
    projectRoot,
    userHome,
    envFiles,
    projectAccess,
    builds,
    build: builds.current,
    home,
    /** This home's `state.sqlite`. */
    database,
    /** The call trace of this home, which extensions read as `host.trace`; open while the harness is. */
    callTrace: trace,
    modelRuntime,
    settings,
    registry,
    extensionOrders,
    extensionSources,
    faux,
    async open(resume = true) {
      // The supervisor checks this start identity before it signals a stale owner (retireStorageOwner).
      const coreStart = identify(process.pid)
      if (!coreStart) throw new Error(`Cannot identify Ultimate core pid ${process.pid}`)
      const owner = await acquireLock(
        join(home, 'storage.lock'),
        { pid: process.pid, coreStart },
        process.env.ULTIMATE_SUPERVISED === '1' ? 10000 : 0,
      )
      let harness: Harness | undefined
      let storage: Awaited<ReturnType<typeof openNodeSqliteStorage>> | undefined
      try {
        // An interrupted `pnpm reset` or `pnpm restore` left the home half moved: no path opens it until it finishes.
        if (existsSync(join(home, 'reset.json')))
          throw new Error(
            `A reset or restore of ${home} was interrupted; rerun pnpm reset or pnpm restore`,
          )
        await writeProject(home, projectRoot)
        storage = await openNodeSqliteStorage(database)
        harness = await Harness.open(
          storage,
          {
            models: modelRuntime,
            registry,
            settings: createHarnessSettings(settings, contextWindow, () =>
              registry
                .snapshot()
                .installed()
                .toSorted((a, b) =>
                  compareExtensions(
                    {
                      name: a.name,
                      source: extensionSources.get(a.name) ?? 'builtin',
                      order: extensionOrders.get(a.name),
                    },
                    {
                      name: b.name,
                      source: extensionSources.get(b.name) ?? 'builtin',
                      order: extensionOrders.get(b.name),
                    },
                  ),
                ),
            ),
            env,
            onReport: (report) =>
              options.report?.({ level: 'error', message: reportMessage(report) }),
          },
          context,
        )
        const preferredAgent = await preferred()
        const root = await harness.root(context, { agent: { cwd: projectRoot } })
        await root.commit(async (tx) => {
          await tx.doc(UiState, root.id)
          // The root runs no turns, but what reads its agent (tally compaction, inheriting callers) gets a model with a
          // login and its thinking level: both follow the default each time it opens, not what it stored when created.
          Object.assign(await tx.doc(AgentDoc, root.id), preferredAgent)
        }, context)
        active = { harness, root, storage }
        const openedHarness = harness
        if (resume) openedHarness.resume()
        return {
          harness: openedHarness,
          root,
          async close() {
            active = undefined
            await openedHarness.close(context)
            for (const execution of envs.values()) await execution.cleanup(context)
            envs.clear()
            await owner.close()
          },
        }
      } catch (error) {
        active = undefined
        if (harness) await harness.close(context)
        else await storage?.close(context)
        await owner.close()
        throw error
      }
    },
  }
}
export type PreparedHost = Awaited<ReturnType<typeof prepareHarness>>
export type OpenHost = Awaited<ReturnType<PreparedHost['open']>>

/**
 * Attach the env controller to the server watch seam, including the project `.ultimate` folder when it appears.
 * `roots` defaults to the real root watcher; tests can pass a fake one.
 */
export async function watchEnvFiles(
  host: PreparedHost,
  watch: EnvWatch,
  roots: typeof watchRoots = watchRoots,
): Promise<void> {
  const projectDir = join(host.projectRoot, '.ultimate')
  host.envFiles.watch((attach) =>
    watch((watcher) => {
      const stopWatcher = attach(watcher)
      const stopRoots = roots([projectDir], async (root) => {
        watcher.add([root])
        await host.envFiles.reload()
      })
      return () => {
        stopRoots()
        stopWatcher()
      }
    }),
  )
}
