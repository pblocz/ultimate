/**
 * The project's own name and icon for the installed app, from `app.name` and `app.icon` in its `.ultimate/settings.json`
 * (`projectSettings()`, so only once the project is chosen). `bundle.ts` serves the manifest, the icon and the page
 * through these; a setting that is unset or unusable keeps the stock one.
 */
import { constants } from 'node:fs'
import type { Stats } from 'node:fs'
import { open, readlink, realpath, stat } from 'node:fs/promises'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'

/** Where the project's own icon is served, as the manifest and the page point at it. */
export const iconUrl = '/app-icon.png'

/** Whether the project's identity is part of the response to `path`: its manifest, its icon, and the app of every route. */
export const carriesIdentity = (path: string) =>
  path === '/manifest.webmanifest' || path === iconUrl || path === '/index.html' || !extname(path)

/** The project's icon, ready to serve: its bytes, and the size the manifest lists it at. */
export interface AppIcon {
  url: string
  type: 'image/png'
  sizes: string
  bytes: Buffer
}

/** What the installed app takes from the project: each part absent when its setting is unset or unusable. */
export interface AppIdentity {
  name?: string
  icon?: AppIcon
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
  let image = false
  for (let at = 8; at + 12 <= data.length; at += data.readUInt32BE(at) + 12) {
    const length = data.readUInt32BE(at)
    // Cut inside a chunk, or a last chunk without the IEND that ends a PNG.
    if (at + length + 12 > data.length) return undefined
    const type = data.toString('latin1', at + 4, at + 8)
    if (type === 'IHDR') {
      if (length !== 13) return undefined
      size = { width: data.readUInt32BE(at + 8), height: data.readUInt32BE(at + 12) }
    } else if (type === 'IDAT') {
      if (length > 0) image = true
    } else if (type === 'IEND') {
      // The IEND chunk ends the file: a chunk after it, or the space its own bytes would need, is no whole PNG.
      if (at + 12 !== data.length) return undefined
      return size && image ? size : undefined
    }
  }
  return undefined
}

/**
 * The path of the open file, as the kernel names it, in its own bytes: `/proc/self/fd` on Linux, `/dev/fd` elsewhere.
 * Comparing bytes, not text, keeps two names apart that decode alike. Undefined where the platform publishes neither.
 */
async function openedPath(fd: number) {
  for (const link of [`/proc/self/fd/${fd}`, `/dev/fd/${fd}`]) {
    // The other platform's link does not exist.
    const found = await readlink(link, { encoding: 'buffer' }).catch(() => undefined)
    if (found) return found
  }
  return undefined
}

/** Whether `file`, as the kernel names a path, sits under `root`, byte for byte. */
const under = (root: Buffer, file: Buffer) =>
  file.length > root.length &&
  file.subarray(0, root.length).equals(root) &&
  file[root.length] === sep.charCodeAt(0)

/**
 * Whether the open file sits inside `root`: by the kernel's own path for its descriptor when the platform publishes
 * one, else by the canonical path still naming the file, its device and its inode. No platform path means the weakest
 * check a local writer who controls the project folder could win; the icon path comes from that folder's own settings.
 */
async function unswapped(
  path: string,
  opened: Stats | undefined,
  root: string,
  actual: Buffer | undefined,
) {
  if (actual) return under(Buffer.from(root), actual)
  // No kernel path: the canonical path must still name the file that was opened.
  // Gone since the open: nothing names what is open here.
  const named = await stat(path).catch(() => undefined)
  // And the same when the path itself no longer resolves.
  const again = await realpath(path).catch(() => undefined)
  return (
    again === path &&
    opened !== undefined &&
    named !== undefined &&
    named.ino === opened.ino &&
    named.dev === opened.dev
  )
}

/**
 * The PNG at `file`, relative to the project, or undefined when it is missing, no PNG, or outside the project: the
 * extension publishes no file from anywhere on disk, and a link does not reach outside it either.
 */
async function readIcon(projectRoot: string, file: string) {
  const root = await realpath(projectRoot)
  // A missing icon, a link that leads nowhere, and a folder: each keeps the stock icons.
  const path = await realpath(resolve(projectRoot, file)).catch(() => undefined)
  if (!path) return undefined
  const inside = relative(root, path)
  if (inside.startsWith('..') || isAbsolute(inside)) return undefined
  // The canonical path, opened without following a link.
  const icon = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW).catch(() => undefined)
  if (!icon) return undefined
  try {
    // A file whose metadata cannot be read is no icon either: the stock icons stay.
    const opened = await icon.stat().catch(() => undefined)
    // Where the kernel says the open file is, not where its path now leads: a directory swapped for a link shows.
    const actual = await openedPath(icon.fd)
    if (!opened?.isFile() || !(await unswapped(path, opened, root, actual))) return undefined
    // A read that fails leaves the stock icons too.
    const bytes = await icon.readFile().catch(() => undefined)
    const size = bytes && pngSize(bytes)
    return size && { bytes, size }
  } finally {
    await icon.close()
  }
}

/** The project's `app` settings applied to the installed app, over the settings `projectSettings()` returns. */
export async function appIdentity(projectRoot: string, settings: JsonObject): Promise<AppIdentity> {
  const app = settings.app as { name?: unknown; icon?: unknown } | undefined
  const name = typeof app?.name === 'string' ? app.name.trim() : undefined
  const path = typeof app?.icon === 'string' ? app.icon.trim() : undefined
  const icon = path ? await readIcon(projectRoot, path) : undefined
  return {
    ...(name ? { name } : {}),
    ...(icon
      ? {
          icon: {
            url: iconUrl,
            type: 'image/png',
            sizes: `${icon.size.width}x${icon.size.height}`,
            bytes: icon.bytes,
          },
        }
      : {}),
  }
}

/** The bundle's manifest with the project's name and icon; the stock manifest when it sets neither. */
export function manifestOf(stock: string, identity: AppIdentity) {
  return JSON.stringify({
    ...(JSON.parse(stock) as Record<string, unknown>),
    ...(identity.name ? { name: identity.name, short_name: identity.name } : {}),
    ...(identity.icon
      ? {
          icons: [{ src: identity.icon.url, sizes: identity.icon.sizes, type: identity.icon.type }],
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
  const { name, icon } = identity
  let page = html
  if (name)
    page = setAttribute(
      page,
      /(<meta name="apple-mobile-web-app-title" content=")[^"]*"/,
      escapeAttribute(name),
    )
  if (icon)
    page = setAttribute(page, /(<link rel="apple-touch-icon" href=")[^"]*"/, icon.url).replace(
      /<link rel="icon" href="[^"]*" type="[^"]*"/,
      `<link rel="icon" href="${icon.url}" type="${icon.type}"`,
    )
  return page
}
