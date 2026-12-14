/**
 * What this extension serves an installed app: the stock manifest, page and icons, and the project's own when it sets
 * `app.name` or `app.icon`. Driven through `createWeb`'s request handler over a bundle folder and a home of their own,
 * so no build and no listener run.
 */
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { expect, it } from 'vitest'
import { createWeb } from '../bundle.ts'
import { type AppIdentity, appIdentity } from '../identity.ts'

const stockIcon = readFile(new URL('../../../web/public/icons/icon-180.png', import.meta.url))

/** A home holding one finished bundle of the stock files, and what this extension serves from it. */
async function served(identity: AppIdentity) {
  const home = await mkdtemp(join(tmpdir(), 'ultimate-served-'))
  const id = 'stock'
  const folder = join(home, 'web', id)
  await mkdir(folder, { recursive: true })
  for (const [name, source] of [
    ['manifest.webmanifest', '../../../web/public/manifest.webmanifest'],
    ['index.html', '../../../web/index.html'],
  ])
    await writeFile(join(folder, name), await readFile(new URL(source, import.meta.url)))
  await writeFile(
    join(home, 'web', 'manifest.json'),
    JSON.stringify({ id, at: Date.now(), inputs: [], facets: [], broken: [], retired: {} }),
  )
  const web = await createWeb({
    ultimateRoot: process.cwd(),
    home,
    watch: (attach) => {
      attach({ add() {}, on() {}, off() {} } as never)
      return () => {}
    },
    extensions: { list: () => [], watch: () => () => {} },
    before: async () => {},
    pages: () => 1,
    identity: async () => identity,
    changed: () => {},
    notice: () => {},
  })
  /** The status, headers and body a browser gets for `url`. */
  return async (url: string) => {
    const chunks: Buffer[] = []
    const head: { status: number; headers: Record<string, unknown> } = { status: 0, headers: {} }
    const reply = Object.assign(
      new Writable({
        write(chunk: Buffer, _encoding, callback) {
          chunks.push(chunk)
          callback()
        },
      }),
      {
        writeHead(status: number, headers: Record<string, unknown> = {}) {
          head.status = status
          head.headers = headers
          return reply
        },
      },
    )
    const finished = once(reply, 'finish')
    await web.handle({ url, headers: {} } as IncomingMessage, reply as unknown as ServerResponse)
    await finished
    return { ...head, body: Buffer.concat(chunks) }
  }
}

/** A project folder holding `files`, beside the stock icon an installed app falls back to. */
async function project(files: Record<string, string | Buffer> = {}) {
  const root = await mkdtemp(join(tmpdir(), 'ultimate-app-'))
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(root, name, '..'), { recursive: true })
    await writeFile(join(root, name), content)
  }
  return root
}

it('serves the stock name and icons for a project with no app settings', async () => {
  const get = await served(await appIdentity(await project(), {}))
  const page = (await get('/')).body.toString('utf8')
  expect(/<meta name="apple-mobile-web-app-title" content="([^"]*)"/.exec(page)?.[1]).toBe(
    'Ultimate',
  )
  expect(/<link rel="icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/favicon.svg')
  expect(/<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/icons/icon-180.png')
  const manifest = await get('/manifest.webmanifest')
  // No identity: the stock file, byte for byte.
  expect(manifest.body.toString('utf8')).toBe(
    await readFile(new URL('../../../web/public/manifest.webmanifest', import.meta.url), 'utf8'),
  )
  expect(await get('/app-icon.png')).toEqual({ status: 404, headers: {}, body: Buffer.alloc(0) })
})

it('serves app.name alone in the manifest and the page, with the stock icons', async () => {
  const get = await served(
    await appIdentity(await project(), { app: { name: 'Ultimate - my-app' } }),
  )
  const page = (await get('/')).body.toString('utf8')
  expect(/<meta name="apple-mobile-web-app-title" content="([^"]*)"/.exec(page)?.[1]).toBe(
    'Ultimate - my-app',
  )
  expect(/<link rel="icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/favicon.svg')
  const parsed = JSON.parse((await get('/manifest.webmanifest')).body.toString('utf8'))
  expect(parsed.name).toBe('Ultimate - my-app')
  expect(parsed.short_name).toBe('Ultimate - my-app')
  expect(parsed.icons).toHaveLength(3)
})

it('serves app.icon alone as the manifest icon, the icon file and both page links', async () => {
  const png = await stockIcon
  const root = await project({ '.ultimate/icon.png': png })
  const get = await served(await appIdentity(root, { app: { icon: '.ultimate/icon.png' } }))
  const page = (await get('/')).body.toString('utf8')
  expect(/<meta name="apple-mobile-web-app-title" content="([^"]*)"/.exec(page)?.[1]).toBe(
    'Ultimate',
  )
  expect(/<link rel="icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/app-icon.png')
  expect(/<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/app-icon.png')
  const parsed = JSON.parse((await get('/manifest.webmanifest')).body.toString('utf8'))
  expect(parsed.name).toBe('Ultimate')
  expect(parsed.icons).toEqual([{ src: '/app-icon.png', sizes: '180x180', type: 'image/png' }])
  const icon = await get('/app-icon.png')
  expect(icon.headers['Content-Type']).toBe('image/png')
  expect(icon.body.equals(png)).toBe(true)
})

it("serves the project's name in the page and the manifest, and its icon at one URL", async () => {
  const png = await stockIcon
  const root = await project({ '.ultimate/icon.png': png })
  const settings = { app: { name: 'Ultimate - my-app', icon: '.ultimate/icon.png' } }
  const get = await served(await appIdentity(root, settings))
  const page = (await get('/')).body.toString('utf8')
  // The page keeps the bundle it names, right after its own head.
  expect(page.startsWith('<!doctype html>')).toBe(true)
  expect(page).toContain('<head><meta name="ultimate-web" content="stock">')
  expect(/<meta name="apple-mobile-web-app-title" content="([^"]*)"/.exec(page)?.[1]).toBe(
    'Ultimate - my-app',
  )
  expect(/<title>([^<]*)<\/title>/.exec(page)?.[1]).toBe('Ultimate')
  expect(/<link rel="icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/app-icon.png')
  expect(/<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/app-icon.png')
  const manifest = await get('/manifest.webmanifest')
  expect(manifest.headers['Content-Type']).toBe('application/manifest+json')
  expect(manifest.headers['Cache-Control']).toBe('no-cache')
  const parsed = JSON.parse(manifest.body.toString('utf8'))
  expect(parsed.name).toBe('Ultimate - my-app')
  expect(parsed.icons).toEqual([{ src: '/app-icon.png', sizes: '180x180', type: 'image/png' }])
  const icon = await get('/app-icon.png')
  expect(icon.headers['Content-Type']).toBe('image/png')
  expect(icon.headers['Cache-Control']).toBe('no-cache')
  expect(icon.body.equals(png)).toBe(true)
})
