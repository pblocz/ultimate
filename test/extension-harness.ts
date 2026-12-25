import { EventEmitter } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { createServer as createViteServer } from 'vite-plus'
import type { ViteDevServer } from 'vite-plus'
import { createRoutes } from '../extensions/web/routes.ts'
import { createConversationHost } from '../server/conversation-host.ts'
import type { ConversationBackend } from '../server/conversation-host.ts'
import { emit, recordNotice } from '../server/events.ts'
import { loadExtensions } from '../server/extensions.ts'
import type { ExtensionHost, ExtensionList, Watch } from '../server/extensions.ts'
import { context, prepareHarness } from '../server/harness.ts'
import type { HostOptions, OpenHost, PreparedHost } from '../server/harness.ts'
import { createAccess } from '../server/request-security.ts'
import { createSystem } from '../server/system.ts'
import { extensionModules } from '../server/vite-extensions.ts'
import { Events } from '../server/web-channel.ts'
import type { WebChannelRuntime } from '../server/web-channel.ts'
import type { Notice } from '../shared/protocol.ts'
import { StartedEvent } from '../shared/events.ts'

/**
 * Open the real durable runtime, extension services and system info without a Vite server or a web bundle. `system()`
 * is the server's own `createSystem` over this project and home, so its project setup, extension diagnostics and access
 * origins match a real server for the same files. `watchSources: true` adds Vite and its watcher, for the
 * files whose subject is a source reload.
 */
