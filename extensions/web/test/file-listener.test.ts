/**
 * The file route is wired into the real web listener: a registered file answers 200 with its bytes, a foreign Origin
 * answers 403, and a reload settles by the route's decision. The bundle is stubbed so no build runs and no page loads.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { setImmediate as yieldIO } from 'node:timers/promises'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { FileRecord, OpenedFile } from '@ultimate/ext/files/api.ts'
import { Files } from '@ultimate/ext/files/api.ts'
import { inspectFile, openHandle, registerInto } from '@ultimate/ext/files/registry.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import web from '../server.ts'

const bundle = vi.hoisted(() => ({ handled: 0 }))

vi.mock('../bundle.ts', () => ({
  createWeb: async () => ({
    info: () => ({}),
    rebuild: async () => {},
    handle: async () => {
      bundle.handled += 1
      return false
    },
    close: async () => {},
  }),
}))

afterEach(() => {
  bundle.handled = 0
})

const closers: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of closers.splice(0)) await close()
})

type ListenerOptions = {
  open?: (handle: string) => Promise<OpenedFile | undefined>
  commit?: (run: unknown) => Promise<unknown>
}

async function listener(options: ListenerOptions = {}) {
  const root = await temp('ultimate-web-listener-')
  const env = { userHome: join(root, 'user'), projectRoot: join(root, 'project') }
  await mkdir(env.projectRoot, { recursive: true })
  const handles: Record<string, FileRecord> = {}
  const files = {
    open: options.open ?? ((handle: string) => openHandle(handles, handle, env)),
  }
  const resources = new Map<string, unknown>()
  const closed: (() => Promise<void>)[] = []
  let opened: (() => Promise<void>) | undefined
  let released: (() => Promise<void>) | undefined
  let resolveUrl: (url: string) => void = () => {}
  const url = new Promise<string>((resolve) => {
    resolveUrl = resolve
  })
  const runtime = {
    watch: () => () => {},
    extensionList: () => ({ list: () => [], watch: () => () => {} }),
    extensions: () => ({
      preparedToLoad: async () => {},
      action: () => undefined,
      doc: () => undefined,
    }),
    backend: () => ({}),
    bundle: () => {},
    port: { first: 0, scan: false },
    access: { rules: new Set() },
    endpoint: (value?: string) => {
      if (value) resolveUrl(value)
    },
  }
  const host = {
    ultimateRoot: process.cwd(),
    home: root,
    projectRoot: env.projectRoot,
    userHome: env.userHome,
    harness: () => ({
      commit: options.commit ?? (async () => undefined),
    }),
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    webChannel: () => runtime,
    need: (api: unknown) => {
      if (api !== Files) throw new Error('The web listener needs the Files service')
      return files
    },
    onOpen: (callback: () => Promise<void>) => {
      opened = callback
    },
    onReady: () => {},
    onRelease: (callback: () => Promise<void>) => {
      released = callback
    },
    onClose: (callback: () => Promise<void>) => {
      closed.push(callback)
    },
  } as unknown as ExtensionHost
  await web(host)
  await opened!()
  const base = await url
  closers.push(async () => {
    for (const callback of closed) await callback()
  })
  const register = async (name: string, bytes: string) => {
    const path = join(env.projectRoot, name)
    await writeFile(path, bytes)
    const prepared = await inspectFile(path, 'preview', env)
    return registerInto(
      handles,
      prepared,
      { conversation: ROOT_CONVERSATION_ID, kind: 'preview' },
      1,
    ).handle
  }
  return { base, register, release: () => released!() }
}

it('serves a registered file through the real web listener and refuses a foreign Origin', async () => {
  const server = await listener()
  const handle = await server.register('hello.txt', 'hello file')

  const response = await fetch(`${server.base}/api/files/${handle}`, {
    headers: { 'sec-fetch-site': 'same-origin' },
  })
  expect(response.status).toBe(200)
  expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('hello file')

  const foreign = await fetch(`${server.base}/api/files/${handle}`, {
    headers: { origin: 'https://foreign.example', 'sec-fetch-site': 'same-origin' },
  })
  expect(foreign.status).toBe(403)

  const other = await fetch(`${server.base}/api/unknown`, {
    headers: { 'sec-fetch-site': 'same-origin' },
  })
  expect(other.status).toBe(404)
  expect(await other.json()).toEqual({ error: 'Unknown endpoint' })
  expect(bundle.handled).toBe(0)
})

it('ends a file response without waiting on reload, and reload waits on an API request', async () => {
  const stream = new PassThrough()
  let started = false
  const opened = {
    file: {
      createReadStream: () => {
        started = true
        stream.write(Buffer.from('a'))
        return stream
      },
      close: async () => {},
    },
    size: 5,
    mtimeMs: 1,
    name: 'video.webm',
    mimeType: 'video/webm',
    inline: true,
    etag: 'W/"fake"',
  } as unknown as OpenedFile
  const files = await listener({ open: async () => opened })
  const handle = 'a'.repeat(32)
  const fileRequest = fetch(`${files.base}/api/files/${handle}`, {
    headers: { 'sec-fetch-site': 'same-origin' },
  }).catch(() => undefined)
  await until(() => started)
  let releaseDone = false
  const releasing = files.release().then(() => {
    releaseDone = true
  })
  const outcome = await Promise.race([
    releasing.then(() => 'released'),
    until(() => releaseDone, 1000).then(
      () => 'released',
      () => 'waiting',
    ),
  ])
  stream.end()
  await releasing
  await fileRequest
  expect(outcome).toBe('released')

  let commitStarted = false
  let resolveCommit: (value: number) => void = () => {}
  const pendingCommit = new Promise<number>((resolve) => {
    resolveCommit = resolve
  })
  const api = await listener({
    commit: async () => {
      commitStarted = true
      return pendingCommit
    },
  })
  const uiRequest = fetch(`${api.base}/api/ui`, {
    method: 'POST',
    headers: { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
    body: '{}',
  })
  await until(() => commitStarted)
  let apiReleaseDone = false
  const apiReleasing = api.release().then(() => {
    apiReleaseDone = true
  })
  await until(async () => {
    try {
      return (await fetch(`${api.base}/api/being-released`)).status === 503
    } catch {
      return false
    }
  })
  await yieldIO()
  await yieldIO()
  expect(apiReleaseDone).toBe(false)
  resolveCommit(1)
  const uiResponse = await uiRequest
  expect(uiResponse.status).toBe(200)
  await apiReleasing
  expect(apiReleaseDone).toBe(true)
})
