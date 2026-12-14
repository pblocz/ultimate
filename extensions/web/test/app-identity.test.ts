/**
 * The installed app's own name and icon from the project's `app` settings, over the stock files the bundle serves:
 * what `bundle.ts` answers for `/manifest.webmanifest`, `/app-icon.png` and the page. No listener, no build.
 */
import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { appIdentity, carriesIdentity, manifestOf, pageOf } from '../identity.ts'

/** The files the bundle serves for a project that sets no `app` setting. */
async function stock() {
  return {
    manifest: await readFile(
      new URL('../../../web/public/manifest.webmanifest', import.meta.url),
      'utf8',
    ),
    page: await readFile(new URL('../../../web/index.html', import.meta.url), 'utf8'),
  }
}

/**
 * A project folder in a temporary directory of its own, as one a person has chosen; its parent holds what sits beside
 * it, such as a file an icon path tries to reach.
 */
async function project(files: Record<string, string | Buffer> = {}) {
  const root = join(await mkdtemp(join(tmpdir(), 'ultimate-app-')), 'project')
  await mkdir(root, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(root, name, '..'), { recursive: true })
    await writeFile(join(root, name), content)
  }
  return root
}
/** The 180×180 PNG an installed app falls back to. */
const stockIcon = () => readFile(new URL('../../../web/public/icons/icon-180.png', import.meta.url))

const homeScreenTitle = (page: string) =>
  /<meta name="apple-mobile-web-app-title" content="([^"]*)"/.exec(page)?.[1]
const iconLinks = (page: string) => ({
  favicon: /<link rel="icon" href="([^"]*)"/.exec(page)?.[1],
  appleTouch: /<link rel="apple-touch-icon" href="([^"]*)"/.exec(page)?.[1],
})

it('serves the stock name and icons for a project with no app settings', async () => {
  const files = await stock()
  const identity = await appIdentity(await project(), {})
  expect(identity).toEqual({})
  expect(JSON.parse(manifestOf(files.manifest, identity)).name).toBe('Ultimate')
  const page = pageOf(files.page, identity)
  expect(homeScreenTitle(page)).toBe('Ultimate')
  expect(iconLinks(page)).toEqual({ favicon: '/favicon.svg', appleTouch: '/icons/icon-180.png' })
})

it('serves app.name as the installed app name, and changes nothing else', async () => {
  const files = await stock()
  const identity = await appIdentity(await project(), { app: { name: 'Ultimate - my-app' } })
  const manifest = JSON.parse(manifestOf(files.manifest, identity))
  expect(manifest.name).toBe('Ultimate - my-app')
  expect(manifest.short_name).toBe('Ultimate - my-app')
  const page = pageOf(files.page, identity)
  expect(homeScreenTitle(page)).toBe('Ultimate - my-app')
  // The icon links and the browser tab's title stay stock.
  expect(iconLinks(page)).toEqual({ favicon: '/favicon.svg', appleTouch: '/icons/icon-180.png' })
  expect(/<title>([^<]*)<\/title>/.exec(page)?.[1]).toBe('Ultimate')
})

it('serves app.icon as the only icon, with the PNG size read from the file', async () => {
  const files = await stock()
  const png = await stockIcon()
  const root = await project({ '.ultimate/icon.png': png })
  const identity = await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })
  expect(identity.icon).toEqual({
    url: '/app-icon.png',
    type: 'image/png',
    sizes: '180x180',
    bytes: png,
  })
  const manifest = JSON.parse(manifestOf(files.manifest, identity))
  expect(manifest.icons).toEqual([{ src: '/app-icon.png', sizes: '180x180', type: 'image/png' }])
  expect(iconLinks(pageOf(files.page, identity))).toEqual({
    favicon: '/app-icon.png',
    appleTouch: '/app-icon.png',
  })
})

