import { defineExtension } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readLayeredSetting } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { configuredRecent, DEFAULT_RECENT, validRecent } from './chats.ts'
import { ConfigAction } from './refs.ts'

export const reloadOnSettings = true

type SidebarHost = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice' | 'resource'>

/** The effective recent conversations count: project settings over user settings, else `DEFAULT_RECENT` (5). */
export async function recentLimit(host: SidebarHost): Promise<number> {
  const setting = await readLayeredSetting<number>(host, 'sidebar.recentConversations', {
    read: configuredRecent,
    parse: (raw) =>
      validRecent(raw)
        ? { ok: true, value: raw }
        : { ok: false, reason: 'expected a non-negative integer' },
  })
  return setting.value ?? DEFAULT_RECENT
}

export const actions = {
  /** No arguments → `{ recent }`, the maximum number of recent ordinary conversations shown above the fold. */
  config: implementAction(ConfigAction, async (_args, { host }) => ({
    recent: await recentLimit(host),
  })),
}

export default defineExtension({ name: 'sidebar' })
