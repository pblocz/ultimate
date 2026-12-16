/** Notes between conversations: a `lineage.note` entry left in the target without waking it. */
import type { Context } from '@earendil-works/chord/context'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { NoteSource } from './api.ts'
import { resolve } from './addresses.ts'

const finishedText = (id: number, title: string | undefined, text: string) =>
  `#${id} finished${title ? ` · ${title}` : ''}\n\nIts last answer:\n${text}`

/** A note's entry data and the text its reader's model sees. */
function note(text: string, source?: NoteSource) {
  const from = source?.from
  const data = {
    ...source?.data,
    text,
    ...(from === undefined ? {} : { from }),
    ...(source?.source ? { source: source.source } : {}),
  }
  const content =
    source?.source === 'lander'
      ? `Note from the lander: ${text}`
      : source?.source === 'finished'
        ? finishedText(from!, source.data?.title as string | undefined, text)
        : `Note from #${from ?? '?'}: ${text}`
  return { data, content }
}

/** Leave a note in conversation `to` without waking it; returns `to`. */
export async function leaveNote(
  host: Pick<ExtensionHost, 'harness'>,
  to: number,
  text: string,
  source?: NoteSource,
) {
  const target = to as ConversationId
  const conversation = await host.harness().conversation(target, context)
  if (!conversation) throw new Error(`No conversation #${target}`)
  const { data, content } = note(text, source)
  const requestId = source?.requestId
  await conversation.submit(
    {
      type: 'write',
      ...(requestId ? { requestId } : {}),
      entry: {
        kind: 'lineage.note',
        data,
        model: [{ role: 'user', content, timestamp: Date.now() }],
      },
    },
    context,
  )
  return target
}

/**
 * Leave a note in conversation `to` (`#id` or `@name`) from `from`, once per task `taskId` and tool call `callId`.
 * Returns the target's id.
 */
export async function noteTo(
  host: Pick<ExtensionHost, 'harness' | 'need'>,
  from: number,
  to: string,
  text: string,
  taskId: number,
  callId: string,
  caller: Context,
) {
  const target = await resolve(host, to, from, caller)
  if (typeof target !== 'number') throw new Error(`No conversation for ${to}`)
  await leaveNote(host, target, text, {
    from,
    requestId: `agent-message-note:${from}:${taskId}:${callId}`,
  })
  return target
}
