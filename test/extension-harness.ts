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
import { emit } from '../server/events.ts'
import { loadExtensions } from '../server/extensions.ts'
import type { ExtensionHost, ExtensionList } from '../server/extensions.ts'
import { context, prepareHarness } from '../server/harness.ts'
import type { HostOptions, OpenHost, PreparedHost } from '../server/harness.ts'
import { createAccess } from '../server/request-security.ts'
import { extensionModules } from '../server/vite-extensions.ts'
import { Events } from '../server/web-channel.ts'
import type { WebChannelRuntime } from '../server/web-channel.ts'
import type { SystemInfo } from '../shared/protocol.ts'
import { StartedEvent } from '../shared/events.ts'

/** Open the real durable runtime and extension services without a Vite server or a web bundle. */
export async function extensionHarness(
  options: HostOptions & { projectRoot: string; userHome: string; watchSources?: boolean },
  beforeOpen?: (host: PreparedHost, harness: () => OpenHost['harness']) => void,
) {
  new ProjectTrustStore(resolve(options.userHome, '.ultimate')).set(options.projectRoot, true)
  const host = await prepareHarness({ ...options, faux: options.faux ?? fauxProvider() })
  const access = createAccess()
  const events = new Events()
  const system = () => ({ process: {} }) as SystemInfo
  let opened: OpenHost | undefined
  let backend: ConversationBackend | undefined
  const harness = () => {
    if (!opened) throw new Error('The harness is not open')
    return opened.harness
  }
  const services = () => {
    if (!backend) throw new Error('The conversation backend is not open')
    return backend
  }
  // Vitest loads TypeScript modules by name. Emit add events only when a test supplies a new facet.
  // A test that needs Vite's watcher or module invalidation must use a real server.
  const watcher = Object.assign(new EventEmitter(), { add: () => {} })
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
    () => {},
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
    (attach) => attach(vite?.watcher ?? (watcher as unknown as ViteDevServer['watcher'])),
    undefined,
    undefined,
    (list) => (extensionList = list),
  )
  let closeWeb: (() => Promise<void>) | undefined
  let closing: Promise<void> | undefined
  /** Use the real JSON routes only for tests that check the web API. */
  const web = async () => {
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
      { harness, system } as ExtensionHost,
      { access, events, backend: services, extensions: () => extensions } as WebChannelRuntime,
      String(port),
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
    opened.harness.resume()
    backend.openAdmission()
    await extensions.ready()
    return {
      ...opened,
      host,
      extensions,
      channel: services().channelHost,
      conversations: () => services().conversations(),
      facetAdded: (file: string) => watcher.emit('add', file),
      vite,
      web: async () => {
        const api = await web()
        closeWeb = api.stop
        return api.url
      },
      close() {
        return (closing ??= (async () => {
          await closeWeb?.()
          backend?.closeAdmission()
          await extensions.released()
          await backend?.close()
          await opened?.close()
          await extensions.close()
          await vite?.close()
        })())
      },
    }
  } catch (error) {
    await backend?.close()
    await opened?.close()
    await extensions.close()
    await vite?.close()
    throw error
  }
}
