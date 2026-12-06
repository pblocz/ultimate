/**
 * The project's `folders` setting: the folders outside the project that a branch can name, and the settings of a
 * repository other than the project's. Each key is a folder: relative to the project root, absolute, or `~/`. Each
 * entry holds only `isolates` and `lander`, with the shapes of the project's own keys; `{}` names a folder with no
 * setup, no checks and no push. The project's settings guide every branch: a folder's own `.ultimate/` is never read.
 */
import { realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'

const keys = ['isolates', 'lander']

/** `path` resolved against `root`, with a leading `~/` expanded. */
export const resolveFolder = (root: string, path: string) =>
  path === '~' || path.startsWith('~/') ? join(homedir(), path.slice(1)) : resolve(root, path)

/** Whether `path` is `folder` or inside it; both are real paths. */
export function isWithin(folder: string, path: string) {
  const below = relative(folder, path)
  return !(below === '..' || below.startsWith(`..${sep}`) || isAbsolute(below))
}

/** The `folders` entries of the project's `settings`, keyed by real path; a listed folder that does not exist is left out. */
export async function readFolders(settings: JsonObject, projectRoot: string) {
  const folders = settings.folders
  if (folders === undefined) return new Map<string, JsonObject>()
  if (!folders || typeof folders !== 'object' || Array.isArray(folders))
    throw new Error('folders must map folders to their settings')
  const entries = new Map<string, JsonObject>()
  for (const [key, entry] of Object.entries(folders)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry))
      throw new Error(`folders.${key} must be an object`)
    const other = Object.keys(entry).find((name) => !keys.includes(name))
    if (other) throw new Error(`folders.${key} may hold only isolates and lander, not ${other}`)
    const path = await realpath(resolveFolder(projectRoot, key)).catch(
      // A listed folder that is gone allows nothing, as if it were not listed.
      () => undefined,
    )
    if (path) entries.set(path, entry)
  }
  return entries
}

/** The project's `settings` with `isolates` and `lander` taken from a `folders` entry instead. */
export function withFolder(settings: JsonObject, entry: JsonObject): JsonObject {
  const rest = { ...settings }
  for (const key of keys) delete rest[key]
  return { ...rest, ...entry }
}
