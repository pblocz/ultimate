import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { defineExtension, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { NoticeEvent, StartedEvent } from '@ultimate/shared/events.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { RunFailed } from '@ultimate/ext/watchdog/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { addItem, failureItem, noticeItem, Open } from './open.ts'
import { DismissAll, DismissItem } from './refs.ts'

export const actions = {
  /** Dismiss one open item: a notice or a failed run the user has seen the last of. */
  dismiss: implementAction(DismissItem, async (args, { host }) => {
    const key = (args as { key?: unknown } | null)?.key
    if (typeof key !== 'string' || !key) throw new Error('Expected { key }')
    await host.harness().commit(async (tx) => {
      const doc = await tx.doc(Open, ROOT_CONVERSATION_ID)
      doc.items = doc.items.filter((item) => item.key !== key)
    }, context)
    return null
  }),
  /**
   * Dismiss the notices and failed runs the user sees at once; the questions and the provided rows are not the Inbox's to
   * close, and an item raised after the list was read stays.
   */
  dismissAll: implementAction(DismissAll, async (args, { host }) => {
    const keys = (args as { keys?: unknown } | null)?.keys
    if (!Array.isArray(keys) || keys.some((key) => typeof key !== 'string' || !key))
      throw new Error('Expected { keys }')
    const wanted = new Set(keys)
    await host.harness().commit(async (tx) => {
      const doc = await tx.doc(Open, ROOT_CONVERSATION_ID)
      doc.items = doc.items.filter((item) => !wanted.has(item.key))
    }, context)
    return null
  }),
}

export const docs = [Open]

/**
 * The Inbox's server items: every server notice and every reported failed run becomes one item here until the user
 * dismisses it. The reactor reads the log from this run's start, so a fresh Inbox lists the notices the extensions
 * raised while they loaded and none that the project recorded before.
 */
export default function inbox(host: ExtensionHost) {
  host.react(
    'items',
    [NoticeEvent, RunFailed],
    async (tx, event) => {
      const doc = await tx.doc(Open, ROOT_CONVERSATION_ID)
      if (NoticeEvent.is(event)) doc.items = addItem(doc.items, noticeItem(event))
      else if (RunFailed.is(event)) doc.items = addItem(doc.items, failureItem(event))
    },
    { from: { after: StartedEvent } },
  )
  return defineExtension({ name: 'inbox' })
}
