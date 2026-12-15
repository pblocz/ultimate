/**
 * The project's own name and icons for the installed app, from `app.name`, `app.icon` and `app.iconMaskable` in its
 * `.ultimate/settings.json` (`projectSettings()`, so only once the project is chosen). `bundle.ts` serves the manifest,
 * the icons and the page through these; a setting that is unset or unusable keeps the stock one.
 */
import { createHash } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { extname, isAbsolute, relative, resolve } from 'node:path'
import { inflateSync } from 'node:zlib'
import type { JsonObject } from '@earendil-works/pi-durable'
import { PNG } from 'pngjs'

/** Where the project's own icons are served, each sized for its role. */
export const iconUrls = {
  icon192: '/app-icon-192.png',
  icon512: '/app-icon-512.png',
  maskable512: '/app-icon-maskable-512.png',
  favicon: '/app-icon-32.png',
  appleTouch: '/app-icon-180.png',
} as const

const iconUrlList: readonly string[] = Object.values(iconUrls)

/** Whether the project's identity is part of the response to `path`: its manifest, its icons, and the app of every route. */
export const carriesIdentity = (path: string) =>
  path === '/manifest.webmanifest' ||
  iconUrlList.includes(path) ||
  path === '/index.html' ||
  !extname(path)

/** The project's resized icon, ready to serve: its bytes, the URL the manifest or the page points at, and its type. */
export interface ServedIcon {
  url: string
  type: 'image/png'
  bytes: Buffer
}

/** One manifest icon: its declared size and optional maskable purpose. */
export interface AppIcon extends ServedIcon {
  sizes: string
  purpose?: 'maskable'
}

/** The page's home-screen icon links, each sized for its role. */
export interface PageIcons {
  favicon: ServedIcon
  appleTouch: ServedIcon
}

/** What the installed app takes from the project: each part absent when its setting is unset or unusable. */
export interface AppIdentity {
  name?: string
  /** The manifest's icons in order: 192×192 and 512×512 any, then the 512×512 maskable icon. */
  icons?: AppIcon[]
  pageIcons?: PageIcons
}

/** The eight bytes that start every PNG (https://www.w3.org/TR/png/#5PNG-file-signature). */
const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/**
 * The width and height of a whole PNG, read from its IHDR chunk: undefined when the file is no PNG. A PNG is its
 * signature and its chunks, each a length, a type, its bytes and a CRC; an icon needs an IHDR of its own size, image
 * data, and the IEND chunk that ends it, so a header alone, or a file cut before its end, is no icon.
 */
function pngSize(data: Buffer) {
  if (!data.subarray(0, 8).equals(signature)) return undefined
  let size: { width: number; height: number } | undefined
  const image: Buffer[] = []
  for (let at = 8; at + 12 <= data.length; at += data.readUInt32BE(at) + 12) {
    const length = data.readUInt32BE(at)
    // Cut inside a chunk, or a last chunk without the IEND that ends a PNG.
    if (at + length + 12 > data.length) return undefined
    const type = data.toString('latin1', at + 4, at + 8)
    if (type === 'IHDR') {
      if (length !== 13) return undefined
      size = { width: data.readUInt32BE(at + 8), height: data.readUInt32BE(at + 12) }
    } else if (type === 'IDAT') {
      image.push(data.subarray(at + 8, at + 8 + length))
    } else if (type === 'IEND') {
      // The IEND chunk ends the file: a chunk after it, or the space its own bytes would need, is no whole PNG.
      if (at + 12 !== data.length) return undefined
      // pngjs's synchronous reader processes corrupt zlib data as pixels instead of failing, so inflate the image
      // data here: a PNG whose data cannot decode is no icon.
      try {
        inflateSync(Buffer.concat(image))
      } catch {
        return undefined
      }
      return size
    }
  }
  return undefined
}

/** Decoded PNG pixels: 8-bit RGBA, row by row. */
interface Decoded {
  width: number
  height: number
  data: Buffer
}

