import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { plainText } from '@ultimate/ext/messages/ui.tsx'
import { isInput } from '@ultimate/lib/entries.ts'
import { plural, skillInput, splitAttachments, textOf } from '@/sdk'

/** The newest input of a conversation that the transcript shows: the entry the agent is replying to. */
export type LastInput = { id: number; conversation: number; entry: EntryRecord }

/**
 * The newest input entry in conversation `conversation`: a typed user message, or any entry the harness placed as an
 * input. A `pi.user` entry with no user message is not an input that someone wrote.
 */
export function lastInput(
  entries: readonly EntryRecord[],
  conversation: number | undefined,
): LastInput | undefined {
  for (const entry of entries.toReversed()) {
    if (entry.conversationId !== conversation || !isInput(entry)) continue
    if (entry.kind === 'pi.user' && entry.model?.[0]?.role !== 'user') continue
    return { id: entry.id, conversation: entry.conversationId, entry }
  }
  return undefined
}

/** The words of an entry's model input message, if it has one. */
export function inputText(entry: EntryRecord): string {
  const message = entry.model?.[0]
  return message?.role === 'user' ? textOf(message.content) : ''
}

/** The first line of an input entry's text, without Markdown marks. */
export function firstLine(entry: EntryRecord): string {
  const line = inputText(entry)
    .split('\n')
    .find((text) => text.trim())
  return line ? plainText(line) : ''
}

/** A message's or a body's words on one line, without Markdown marks. */
export const oneLine = (text: string) => plainText(text)

/** What the strip shows for a user message: its words, a skill's name and request, or an attachment count. */
export function pinText(message: Pick<UserMessage, 'content'>): string {
  const words = textOf(message.content)
  const { text, files } = splitAttachments(words)
  const skill = skillInput(text)
  const request = skill ? skill.request : text
  if (request.trim()) return skill ? `/skill:${skill.name} ${request}` : request
  if (skill) return `/skill:${skill.name}`
  const images =
    typeof message.content === 'string'
      ? 0
      : message.content.filter((block) => block.type === 'image').length
  const counts = [
    images > 0 ? plural(images, 'image') : '',
    files.length > 0 ? plural(files.length, 'file') : '',
  ]
  return counts.filter(Boolean).join(' · ')
}
