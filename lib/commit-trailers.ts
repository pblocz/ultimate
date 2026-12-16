import type { JsonObject } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '../server/extensions.ts'
import { readSettings, userSettingsPath } from './settings.ts'

const KEY = 'commitTrailers'

type Host = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice' | 'resource'>

/** The `commitTrailers` value of one settings layer, or undefined when the layer leaves it unset or invalid. */
function layerOf(
  settings: JsonObject,
  layer: string,
  host: Host,
  reported: Set<string>,
): boolean | undefined {
  if (!Object.hasOwn(settings, KEY)) return undefined
  const value = settings[KEY]
  if (typeof value === 'boolean') return value
  const message = `commitTrailers in the ${layer} settings must be true or false; ignoring it`
  if (!reported.has(message)) {
    reported.add(message)
    host.notice(message)
  }
  return undefined
}

/**
 * Whether Ultimate adds the `Ultimate-Conversation` trailer to commits it makes: on unless the trusted project's
 * `.ultimate/settings.json` or `~/.ultimate/settings.json` sets `commitTrailers` to `false`. The project value wins.
 * A value that is not a boolean is unset in its layer, falls through to the other layer, and reports one notice. A
 * missing or invalid settings file counts as unset. Files are read on each call, so a change applies to the next call
 * without a restart.
 */
export async function commitTrailers(host: Host): Promise<boolean> {
  const reported = host.resource('commitTrailers.reported', () => new Set<string>())
  const project = layerOf(await host.projectSettings(), 'project', host, reported)
  if (project !== undefined) return project
  // A missing or invalid settings file counts as unset: it must never fail a bash call or a landing.
  const user = await readSettings(userSettingsPath(host.userHome)).catch(
    (): JsonObject => ({}),
  )
  return layerOf(user, 'user', host, reported) ?? true
}
