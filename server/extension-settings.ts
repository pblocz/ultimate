/** The enable and disable lists of the settings files, for the extension manager (`extensions.ts`) only. */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { updateSettings } from '../lib/settings.ts'
import { createProjectAccess } from './project-setup.ts'
import type { ProjectAccess } from './project-setup.ts'

export function extensionSettingsFiles(projectRoot: string, userHome = homedir()) {
  return [join(userHome, '.ultimate/settings.json'), join(projectRoot, '.ultimate/settings.json')]
}

/** One `packages` entry of a settings file: a source, and optionally the extension folders to take from it. */
export type PackageSetting = {
  source: string
  /** Patterns that narrow the package's extension folders; absent takes all of them. */
  extensions?: string[]
  scope: 'user' | 'project'
  /** The folder of the settings file: a relative local source resolves from it. */
  base: string
}

/** The `packages` list of settings `value` at `path`; throws for a malformed one. */
function packageList(value: unknown, path: string, scope: PackageSetting['scope']) {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('packages must be an array')
  return value.map((entry: unknown, index): PackageSetting => {
    const base = dirname(path)
    if (typeof entry === 'string' && entry.trim()) return { source: entry.trim(), scope, base }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry))
      throw new Error(`packages[${index}] must be a source or an object with source`)
    const { source, extensions, ...rest } = entry as Record<string, unknown>
    const unknown = Object.keys(rest)[0]
    if (unknown !== undefined) throw new Error(`packages[${index}]: unknown field ${unknown}`)
    if (typeof source !== 'string' || !source.trim())
      throw new Error(`packages[${index}].source must be a nonempty string`)
    if (
      extensions !== undefined &&
      (!Array.isArray(extensions) || extensions.some((item) => typeof item !== 'string'))
    )
      throw new Error(`packages[${index}].extensions must be an array of patterns`)
    return {
      source: source.trim(),
      ...(extensions ? { extensions: extensions as string[] } : {}),
      scope,
      base,
    }
  })
}

const validLayers = new Map<string, { choices: Map<string, boolean>; packages: PackageSetting[] }>()

export async function extensionSettings(
  projectRoot: string,
  userHome?: string,
  projectAccess: ProjectAccess = createProjectAccess(projectRoot, userHome),
) {
  const overrides = new Map<string, boolean>()
  const layers = new Map<string, 'user' | 'project'>()
  /** The `packages` entries, user ones first. */
  const packages: PackageSetting[] = []
  const contents: (string | null)[] = []
  const notices: string[] = []
  for (const [index, path] of extensionSettingsFiles(projectRoot, userHome).entries()) {
    if (index === 1 && !projectAccess.trusted()) {
      contents.push(null)
      continue
    }
    let content: string | null = null
    try {
      content = await readFile(path, 'utf8')
      const settings = JSON.parse(content)
      if (!settings || typeof settings !== 'object' || Array.isArray(settings))
        throw new Error('Settings must be a JSON object')
      if (
        settings.extensions !== undefined &&
        (!settings.extensions ||
          typeof settings.extensions !== 'object' ||
          Array.isArray(settings.extensions))
      )
        throw new Error('extensions must be an object')
      const layer = new Map<string, boolean>()
      for (const [key, enabled] of [
        ['enable', true],
        ['disable', false],
      ] as const) {
        const names = settings.extensions?.[key]
        if (names === undefined) continue
        if (!Array.isArray(names) || names.some((name) => typeof name !== 'string'))
          throw new Error(`extensions.${key} must be an array of names`)
        for (const name of names) layer.set(name, enabled)
      }
      validLayers.set(path, {
        choices: layer,
        packages: packageList(settings.packages, path, index === 0 ? 'user' : 'project'),
      })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') validLayers.delete(path)
      else notices.push(`${path}: ${String(error)}`)
    }
    const valid = validLayers.get(path)
    for (const [name, enabled] of valid?.choices ?? []) {
      overrides.set(name, enabled)
      layers.set(name, index === 0 ? 'user' : 'project')
    }
    packages.push(...(valid?.packages ?? []))
    contents.push(content)
  }
  return { overrides, layers, contents, notices, packages }
}

/** The `extensions` object of settings `value`, with its lists checked; throws for a malformed one. */
function lists(value: JsonObject) {
  const extensions = value.extensions ?? {}
  if (typeof extensions !== 'object' || Array.isArray(extensions))
    throw new Error('extensions must be a JSON object')
  for (const key of ['enable', 'disable']) {
    const names = extensions[key]
    if (
      names !== undefined &&
      (!Array.isArray(names) || names.some((name) => typeof name !== 'string'))
    )
      throw new Error(`extensions.${key} must be an array of names`)
  }
  value.extensions = extensions
  return extensions
}

/**
 * In one write of the settings file at `path`, put each name of `changes` in `extensions.enable` (true) or
 * `extensions.disable` (false) and take it out of the other list. Throws, writing nothing, for an empty name, a
 * value that is no boolean, or malformed lists.
 */
export async function writeExtensionChoices(
  path: string,
  changes: Readonly<Record<string, boolean>>,
) {
  if (
    Object.entries(changes).some(([name, enabled]) => !name.trim() || typeof enabled !== 'boolean')
  )
    throw new Error('Expected extension names mapped to booleans')
  await updateSettings(path, (value) => {
    const extensions = lists(value)
    for (const [name, enabled] of Object.entries(changes)) {
      const key = enabled ? 'enable' : 'disable'
      const opposite = enabled ? 'disable' : 'enable'
      extensions[key] = [...new Set([...((extensions[key] as string[]) ?? []), name])]
      if (extensions[opposite] !== undefined)
        extensions[opposite] = (extensions[opposite] as string[]).filter((entry) => entry !== name)
    }
  })
}
