import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { plural, skillInput, splitAttachments, textOf } from '@/sdk'

/** The newest user message of a conversation that the transcript shows. */
export type LastUser = { id: number; conversation: number; text: string }

/** The newest user entry in conversation `conversation`, with the words the strip shows for it. */
export function lastUser(
  entries: readonly EntryRecord[],
  conversation: number | undefined,
): LastUser | undefined {
  for (const entry of entries.toReversed()) {
    if (entry.kind !== 'pi.user' || entry.conversationId !== conversation) continue
    const message = entry.model?.[0]
    if (message?.role === 'user')
      return { id: entry.id, conversation: entry.conversationId, text: pinText(message) }
  }
  return undefined
}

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
