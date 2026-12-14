/** The Inbox's server items: the document that holds them and the rules that keep it small and free of repeats. */
import { createHash } from 'node:crypto'
import { defineDoc } from '@earendil-works/pi-durable'
import { NoticeEvent } from '@ultimate/shared/events.ts'
import type { EventData, EventRecord } from '@ultimate/shared/events.ts'
import { RunFailed } from '@ultimate/ext/watchdog/api.ts'
import { OpenItems } from './refs.ts'
import type { InboxItem } from './refs.ts'

/** How much of a notice or an error an item keeps; the log and the transcript keep the whole text. */
export const KEEP = 300
/** How many open items the document holds: it is copied to every page, so a chatty extension cannot grow it. */
export const LIMIT = 200

/** The notices and failed runs the user has not dismissed, oldest first, on conversation 1. */
export const Open = defineDoc<{ items: InboxItem[] }>({
  kind: OpenItems.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ items: [] }),
})

const kept = (text: string) => text.slice(0, KEEP)
/** What tells two notices apart: the whole text, which the item keeps only in part. */
const digest = (text: string) => createHash('sha256').update(text).digest('base64url').slice(0, 16)

/** One notice as an item, named by the event that reported it. */
export const noticeItem = (event: EventRecord<EventData<typeof NoticeEvent>>): InboxItem => ({
  key: `notice:${event.id}`,
  kind: 'notice',
  at: Date.parse(event.at),
  extension: event.data.extension,
  text: kept(event.data.message),
  digest: digest(event.data.message),
})

/** One reported failed run as an item, named by the event that reported it. */
export const failureItem = (event: EventRecord<EventData<typeof RunFailed>>): InboxItem => ({
  key: `failure:${event.id}`,
  kind: 'failure',
  at: event.data.at,
  conversation: event.data.conversation,
  text: kept(`${event.data.title} failed`),
  error: kept(event.data.error),
})

/**
 * Add `item` to `items`, oldest first: a notice whose whole text is already open adds nothing, since one condition
 * reported twice is one thing to read. The document keeps at most `LIMIT` items and drops the oldest notice first, then
 * the oldest item: repeated notices must not push the questions and failures the user still has to act on out of it.
 */
export function addItem(items: InboxItem[], item: InboxItem) {
  if (
    item.kind === 'notice' &&
    items.some((open) => open.kind === 'notice' && open.digest === item.digest)
  )
    return items
  items.push(item)
  items.sort((a, b) => a.at - b.at)
  while (items.length > LIMIT) {
    const oldest = items.findIndex((open) => open.kind === 'notice')
    items.splice(oldest < 0 ? 0 : oldest, 1)
  }
  return items
}
