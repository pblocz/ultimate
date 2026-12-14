/** The Inbox's count as the installed app's icon badge. */
import { useEffect } from 'react'
import { useDocOf } from '@/sdk'
import { MessagesDoc } from '@ultimate/ext/messages/ui.tsx'
import { showOnAppIcon } from './items.tsx'

/**
 * The Inbox's count on the installed app's icon, on every surface: `App.tsx` draws the `overlay` slot beside all of
 * them, so the badge follows the messages wherever the user is.
 */
export function AppBadge() {
  const log = useDocOf(1, MessagesDoc)
  useEffect(() => showOnAppIcon(log?.messages, navigator), [log])
  return null
}
