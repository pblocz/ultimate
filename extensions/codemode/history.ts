/** The history reads Codemode offers: limits, search hits and compact entries. */
import type { ConversationId, EntryRecord } from '@earendil-works/pi-durable'

export const limit = (value: unknown, fallback = 100) => {
  const n = value ?? fallback
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 1000)
    throw new Error('limit must be an integer between 1 and 1000')
  return n
}
export const id = (value: unknown): ConversationId => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1)
    throw new Error('conversationId must be a positive integer')
  return value as ConversationId
}

export type SearchOptions = {
  conversationId?: number
  limit?: number
  kinds?: string[]
  full?: boolean
}

/**
 * Whether `entry` matches a search, and what the search returns for it: the whole entry with `full`, otherwise
 * `{conversation, id, kind, at, excerpt}` with about 200 characters of its JSON around the match, so wide audits
 * stay small enough to return and to send across projects.
 */
export function searchHit(entry: EntryRecord, text: string, options: SearchOptions) {
  if (options.kinds && !options.kinds.includes(entry.kind)) return undefined
  const json = JSON.stringify(entry)
  const at = json.indexOf(text)
  if (at < 0) return undefined
  if (options.full) return entry
  const start = Math.max(0, at - 80)
  const end = Math.min(json.length, at + text.length + 120)
  const time = entry.model?.[0]?.timestamp
  return {
    conversation: entry.conversationId,
    id: entry.id,
    kind: entry.kind,
    ...(typeof time === 'number' && { at: new Date(time).toISOString() }),
    excerpt: `${start > 0 ? '…' : ''}${json.slice(start, end)}${end < json.length ? '…' : ''}`,
  }
}

export type EntriesOptions = { kinds?: string[]; limit?: number; before?: number; full?: boolean }

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)

/**
 * What `entries` returns for `entry` without `full`: who said what, without thinking, usage or provider diagnostics,
 * which made 1000 raw entries 7.5 MB (#572080). Message text stays whole; tool results keep their start and end
 * (where an exit code is), tool arguments and `data` are cut. Content is a string or an array of blocks.
 */
export function compactEntry(entry: EntryRecord) {
  const message = entry.model?.[0] as
    | {
        role?: string
        content?: unknown
        timestamp?: number
        toolName?: string
        stopReason?: string
        errorMessage?: string
        isError?: boolean
      }
    | undefined
  const content = message?.content
  const blocks = (
    typeof content === 'string'
      ? [{ type: 'text', text: content }]
      : Array.isArray(content)
        ? content
        : []
  ) as { type?: string; text?: string; name?: string; arguments?: unknown }[]
  let text = blocks
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
  if (message?.role === 'toolResult' && text.length > 1000)
    text = `${text.slice(0, 300)}\n…\n${text.slice(-700)}`
  const tools = blocks
    .filter((block) => block.type === 'toolCall')
    .map((block) => ({ name: block.name, args: cut(JSON.stringify(block.arguments ?? {}), 200) }))
  const stop = message?.stopReason
  const error = message?.errorMessage ?? (message?.isError ? true : undefined)
  return {
    id: entry.id,
    kind: entry.kind,
    ...(typeof message?.timestamp === 'number' && {
      at: new Date(message.timestamp).toISOString(),
    }),
    ...(message?.role && { role: message.role }),
    ...(message?.toolName && { tool: message.toolName }),
    ...(text && { text }),
    ...(tools.length > 0 && { tools }),
    ...(stop && stop !== 'stop' && stop !== 'toolUse' && { stopReason: stop }),
    ...(error !== undefined && { error }),
    ...(entry.data !== undefined &&
      !entry.kind.startsWith('pi.') && { data: cut(JSON.stringify(entry.data), 500) }),
  }
}
