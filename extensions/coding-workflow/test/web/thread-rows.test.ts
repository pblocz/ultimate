import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { topLevelRows } from '../../listed.ts'
import { unlistedIds } from '@ultimate/ext/threads/logic.ts'

/**
 * The rows this tree lists in its sections (In flight, Earlier and Concluded): every top-level conversation that is
 * not one the sidebar's `unlisted` point names. It draws them as a section row would.
 */
function Sections({ conversations }: { conversations: readonly ConversationSummary[] }) {
  return h(
    'div',
    null,
    topLevelRows(conversations, unlistedIds(conversations)).map((conversation) =>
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

it('draws no section row for a thread or for a stored side chat, and leaves other forks alone', () => {
  const conversations = [
    chat(3, { title: 'A listed chat' }),
    chat(60, {
      label: 'coordinator',
      title: 'A landing branch',
      branchOf: { conversationId: 3, at: 9 },
    }),
    chat(82, { label: 'thread', title: 'A thread', branchOf: { conversationId: 3, at: 9 } }),
    chat(90, {
      label: 'side-chat',
      title: 'A stored side chat',
      branchOf: { conversationId: 3, at: 9 },
    }),
  ]
  // Without the unlisted names every fork would be a row of a section.
  const without = renderToStaticMarkup(
    h(
      'div',
      null,
      topLevelRows(conversations, new Set()).map((item) =>
        h('span', { 'data-row': item.id, key: item.id }),
      ),
    ),
  )
  expect(without).toContain('data-row="82"')
  expect(without).toContain('data-row="90"')

  const html = renderToStaticMarkup(h(Sections, { conversations }))
  expect(html).toContain('data-row="3"')
  // A branch is still a row: only threads and side chats are named.
  expect(html).toContain('data-row="60"')
  expect(html).not.toContain('data-row="82"')
  expect(html).not.toContain('data-row="90"')
})
