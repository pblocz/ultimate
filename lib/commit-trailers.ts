import type { ExtensionHost } from '../server/extensions.ts'
import { readLayeredSetting } from './settings.ts'

type Host = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice' | 'resource'>

/**
 * Whether Ultimate adds the `Ultimate-Conversation` trailer to commits it makes: on unless the trusted project's
 * `.ultimate/settings.json` or `~/.ultimate/settings.json` sets `commitTrailers` to `false`. The project value wins.
 * A value that is not a boolean is unset in its layer, falls through to the other layer, and reports one notice. A
 * missing or invalid settings file counts as unset. Files are read on each call, so a change applies to the next call
 * without a restart.
 */
export async function commitTrailers(host: Host): Promise<boolean> {
  const setting = await readLayeredSetting(host, 'commitTrailers', {
    read: (settings) =>
      Object.hasOwn(settings, 'commitTrailers') ? settings.commitTrailers : undefined,
    parse: (raw) =>
      typeof raw === 'boolean'
        ? { ok: true, value: raw }
        : { ok: false, reason: 'expected true or false' },
  })
  return setting.value ?? true
}