export async function extensionHarness(
  options: HostOptions & {
    projectRoot: string
    userHome: string
    watchSources?: boolean
    /** Trust the project, as a user who chose it has. `false` leaves it undecided, as a fresh project is. */
    localSetup?: boolean
  },
  beforeOpen?: (host: PreparedHost, harness: () => OpenHost['harness']) => void,
) {
  if (options.localSetup !== false)
    new ProjectTrustStore(resolve(options.userHome, '.ultimate')).set(options.projectRoot, true)
  const host = await prepareHarness({ ...options, faux: options.faux ?? fauxProvider() })
  const events = new Events()
  // Mirrors the server: a notice raised before storage opens waits for it, and every one becomes an event.
  let opened: OpenHost | undefined
  const held: { extension: string; entry: Notice }[] = []
  const notice = (entry: Notice, noticeOptions?: { extension?: string; record?: boolean }) => {
    events.emit('notice', entry)
    if (noticeOptions?.record === false) return
    const extension = noticeOptions?.extension ?? 'core'
    if (opened) recordNotice(() => opened!.harness, extension, entry.message, entry.level)
    else held.push({ extension, entry })
  }
  let backend: ConversationBackend | undefined
  const harness = () => {
    if (!opened) throw new Error('The harness is not open')
    return opened.harness
  }
  const services = () => {
    if (!backend) throw new Error('The conversation backend is not open')
    return backend
  }
  let systemInfo: Awaited<ReturnType<typeof createSystem>> | undefined
  let endpoint: string | undefined
  const access = createAccess(() => void systemInfo?.changed().catch(() => {}))
  const system = () => {
    if (!systemInfo) throw new Error('System is not ready')
    return systemInfo.current()
  }
  // Without `watchSources`, Vite loads no module and watches nothing: `add` records nothing, and `facetAdded` emits
  // the add event a test supplies.
  const watcher = Object.assign(new EventEmitter(), { add: () => {} })
  const watch: Watch = (attach) =>
    attach(vite?.watcher ?? (watcher as unknown as ViteDevServer['watcher']))
  let extensionList: ExtensionList | undefined
  const vite = options.watchSources
    ? await createViteServer({
        configFile: false,
        root: host.ultimateRoot,
        cacheDir: resolve(host.home, 'vite'),
        appType: 'custom',
        server: { middlewareMode: true, hmr: false, ws: false },
        optimizeDeps: { noDiscovery: true, include: [] },
        plugins: [extensionModules(host.ultimateRoot, () => extensionList?.list() ?? [])],
      })
    : undefined
  const loader = {
    ssrLoadModule: (file: string) => import(file),
    environments: {},
  } as ViteDevServer
  const extensions = await loadExtensions(
    vite ?? loader,
    host,
    () => void systemInfo?.changed().catch(() => {}),
    {
      access,
      harness,
      system,
      conversations: () => backend?.conversations() ?? [],
      channelHost: () => services().channelHost,
      webChannel: () => {
        throw new Error('Disable the web extension in this fixture')
      },
      watchWebEndpoint: () => () => {},
    },
    watch,
    (message, noticeOptions) => notice({ level: 'warning', message }, noticeOptions),
    undefined,
    (list) => (extensionList = list),
  )
  systemInfo = await createSystem(
    host,
    watch,
    () => endpoint,
    extensions.info,
    (info) => events.emit('system', info),
    (message) => notice({ level: 'error', message }),
    {},
    access.origins,
    undefined,
    extensions.sourceStatusProvider,
  )
  let closeWeb: (() => Promise<void>) | undefined
  let closing: Promise<void> | undefined
  const resources = new Map<string, unknown>()
  /** Use the real JSON routes only for tests that check the web API. */
  const web = async (routeOptions: { now?: () => number } = {}) => {
    const http = createServer((request, response) => {
      void routes.handle(request, response).then(
        (handled) => {
          if (!handled) response.writeHead(404).end()
        },
        (error: Error) => response.destroy(error),
      )
    })
    await new Promise<void>((ready, reject) => {
      http.once('error', reject)
      http.listen(0, '127.0.0.1', ready)
    })
    const { port } = http.address() as AddressInfo
    const routes = createRoutes(
      {
        harness,
        system,
        home: host.home,
        resource: <T>(key: string, create: () => T) => {
          if (!resources.has(key)) resources.set(key, create())
          return resources.get(key) as T
        },
      } as ExtensionHost,
      { access, events, backend: services, extensions: () => extensions } as WebChannelRuntime,
      String(port),
      { files: { open: async () => undefined }, ...routeOptions },
    )
    const stop = async () => {
      const closed = new Promise<void>((done) => http.close(() => done()))
      http.closeAllConnections()
      await routes.close()
      await closed
    }
    return { url: `http://127.0.0.1:${port}`, stop }
  }
  try {
    beforeOpen?.(host, harness)
    opened = await host.open(false)
    await opened.harness.commit(
      (tx) => emit(tx, StartedEvent, { generation: 1, build: host.build().id }),
      context,
    )
    backend = await createConversationHost(host, opened, {
      configurationServices: extensions.configurationServices,
      agentFolders: extensions.agentFolders,
      extensions: extensions.info,
      onConversations: (value) => events.emit('conversations', value),
      onTasks: (value) => events.emit('tasks', value),
    })
    await extensions.opened()
    // The notices raised while storage was closed go into the log now, once each: after the start event and the
    // reactors that read this run's events from it.
    for (const { extension, entry } of held.splice(0))
      recordNotice(() => opened!.harness, extension, entry.message, entry.level)
    opened.harness.resume()
    backend.openAdmission()
    await extensions.ready()
    return {
      ...opened,
      host,
      extensions,
      system,
      channel: services().channelHost,
      conversations: () => services().conversations(),
      facetAdded: (file: string) => watcher.emit('add', file),
      /** Listen for the manager's changes, such as structure events, until the returned stop runs. */
      watchExtensions: (listener: (change: { file: string; structure: boolean }) => void) =>
        extensionList!.watch(listener),
      vite,
      web: async (webOptions?: { now?: () => number }) => {
        const api = await web(webOptions)
        closeWeb = api.stop
        endpoint = api.url
        await systemInfo.changed()
        return api.url
      },
      close() {
        return (closing ??= (async () => {
          await closeWeb?.()
          backend?.closeAdmission()
          await extensions.released()
          await backend?.close()
          await opened?.close()
          opened = undefined
          await extensions.close()
          await systemInfo?.close()
          await vite?.close()
        })())
      },
    }
  } catch (error) {
    await backend?.close()
    await opened?.close()
    await extensions.close()
    await systemInfo?.close()
    await vite?.close()
    throw error
  }
}
