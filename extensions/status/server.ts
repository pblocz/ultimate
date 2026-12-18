/** Status: one compact read-only summary of this Ultimate, each field from the extension that owns it. */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { defineExtension } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import { WatchdogApi } from '@ultimate/ext/watchdog/api.ts'
import { StatusAction } from './refs.ts'
import type { Status } from './refs.ts'

const DAY = 24 * 60 * 60_000

export async function status(host: ExtensionHost, since: number, now: number): Promise<Status> {
  const watchdog = host.want(WatchdogApi)
  const [failures, open] = await Promise.all([
    watchdog?.failures(since),
    host.need(MessagesApi).openQuestions(context),
  ])
  const first = open[0]
  return {
    at: now,
    ...(failures
      ? {
          failures: failures.map(({ conversation, title, at, error, retried }) => ({
            conversation,
            title,
            at,
            error,
            retried,
          })),
        }
      : {}),
    questions: {
      count: open.length,
      ...(first
        ? {
            first: { text: first.text, conversation: first.conversation, message: first.message },
          }
        : {}),
    },
    busy: host.conversations().filter((conversation) => conversation.busy).length,
    extensions: host.extensions().map(({ name, source, enabled, server }) => ({
      name,
      source,
      enabled,
      ...(server?.error ? { error: server.error } : {}),
    })),
  }
}

export default function statusExtension(host: ExtensionHost) {
  // Resolved where they are called; declared here so the catalogue lists them.
  host.need(MessagesApi)
  host.want(WatchdogApi)
  return defineExtension({ name: 'status' })
}

/** Dashboards poll it: the trace counts its repeats instead of writing each. */
export const pollActions = ['status']

export const actions = {
  status: implementAction(StatusAction, (args, { host }) => {
    const since = args && typeof args === 'object' && !Array.isArray(args) ? args.since : undefined
    if (since !== undefined && (typeof since !== 'number' || !Number.isFinite(since)))
      throw new Error('since must be epoch milliseconds')
    const now = Date.now()
    return status(host, since ?? now - DAY, now)
  }),
}
