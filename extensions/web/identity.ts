/**
 * The project's own name and icon for the installed app, from `app.name` and `app.icon` in its `.ultimate/settings.json`
 * (`projectSettings()`, so only once the project is chosen). `bundle.ts` serves the manifest, the icon and the page
 * through these; a setting that is unset or unusable keeps the stock one.
 */
import { readFile } from 'node:fs/promises'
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

/** The PNG's width and height, from its IHDR chunk; undefined when it is no PNG. */
function pngSize(data: Buffer) {
  if (data.length < 24 || data.toString('latin1', 1, 4) !== 'PNG') return undefined
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

/**
 * The PNG at `file`, relative to the project, or undefined when it is missing, no PNG, or outside the project: the
 * extension publishes no file from anywhere on disk.
 */
async function readIcon(projectRoot: string, file: string) {
  const path = resolve(projectRoot, file)
  const inside = relative(projectRoot, path)
  // Reading a folder, the project root included, fails like a missing file.
  if (inside.startsWith('..') || isAbsolute(inside)) return undefined
  // A missing or unreadable icon keeps the stock icons.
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

/** The page with the project's home-screen title and icon links; its browser tab title stays `Ultimate`. */
export function pageOf(html: string, identity: AppIdentity) {
  let page = html
  if (identity.name)
    page = page.replace(
      /(<meta name="apple-mobile-web-app-title" content=")[^"]*"/,
      `$1${escapeAttribute(identity.name)}"`,
    )
  if (identity.icon) {
    const { url, type } = identity.icon
    page = page
      .replace(/(<link rel="apple-touch-icon" href=")[^"]*"/, `$1${url}"`)
      .replace(
        /<link rel="icon" href="[^"]*" type="[^"]*"/,
        `<link rel="icon" href="${url}" type="${type}"`,
      )
  }
  return page
}
