/**
 * The project's own name and icon for the installed app, from `app.name` and `app.icon` in its `.ultimate/settings.json`
 * (`projectSettings()`, so only once the project is chosen). `bundle.ts` serves the manifest, the icon and the page
 * through these; a setting that is unset or unusable keeps the stock one.
 */
import { readFile, realpath } from 'node:fs/promises'
import { extname, isAbsolute, relative, resolve } from 'node:path'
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

/**
 * The PNG's width and height, from its IHDR chunk; undefined when it is no PNG: a signature, then the IHDR chunk's
 * type and its two 32-bit sizes, need 24 bytes of header before the chunk's data.
 */
function pngSize(data: Buffer) {
  if (data.length < 24 || data.toString('latin1', 1, 4) !== 'PNG') return undefined
  if (data.toString('latin1', 12, 16) !== 'IHDR') return undefined
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

/**
 * The PNG at `file`, relative to the project, or undefined when it is missing, no PNG, or outside the project: the
 * extension publishes no file from anywhere on disk, and a link does not reach outside it either.
 */
async function readIcon(projectRoot: string, file: string) {
  const root = await realpath(projectRoot)
  // A missing or unreadable icon, a link that leads nowhere, and a folder: each keeps the stock icons.
  const path = await realpath(resolve(projectRoot, file)).catch(() => undefined)
  if (!path) return undefined
  const inside = relative(root, path)
  if (inside.startsWith('..') || isAbsolute(inside)) return undefined
  // Gone or unreadable since the link check: the stock icons stay.
  const bytes = await readFile(path).catch(() => undefined)
  const size = bytes && pngSize(bytes)
  return size && { bytes, size }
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
