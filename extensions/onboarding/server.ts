import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineExtension } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { writeJson } from '@ultimate/lib/json-file.ts'
import { readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionAction } from '@ultimate/server/actions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { FirstRunDoneAction, StatusAction } from './refs.ts'

const marker = (userHome: string) => join(userHome, '.ultimate/onboarding.json')

/** The choices only the user makes; an agent's call to one of them is refused (server/extensions.ts). */
export const userActions = ['firstRunDone']

export const actions: Record<string, ExtensionAction> = {
  status: implementAction(StatusAction, async (_args, { host }) => {
    // `"onboarding": false` in the user's settings: an experienced machine skips the first run.
    const off = (await readSettings(userSettingsPath(host.userHome))).onboarding === false
    return { firstRun: !off && !existsSync(marker(host.userHome)), off }
  }),
  firstRunDone: implementAction(FirstRunDoneAction, async (_args, { host }) => {
    await writeJson(marker(host.userHome), { firstRunDone: true })
    return { firstRun: false }
  }),
}

/** The first run: no tool, and nothing that starts an agent. */
export default function onboarding(_host: ExtensionHost) {
  return defineExtension({ name: 'onboarding' })
}
