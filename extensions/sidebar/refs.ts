/** Sidebar configuration in the browser: how many recent ordinary conversations show above the folded Conversations section. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** The effective sidebar configuration from project and user settings. */
export type SidebarConfig = { recent: number }

/** No arguments → `{ recent }`, the maximum number of recent ordinary conversations shown above the fold. */
export const ConfigAction = actionRef<null, SidebarConfig>('sidebar', 'config')
