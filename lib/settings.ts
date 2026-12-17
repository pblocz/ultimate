import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '../server/extensions.ts'
import { readJson, updateJson } from './json-file.ts'

/** This machine's settings file, `~/.ultimate/settings.json`. */
export const userSettingsPath = (userHome: string) => join(userHome, '.ultimate/settings.json')

/** A settings file's JSON object; a missing file is empty. */
export async function readSettings(path: string): Promise<JsonObject> {
  const value = await readJson<unknown>(path, {})
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Settings must be a JSON object')
  return value as JsonObject
}

/** Read, change and save a settings file, one change at a time per path, preserving other keys. */
export const updateSettings = (path: string, modify: (value: JsonObject) => void) =>
  updateJson(path, readSettings, modify)

export type SettingsLayer = 'project' | 'user'

/** One layer's value, accepted or rejected: `{ ok: false, reason }` says what the key expects. */
export type SettingParse<T> = (
  raw: unknown,
) => { ok: true; value: T } | { ok: false; reason: string }

/** A value a settings layer set that the key's parse function rejected. */
export type RejectedSetting = { source: SettingsLayer; raw: unknown; reason: string }

/** A key read from the project layer and then the user layer. */
export type LayeredSetting<T> =
  | { value: T; source: SettingsLayer; rejected?: RejectedSetting }
  | { value?: undefined; source?: SettingsLayer; rejected?: RejectedSetting }

type LayeredHost = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice' | 'resource'>

/**
 * Read a key that both the user's settings file and the trusted project's settings file can set, with the project
 * value over the user value. A value that `parse` rejects counts as unset in its layer, reports one notice for its
 * layer and value while the server runs, and falls through to the other layer. With `stopAtRejected`, a rejected
 * value stops at its layer and the user value does not apply. `quiet` reports no notice.
 */
export async function readLayeredSetting<T>(
  host: LayeredHost,
  key: string,
  options: {
    /** The raw value of the key in one settings layer; undefined when that layer does not set it. */
    read: (settings: JsonObject) => unknown
    parse: SettingParse<T>
    stopAtRejected?: boolean
    quiet?: boolean
  },
): Promise<LayeredSetting<T>> {
  const reported = host.resource('settings.reported', () => new Set<string>())
  const layer = (
    settings: JsonObject,
    source: SettingsLayer,
  ):
    | undefined
    | { status: 'valid'; value: T }
    | { status: 'rejected'; raw: unknown; reason: string } => {
    const raw = options.read(settings)
    if (raw === undefined) return undefined
    const parsed = options.parse(raw)
    if (parsed.ok) return { status: 'valid', value: parsed.value }
    if (!options.quiet) {
      const message = `Invalid ${key} ${JSON.stringify(raw)} in ${source} settings: ${parsed.reason}; ignoring it`
      if (!reported.has(message)) {
        reported.add(message)
        host.notice(message)
      }
    }
    return { status: 'rejected', raw, reason: parsed.reason }
  }
  const rejectedOf = (
    status: { raw: unknown; reason: string },
    source: SettingsLayer,
  ): RejectedSetting => ({ source, raw: status.raw, reason: status.reason })

  const project = layer(await host.projectSettings(), 'project')
  if (project?.status === 'valid') return { value: project.value, source: 'project' }
  if (project?.status === 'rejected' && options.stopAtRejected)
    return { source: 'project', rejected: rejectedOf(project, 'project') }

  // A missing or invalid settings file counts as unset: it must never fail a caller's read or a landing.
  const userSettings = await readSettings(userSettingsPath(host.userHome)).catch(
    (): JsonObject => ({}),
  )
  const user = layer(userSettings, 'user')
  if (user?.status === 'valid')
    return {
      value: user.value,
      source: 'user',
      ...(project?.status === 'rejected' ? { rejected: rejectedOf(project, 'project') } : {}),
    }
  if (user?.status === 'rejected') return { source: 'user', rejected: rejectedOf(user, 'user') }
  if (project?.status === 'rejected')
    return { source: 'project', rejected: rejectedOf(project, 'project') }
  return {}
}
