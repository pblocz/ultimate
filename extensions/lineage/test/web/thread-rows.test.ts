import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { topLevelRows } from '../../listed.ts'
import { unlistedIds } from '@ultimate/ext/threads/logic.ts'

/**
 * The rows the fallback lists can show: every top-level conversation no section claims through
 * `conversations.listed`, and never conversation 1.
 */
function Sections({ conversations }: { conversations: readonly ConversationSummary[] }) {
  const claimed = new Set([
    ...unlistedIds(conversations),
    ...conversations.filter((item) => item.label === 'chat').map((item) => item.id),
  ])
  return h(
    'div',
    null,
    topLevelRows(conversations, claimed).map((conversation) =>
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

it('leaves out a claimed thread, side chat, chat or conversation 1, and keeps unclaimed rows and branches', () => {
  const conversations = [
    chat(1, { title: 'Project keeper', label: 'agent' }),
    chat(3, { title: 'A claimed chat' }),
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
    chat(91, { label: 'automation', title: 'An automation run' }),
    chat(92, { label: 'worker', title: 'A child', parentConversationId: 3 }),
  ]
  // Without the claimed ids every unclaimed conversation would be a row of a fallback list.
  const without = renderToStaticMarkup(
    h(
      'div',
      null,
      topLevelRows(conversations, new Set()).map((item) =>
        h('span', { 'data-row': item.id, key: item.id }),
      ),
    ),
  )
  expect(without).not.toContain('data-row="1"')
  expect(without).toContain('data-row="3"')
  expect(without).toContain('data-row="82"')

  const html = renderToStaticMarkup(h(Sections, { conversations }))
  expect(html).not.toContain('data-row="1"')
  expect(html).not.toContain('data-row="3"')
  expect(html).toContain('data-row="60"')
  expect(html).toContain('data-row="91"')
  expect(html).not.toContain('data-row="82"')
  expect(html).not.toContain('data-row="90"')
  expect(html).not.toContain('data-row="92"')
})
