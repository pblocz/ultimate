/** The Inbox's points for other extensions' browser code. */
import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'

/** A row another extension adds to the Inbox list, with the pane the reading column shows for it. */
export type ProvidedItem = {
  /** Its key, unique among every provided row the Inbox lists, not only its own provider's: the row keys by it. */
  key: string
  /** Epoch ms it waits from: the list shows the oldest row first. */
  at: number
  /** The conversation it belongs to, drawn as the row's chip; none for a project-wide row. */
  conversation?: number
  /** Its tag in the row's right slot, as `question` and `notice` are the Inbox's own. */
  tag: string
  /** Its title, in the row and in the reading pane. */
  title: string
  /** One line under the title in the row. */
  gist?: string
  /** What the reading pane shows under the title: the provider's own component and its buttons. */
  pane: ReactNode
}

/**
 * Rows other extensions add to the Inbox, beside the open questions, notices and failed runs: one list, oldest first.
 * Every provider's rows appear, in discovery order.
 */
export const ProvidedItems = definePoint<null, readonly ProvidedItem[]>('inbox.items')