/**
 * Decoded and resized PNGs, keyed by the source's content hash (and target size), so page and manifest requests reuse
 * the work while the source file does not change. An edited source has a new hash and shows on the next request; an
 * undecodable source stays undecodable as long as its bytes stay the same.
 */
const decoded = new Map<string, Decoded | undefined>()
const resized = new Map<string, Buffer>()

/** The decoded pixels of `bytes`, or undefined when the decoder rejects it. */
function decodePng(bytes: Buffer, key: string): Decoded | undefined {
  if (decoded.has(key)) return decoded.get(key)
  let image: Decoded | undefined
  try {
    const png = PNG.sync.read(bytes)
    image = { width: png.width, height: png.height, data: Buffer.from(png.data) }
  } catch {
    // A PNG that the chunk check accepts but the decoder rejects is unusable, so keep the stock icons.
  }
  decoded.set(key, image)
  return image
}

/**
 * The source scaled to fit a `size`×`size` square and centred on transparent pixels. Each output pixel averages the
 * source pixels under it, weighted by the area they cover, so downscaled icons stay smooth and colours stay solid.
 */
function scaleToSquare(image: Decoded, size: number) {
  const factor = size / Math.max(image.width, image.height)
  const width = Math.max(1, Math.round(image.width * factor))
  const height = Math.max(1, Math.round(image.height * factor))
  const left = Math.floor((size - width) / 2)
  const top = Math.floor((size - height) / 2)
  const scaleX = image.width / width
  const scaleY = image.height / height
  const out = Buffer.alloc(size * size * 4)
  // Stryker disable next-line EqualityOperator: <= writes zeros into the transparent padding, or past the buffer.
  for (let y = 0; y < height; y++) {
    const sy0 = y * scaleY
    // Clamp the end: y * scaleY + scaleY can round slightly past the last source row.
    const sy1 = Math.min(sy0 + scaleY, image.height)
    // Stryker disable next-line EqualityOperator: <= writes zeros into the transparent padding, or past the buffer.
    for (let x = 0; x < width; x++) {
      const sx0 = x * scaleX
      const sx1 = Math.min(sx0 + scaleX, image.width)
      let red = 0
      let green = 0
      let blue = 0
      let alpha = 0
      let weight = 0
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const yWeight = Math.min(sy + 1, sy1) - Math.max(sy, sy0)
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const w = (Math.min(sx + 1, sx1) - Math.max(sx, sx0)) * yWeight
          const i = (sy * image.width + sx) * 4
          red += image.data[i] * w
          green += image.data[i + 1] * w
          blue += image.data[i + 2] * w
          alpha += image.data[i + 3] * w
          weight += w
        }
      }
      const o = ((top + y) * size + left + x) * 4
      out[o] = Math.round(red / weight)
      out[o + 1] = Math.round(green / weight)
      out[o + 2] = Math.round(blue / weight)
      out[o + 3] = Math.round(alpha / weight)
    }
  }
  const png = new PNG({ width: size, height: size })
  out.copy(png.data)
  return PNG.sync.write(png)
}

/** The source PNG resized to `size`, reused while the source bytes stay the same. */
function resizedPng(key: string, image: Decoded, size: number) {
  const id = `${key}:${size}`
  const cached = resized.get(id)
  if (cached) return cached
  const bytes = scaleToSquare(image, size)
  resized.set(id, bytes)
  return bytes
}

/** A checked source PNG: its content hash and its decoded pixels. */
interface SourceIcon {
  key: string
  image: Decoded
}

/**
 * The PNG at `file`, relative to the project, or undefined when it is missing, no PNG, cannot decode, or is outside
 * the project: the extension publishes no file from anywhere on disk, and a link does not reach outside it either.
 */
