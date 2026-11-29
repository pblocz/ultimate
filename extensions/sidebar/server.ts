import { defineExtension } from '@earendil-works/pi-durable'
import type { JsonObject } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { configuredRecent, DEFAULT_RECENT, validRecent } from './chats.ts'
import { ConfigAction } from './refs.ts'

export const reloadOnSettings = true

type SidebarHost = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice'>

const reported = new Set<string>()

/** The effective recent conversations count: project settings over user settings, else `DEFAULT_RECENT` (5). */
export async function recentLimit(host: SidebarHost): Promise<number> {
  // Invalid settings JSON is reported where settings load; here it counts as unset.
  const user: JsonObject = await readSettings(userSettingsPath(host.userHome)).catch(
    (): JsonObject => ({}),
  )
  const project = await host.projectSettings()
  const projectValue = configuredRecent(project)
  const value = projectValue !== undefined ? projectValue : configuredRecent(user)
  if (value === undefined) return DEFAULT_RECENT
  if (validRecent(value)) return value
  const message = `Invalid sidebar recentConversations ${JSON.stringify(value)}: expected a non-negative integer; using ${DEFAULT_RECENT}`
  if (!reported.has(message)) {
    reported.add(message)
    host.notice(message)
  }
  return DEFAULT_RECENT
}

export const actions = {
  /** No arguments → `{ recent }`, the maximum number of recent ordinary conversations shown above the fold. */
  config: implementAction(ConfigAction, async (_args, { host }) => ({
    recent: await recentLimit(host),
  })),
}

export default defineExtension({ name: 'sidebar' })
