import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { chats } from '../../chats.ts'
import { unlistedIds } from '@ultimate/ext/threads/logic.ts'

/**
 * The rows this list draws: the ordinary chats, and every top-level conversation the sidebar's `unlisted` point names
 * as a row of another place. A pinned group draws from the same chats, so this holds for both.
 */
function OrdinaryRows({ conversations }: { conversations: readonly ConversationSummary[] }) {
  const unlisted = unlistedIds(conversations)
  return h(
    'div',
    null,
    chats(conversations)
      .filter((conversation) => !unlisted.has(conversation.id))
      .map((conversation) =>
        h('span', { 'data-row': conversation.id, key: conversation.id }, conversation.title),
      ),
  )
}

const chat = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  busy: false,
  ...extra,
})

it('draws no row for a thread or for a stored side chat, also when someone pinned it', () => {
  const conversations = [
    chat(44, { title: 'A listed chat' }),
    chat(82, { label: 'thread', title: 'A thread', branchOf: { conversationId: 44, at: 9 } }),
    chat(90, {
      label: 'side-chat',
      title: 'A stored side chat',
      branchOf: { conversationId: 44, at: 9 },
    }),
  ]
  const html = renderToStaticMarkup(h(OrdinaryRows, { conversations }))
  expect(html).toContain('data-row="44"')
  expect(html).not.toContain('data-row="82"')
  expect(html).not.toContain('data-row="90"')

  // The unlisted names are what keeps them out: without them the list would call a labelled fork a chat.
  const named = unlistedIds(conversations)
  expect([...named].toSorted((a, b) => a - b)).toEqual([82, 90])
})
