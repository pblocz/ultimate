/**
 * What this extension serves an installed app: the stock manifest, page and icons, and the project's own when it sets
 * `app.name`, `app.icon` or `app.iconMaskable`. Driven through `createWeb`'s request handler over a bundle folder and
 * a home of their own, so no build and no listener run.
 */
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { expect, it } from 'vitest'
import { createWeb } from '../bundle.ts'
import { type AppIdentity, appIdentity, iconUrls } from '../identity.ts'
import { badScanlinePng, blue, inspectPng, makePng, red, undecodablePng } from './png.ts'

/** The stock manifest the bundle serves for a project that sets no `app` setting. */
const stockManifest = () =>
  readFile(new URL('../../../web/public/manifest.webmanifest', import.meta.url), 'utf8')

/**
 * A home holding one finished bundle of the stock files, and what this extension serves from it. `identity` is either
 * one fixed identity or a reader the request calls, as `server.ts` passes `appIdentity`.
 */
async function served(identity: AppIdentity | (() => Promise<AppIdentity>)) {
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
    identity: typeof identity === 'function' ? identity : async () => identity,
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

/** A project folder holding `files`. */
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
  expect(manifest.body.toString('utf8')).toBe(await stockManifest())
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

it('serves the three manifest icons from a square app.icon in order', async () => {
  const source = makePng(64, 64, () => red)
  const root = await project({ 'icon.png': source })
  const get = await served(await appIdentity(root, { app: { icon: 'icon.png' } }))
  const manifest = await get('/manifest.webmanifest')
  expect(manifest.headers['Content-Type']).toBe('application/manifest+json')
  expect(manifest.headers['Cache-Control']).toBe('no-cache')
  const parsed = JSON.parse(manifest.body.toString('utf8'))
  expect(parsed.name).toBe('Ultimate')
  expect(parsed.icons).toEqual([
    { src: iconUrls.icon192, sizes: '192x192', type: 'image/png' },
    { src: iconUrls.icon512, sizes: '512x512', type: 'image/png' },
    { src: iconUrls.maskable512, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ])
})

it('serves each manifest icon at its declared size with the source colours', async () => {
  const source = makePng(64, 64, (_x, y) => (y < 32 ? red : blue))
  const root = await project({ 'icon.png': source })
  const get = await served(await appIdentity(root, { app: { icon: 'icon.png' } }))
  for (const [url, size] of [
    [iconUrls.icon192, 192],
    [iconUrls.icon512, 512],
    [iconUrls.maskable512, 512],
  ] as const) {
    const reply = await get(url)
    expect(reply.headers['Content-Type']).toBe('image/png')
    expect(reply.headers['Cache-Control']).toBe('no-cache')
    const png = inspectPng(reply.body)
    expect([png.width, png.height]).toEqual([size, size])
    expect(png.at(0, 0)).toEqual(red)
    expect(png.at(0, size - 1)).toEqual(blue)
  }
})

it('serves app.iconMaskable for the maskable icon and app.icon for the any icons', async () => {
  const root = await project({
    'icon.png': makePng(64, 64, () => red),
    'maskable.png': makePng(64, 64, () => blue),
  })
  const get = await served(
    await appIdentity(root, { app: { icon: 'icon.png', iconMaskable: 'maskable.png' } }),
  )
  for (const [url, size] of [
    [iconUrls.icon192, 192],
    [iconUrls.icon512, 512],
  ] as const) {
    const png = inspectPng((await get(url)).body)
    expect([png.width, png.height]).toEqual([size, size])
    expect(png.at(0, 0)).toEqual(red)
  }
  const maskable = inspectPng((await get(iconUrls.maskable512)).body)
  expect([maskable.width, maskable.height]).toEqual([512, 512])
  expect(maskable.at(0, 0)).toEqual(blue)
})

it('serves the page favicon and apple-touch icons sized from app.icon', async () => {
  const source = makePng(64, 64, () => red)
  const root = await project({ 'icon.png': source })
  const get = await served(await appIdentity(root, { app: { icon: 'icon.png' } }))
  const page = (await get('/')).body.toString('utf8')
  const favicon = /<link rel="icon" href="([^"]*)" type="([^"]*)"/.exec(page)
  expect(favicon?.[1]).toBe(iconUrls.favicon)
  expect(favicon?.[2]).toBe('image/png')
  expect(/<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1]).toBe(iconUrls.appleTouch)
  const favIcon = await get(iconUrls.favicon)
  expect(favIcon.headers['Content-Type']).toBe('image/png')
  const fav = inspectPng(favIcon.body)
  expect([fav.width, fav.height]).toEqual([32, 32])
  expect(fav.at(0, 0)).toEqual(red)
  const appleIcon = await get(iconUrls.appleTouch)
  expect(appleIcon.headers['Content-Type']).toBe('image/png')
  const apple = inspectPng(appleIcon.body)
  expect([apple.width, apple.height]).toEqual([180, 180])
  expect(apple.at(0, 0)).toEqual(red)
})

it('falls back to app.icon for the maskable icon when app.iconMaskable is unusable', async () => {
  const source = makePng(64, 64, () => red)
  const root = await project({
    'icon.png': source,
    'notes.txt': 'not a png',
    'bad.png': undecodablePng(),
    'bad-scanline.png': badScanlinePng(),
  })
  const outside = join(root, '..', 'outside.png')
  await writeFile(outside, source)
  await symlink(outside, join(root, 'link.png'))
  for (const iconMaskable of [
    '   ',
    'missing.png',
    'notes.txt',
    'bad.png',
    'bad-scanline.png',
    '../outside.png',
    'link.png',
  ]) {
    const get = await served(await appIdentity(root, { app: { icon: 'icon.png', iconMaskable } }))
    const maskable = inspectPng((await get(iconUrls.maskable512)).body)
    expect([maskable.width, maskable.height]).toEqual([512, 512])
    expect(maskable.at(0, 0)).toEqual(red)
  }
})

it('keeps the stock manifest and page links when only app.iconMaskable is usable', async () => {
  const root = await project({ 'maskable.png': makePng(64, 64, () => blue) })
  const get = await served(await appIdentity(root, { app: { iconMaskable: 'maskable.png' } }))
  expect((await get('/manifest.webmanifest')).body.toString('utf8')).toBe(await stockManifest())
  const page = (await get('/')).body.toString('utf8')
  expect(/<link rel="icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/favicon.svg')
  expect(/<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1]).toBe('/icons/icon-180.png')
  expect(await get(iconUrls.maskable512)).toEqual({
    status: 404,
    headers: {},
    body: Buffer.alloc(0),
  })
})

it('keeps the stock icons when an app.icon PNG cannot decode', async () => {
  for (const bytes of [undecodablePng(), badScanlinePng()]) {
    const root = await project({ 'bad.png': bytes })
    const get = await served(await appIdentity(root, { app: { icon: 'bad.png' } }))
    expect((await get('/manifest.webmanifest')).body.toString('utf8')).toBe(await stockManifest())
  }
})

it('scales a non-square icon to fit and centres it on a transparent square', async () => {
  const root = await project({
    'wide.png': makePng(96, 48, (x) => (x < 48 ? red : blue)),
  })
  const get = await served(await appIdentity(root, { app: { icon: 'wide.png' } }))
  const png = inspectPng((await get(iconUrls.icon192)).body)
  expect([png.width, png.height]).toEqual([192, 192])
  // Transparent rows above and below the centred picture.
  expect(png.at(96, 0)[3]).toBe(0)
  expect(png.at(96, 191)[3]).toBe(0)
  // The middle rows hold the red left half and the blue right half.
  expect(png.at(0, 96)).toEqual(red)
  expect(png.at(95, 96)).toEqual(red)
  expect(png.at(96, 96)).toEqual(blue)
  expect(png.at(191, 96)).toEqual(blue)
})

it('scales a tall icon to fit and centres it with transparent columns', async () => {
  const root = await project({
    'tall.png': makePng(48, 96, (x) => (x < 24 ? red : blue)),
  })
  const get = await served(await appIdentity(root, { app: { icon: 'tall.png' } }))
  const png = inspectPng((await get(iconUrls.icon192)).body)
  expect([png.width, png.height]).toEqual([192, 192])
  // Transparent columns left and right of the centred picture.
  expect(png.at(0, 96)[3]).toBe(0)
  expect(png.at(191, 96)[3]).toBe(0)
  expect(png.at(48, 96)).toEqual(red)
  expect(png.at(95, 96)).toEqual(red)
  expect(png.at(96, 96)).toEqual(blue)
  expect(png.at(143, 96)).toEqual(blue)
})

it('keeps the last row and column of a downscaled icon opaque', async () => {
  // 300→180 makes y * scaleY + scaleY round to 300.00000000000006 on the last row.
  const root = await project({ 'icon.png': makePng(300, 300, () => red) })
  const get = await served(await appIdentity(root, { app: { icon: 'icon.png' } }))
  const apple = inspectPng((await get(iconUrls.appleTouch)).body)
  expect(apple.at(179, 179)).toEqual(red)
  expect(apple.at(0, 179)).toEqual(red)
  expect(apple.at(179, 0)).toEqual(red)
})

it('averages the source pixels under each downscaled icon pixel', async () => {
  // 40×40 to 32×32: the first output pixel covers source columns and rows 0 and 1, weighted 1 to 0.25.
  const edge: [number, number, number, number] = [255, 100, 0, 255]
  const source = makePng(40, 40, (x, y) => (x === 0 || y === 0 ? edge : blue))
  const root = await project({ 'icon.png': source })
  const get = await served(await appIdentity(root, { app: { icon: 'icon.png' } }))
  const favicon = inspectPng((await get(iconUrls.favicon)).body)
  expect(favicon.at(0, 0)).toEqual([245, 96, 10, 255])
})

it('serves an edited source icon on the next request without a restart', async () => {
  const root = await project({ 'icon.png': makePng(64, 64, () => red) })
  const get = await served(() => appIdentity(root, { app: { icon: 'icon.png' } }))
  expect(inspectPng((await get(iconUrls.icon192)).body).at(0, 0)).toEqual(red)
  await writeFile(
    join(root, 'icon.png'),
    makePng(64, 64, () => blue),
  )
  expect(inspectPng((await get(iconUrls.icon192)).body).at(0, 0)).toEqual(blue)
})

it('serves the project name and its manifest icons together', async () => {
  const png = makePng(64, 64, () => red)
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
  expect(/<link rel="icon" href="([^"]*)" type="image\/png"/.exec(page)?.[1]).toBe(iconUrls.favicon)
  expect(/<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1]).toBe(iconUrls.appleTouch)
  const manifest = JSON.parse((await get('/manifest.webmanifest')).body.toString('utf8'))
  expect(manifest.name).toBe('Ultimate - my-app')
  expect(manifest.icons).toHaveLength(3)
})
