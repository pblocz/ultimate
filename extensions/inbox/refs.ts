/**
 * Inbox in the browser: the document that holds the notices and failed runs a server reported, and the action that
 * dismisses one. The open questions stay in the Messages log. Browser-safe.
 */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'

/** A notice the host or an extension raised: one open item until the user dismisses it. */
export type NoticeItem = {
  /** `notice:<event>`: unique across kinds, since a notice's id and a message's id can be equal. */
  key: string
  kind: 'notice'
  /** Epoch ms when the server raised it. */
  at: number
  /** The extension that raised it, `core` for the host's own. */
  extension: string
  /** Its text, at most 300 characters. */
  text: string
  /** A short digest of the whole text: two notices that share their first 300 characters stay two items. */
  digest: string
}

/** A run that watchdog reported as failed: one open item until the user dismisses it. */
export type FailureItem = {
  /** `failure:<event>`. */
  key: string
  kind: 'failure'
  /** Epoch ms when the run failed. */
  at: number
  /** The failed run's conversation. */
  conversation: number
  /** The branch's title and `failed`, at most 300 characters. */
  text: string
  /** The error that ended the run, at most 300 characters. */
  error: string
}

export type InboxItem = NoticeItem | FailureItem

/** The server items on conversation 1, oldest first: what the user has not dismissed yet. */
export const OpenItems = docRef<{ items: InboxItem[] }>('inbox.open')

/**
 * `{ key }` → `null`: dismiss the open item with that key. An item another surface dismisses first is not an error.
 */
export const DismissItem = actionRef<{ key: string }, null>('inbox', 'dismiss')

/**
 * `{ keys }` → `null`: dismiss the open notices and failed runs with those keys at once, and only those. The questions
 * keep their own cards.
 */
export const DismissAll = actionRef<{ keys: string[] }, null>('inbox', 'dismissAll')