it('keeps the one setting that is unusable stock, beside the one that works', async () => {
  const files = await stock()
  const png = await stockIcon()
  // The same PNG with its signature broken: an IHDR chunk alone is no PNG.
  const corrupt = Buffer.from(png)
  corrupt[1] = 0
  // A chunk of a PNG: its length, its type, its bytes and a CRC this check does not verify.
  const chunk = (type: string, bytes: Buffer) =>
    Buffer.concat([Buffer.from([0, 0, 0, bytes.length]), Buffer.from(type), bytes, Buffer.alloc(4)])
  const head = png.subarray(0, 8)
  const root = await project({
    '.ultimate/icon.png': png,
    'corrupt.png': corrupt,
    'notes.txt': 'not a png',
    'short.png': 'PNG',
    'signature.png': Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    'empty.png': Buffer.alloc(40),
    'truncated.png': png.subarray(0, 20),
    // Cut right after the dimensions, and cut before the IEND chunk that ends a PNG.
    'cut.png': png.subarray(0, 24),
    'unfinished.png': png.subarray(0, png.length - 12),
    // A header and an end but no image data, and a header whose own length is wrong.
    'no-image.png': Buffer.concat([
      head,
      chunk('IHDR', Buffer.alloc(13)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
    'long-header.png': Buffer.concat([
      head,
      chunk('IHDR', Buffer.alloc(15)),
      chunk('IDAT', Buffer.alloc(1)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
    // An empty IDAT, a chunk after IEND, and an IEND that carries bytes: no image data, and no end.
    'empty-image.png': Buffer.concat([
      head,
      chunk('IHDR', Buffer.alloc(13)),
      chunk('IDAT', Buffer.alloc(0)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
    'after-end.png': Buffer.concat([png, Buffer.alloc(4)]),
    'long-end.png': Buffer.concat([
      head,
      chunk('IHDR', Buffer.alloc(13)),
      chunk('IDAT', Buffer.alloc(1)),
      chunk('IEND', Buffer.alloc(1)),
    ]),
    // A signature and a chunk that is no IHDR: the size cannot be read from it.
    'other-chunk.png': Buffer.concat([
      png.subarray(0, 8),
      Buffer.from([0, 0, 0, 13]),
      Buffer.from('IDAT'),
      Buffer.alloc(16),
    ]),
  })
  // A blank name falls back; the icon beside it applies.
  const blankName = await appIdentity(root, { app: { name: '   ', icon: '.ultimate/icon.png' } })
  expect(blankName.name).toBeUndefined()
  expect(blankName.icon?.bytes).toEqual(png)
  // A missing icon, a file that is no PNG, an icon that is a folder and a path outside the project fall back; the
  // name beside them applies.
  const outside = join(root, '..', 'outside.png')
  await writeFile(outside, png)
  await symlink(outside, join(root, '.ultimate/link.png'))
  for (const icon of [
    'missing.png',
    'notes.txt',
    'short.png',
    'signature.png',
    'empty.png',
    'truncated.png',
    'cut.png',
    'unfinished.png',
    'no-image.png',
    'long-header.png',
    'empty-image.png',
    'after-end.png',
    'long-end.png',
    'other-chunk.png',
    'corrupt.png',
    '.',
    '../outside.png',
    '.ultimate/link.png',
  ]) {
    const identity = await appIdentity(root, { app: { name: 'Ultimate - my-app', icon } })
    expect(identity.name).toBe('Ultimate - my-app')
    expect(identity.icon).toBeUndefined()
    expect(JSON.parse(manifestOf(files.manifest, identity)).icons).toHaveLength(3)
    expect(iconLinks(pageOf(files.page, identity))).toEqual({
      favicon: '/favicon.svg',
      appleTouch: '/icons/icon-180.png',
    })
  }
})

it('trims the name and the icon path', async () => {
  const png = await stockIcon()
  const root = await project({ '.ultimate/icon.png': png })
  const identity = await appIdentity(root, {
    app: { name: '  Ultimate - my-app  ', icon: ' .ultimate/icon.png ' },
  })
  expect(identity.name).toBe('Ultimate - my-app')
  expect(identity.icon?.bytes).toEqual(png)
})

it('escapes the name in the page attribute', async () => {
  const identity = await appIdentity(await project(), { app: { name: 'Ultimate & "me" <app>' } })
  expect(pageOf((await stock()).page, identity)).toContain(
    'content="Ultimate &amp; &quot;me&quot; &lt;app>"',
  )
})

it('keeps a $1 in the name literal in the page attribute', async () => {
  const identity = await appIdentity(await project(), { app: { name: 'Ultimate $1 my-app' } })
  expect(pageOf((await stock()).page, identity)).toContain('content="Ultimate $1 my-app"')
})

it('reads the identity only for the manifest, the icon and the app', () => {
  for (const path of ['/manifest.webmanifest', '/app-icon.png', '/', '/index.html', '/share'])
    expect(carriesIdentity(path)).toBe(true)
  for (const path of ['/favicon.svg', '/icons/icon-180.png', '/assets/index-1a2b3c.js'])
    expect(carriesIdentity(path)).toBe(false)
})
