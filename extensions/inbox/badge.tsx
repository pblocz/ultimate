/** The Inbox's count as the installed app's icon badge. */
import { useEffect } from 'react'
import { AllProvided, useDocOf } from '@/sdk'
import { MessagesDoc } from '@ultimate/ext/messages/ui.tsx'
import { rows, showOnAppIcon } from './items.tsx'
import { OpenItems } from './refs.ts'
import { ProvidedItems } from './ui.tsx'
import type { ProvidedItem } from './ui.tsx'

/** The badge's count is the sidebar row's: the open questions, the notices, the failed runs and every provided row. */
function Count({ provided }: { provided: readonly ProvidedItem[] }) {
  const log = useDocOf(1, MessagesDoc)
  const open = useDocOf(1, OpenItems)
  // Nothing until both documents arrive, so a page load does not blank a count another window set, and an alert that
  // loads after the messages is counted.
  const count =
    log === undefined || log === null || open === undefined || open === null
      ? undefined
      : rows(log.messages, open.items, provided).length
  useEffect(() => showOnAppIcon(count, navigator), [count])
  return null
}

/**
 * The Inbox's count on the installed app's icon, on every surface: `App.tsx` draws the `overlay` slot beside all of
 * them, so the badge follows the rows wherever the user is.
 */
export function AppBadge() {
  return (
    <AllProvided input={null} point={ProvidedItems}>
      {(isolated) => <Count provided={isolated.flat()} />}
    </AllProvided>
  )
}
