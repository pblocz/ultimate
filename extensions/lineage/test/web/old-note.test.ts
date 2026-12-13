import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Note } from '../../web.tsx'

vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Server rendering has no store to subscribe to: read each external store's current value.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
// The real client and hooks connect to a server; a note needs neither.
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useConversation: (select?: (conversation: { id: number }) => unknown) =>
    select ? select({ id: 7 }) : { id: 7 },
  useConversationSummary: () => undefined,
  useDocOf: () => undefined,
  useNow: () => 0,
  useUltimate: () => ({ switchConversation: () => {} }),
}))

/** A note an older conversation received before resuming, as a transcript renders it: the renderer and its fallback. */
const html = (data: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(Note, {
      entry: { id: 41, conversationId: 7, kind: 'lineage.note', data } as unknown as EntryRecord,
      core: createElement('div', { 'data-unknown-entry': '41' }, JSON.stringify({ data })),
    }),
  )

it('shows the text of an old note plainly, with neither a card nor the raw record', () => {
  const text = 'Two notes landed in the tree, and #9 started from #1/3.'
  const shown = html({ source: 'main', text })
  expect(shown).toContain(text)
  // A paragraph of its own: no card around it, no header naming it, and no fallback row with the record.
  expect(shown.startsWith('<p')).toBe(true)
  expect(shown).not.toContain('<header')
  expect(shown).not.toContain('data-unknown-entry')
})

it('leaves a landing note to the transcript and gives the other notes their card', () => {
  expect(html({ source: 'lander', text: 'Landed 115f168 on main' })).toContain('data-unknown-entry')
  const finished = html({ source: 'finished', from: 9, title: 'Built it', text: 'All green.' })
  expect(finished).toContain('All green.')
  expect(finished).toContain('finished')
  expect(finished).not.toContain('Note from')
  const received = html({ from: 9, text: 'A word from #9.' })
  expect(received).toContain('A word from #9.')
  expect(received).toContain('Note from')
})