async function readIcon(projectRoot: string, file: string): Promise<SourceIcon | undefined> {
  const root = await realpath(projectRoot)
  // A missing icon, a link that leads nowhere, and a folder: each keeps the stock icons.
  const path = await realpath(resolve(projectRoot, file)).catch(() => undefined)
  if (!path) return undefined
  // The canonical path, so a link inside the project publishes no file from outside it.
  const inside = relative(root, path)
  if (inside.startsWith('..') || isAbsolute(inside)) return undefined
  // A read that fails leaves the stock icons too.
  const bytes = await readFile(path).catch(() => undefined)
  if (!bytes || !pngSize(bytes)) return undefined
  const key = createHash('sha256').update(bytes).digest('hex')
  const image = decodePng(bytes, key)
  return image && { key, image }
}

/** The project's `app` settings applied to the installed app, over the settings `projectSettings()` returns. */
export async function appIdentity(projectRoot: string, settings: JsonObject): Promise<AppIdentity> {
  const app = settings.app as { name?: unknown; icon?: unknown; iconMaskable?: unknown } | undefined
  const name = typeof app?.name === 'string' ? app.name.trim() : undefined
  const iconPath = typeof app?.icon === 'string' ? app.icon.trim() : undefined
  const maskablePath = typeof app?.iconMaskable === 'string' ? app.iconMaskable.trim() : undefined
  const icon = iconPath ? await readIcon(projectRoot, iconPath) : undefined
  const identity: AppIdentity = name ? { name } : {}
  if (!icon) return identity
  // A usable maskable picture supplies only the maskable entry; an unset or unusable one falls back to app.icon.
  const maskable = maskablePath ? await readIcon(projectRoot, maskablePath) : undefined
  const resize = (source: SourceIcon, size: number) => resizedPng(source.key, source.image, size)
  const maskableSource = maskable ?? icon
  identity.icons = [
    { url: iconUrls.icon192, type: 'image/png', sizes: '192x192', bytes: resize(icon, 192) },
    { url: iconUrls.icon512, type: 'image/png', sizes: '512x512', bytes: resize(icon, 512) },
    {
      url: iconUrls.maskable512,
      type: 'image/png',
      sizes: '512x512',
      bytes: resize(maskableSource, 512),
      purpose: 'maskable',
    },
  ]
  identity.pageIcons = {
    favicon: { url: iconUrls.favicon, type: 'image/png', bytes: resize(icon, 32) },
    appleTouch: { url: iconUrls.appleTouch, type: 'image/png', bytes: resize(icon, 180) },
  }
  return identity
}

/** The bundle's manifest with the project's name and icons; the stock manifest when it sets neither. */
export function manifestOf(stock: string, identity: AppIdentity) {
  return JSON.stringify({
    ...(JSON.parse(stock) as Record<string, unknown>),
    ...(identity.name ? { name: identity.name, short_name: identity.name } : {}),
    ...(identity.icons
      ? {
          icons: identity.icons.map(({ url, sizes, type, purpose }) => ({
            src: url,
            sizes,
            type,
            ...(purpose ? { purpose } : {}),
          })),
        }
      : {}),
  })
}

const escapeAttribute = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** `html` with the quoted attribute of `pattern` set to `value`, which the replacer keeps out of a `$` pattern. */
const setAttribute = (html: string, pattern: RegExp, value: string) =>
  html.replace(pattern, (_match, before: string) => `${before}${value}"`)

/** The page with the project's home-screen title and icon links; its browser tab title stays `Ultimate`. */
export function pageOf(html: string, identity: AppIdentity) {
  const { name, pageIcons } = identity
  let page = html
  if (name)
    page = setAttribute(
      page,
      /(<meta name="apple-mobile-web-app-title" content=")[^"]*"/,
      escapeAttribute(name),
    )
  if (pageIcons)
    page = setAttribute(
      page,
      /(<link rel="apple-touch-icon" href=")[^"]*"/,
      pageIcons.appleTouch.url,
    ).replace(
      /<link rel="icon" href="[^"]*" type="[^"]*"/,
      `<link rel="icon" href="${pageIcons.favicon.url}" type="${pageIcons.favicon.type}"`,
    )
  return page
}
