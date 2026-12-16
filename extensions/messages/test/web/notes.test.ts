/**
 * Old `lineage.note` and `lineage.finished` entries render from the `messages` web facet alone: with `lineage` disabled
 * these cards still show in transcripts.
 */
import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Server rendering has no store to subscribe to: read each external store's current value.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
// The real client and hooks connect to a server; a card needs neither.
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useCompact: () => undefined,
  useConversation: (select?: (conversation: { id: number }) => unknown) =>
    select ? select({ id: 7 }) : { id: 7 },
  useConversationSummary: () => undefined,
  useDocOf: () => undefined,
  useExtensions: () => [],
  useNow: () => 0,
  useTranscript: () => [],
  useUltimate: () => ({ switchConversation: () => {}, showSurface: () => {} }),
}))

type Facet = {
  entries: Record<string, (props: { entry: EntryRecord; core?: ReactNode }) => ReactNode | null>
}

/** Render entry `kind` through the `messages` web facet, with no `lineage` facet loaded. */
async function render(kind: string, data: Record<string, unknown>, id = 41) {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  const renderer = facet.entries[kind]
  expect(renderer).toBeDefined()
  return renderToStaticMarkup(
    createElement(renderer as never, {
      entry: { id, conversationId: 7, kind, data } as unknown as EntryRecord,
      core: createElement('div', { 'data-unknown-entry': String(id) }, 'core'),
    }),
  )
}

it('renders old lineage.note entries: plain, lander, finished and main', async () => {
  const plain = await render('lineage.note', { from: 9, text: 'A word from #9.' })
  expect(plain).toContain('Note from')
  expect(plain).toContain('A word from #9.')
  expect(plain).toContain('data-lineage-note="received"')

  // A landing note is left to the transcript's core renderer.
  const lander = await render('lineage.note', { source: 'lander', text: 'Landed 115f168 on main' })
  expect(lander).toContain('data-unknown-entry="41"')

  // A quiet finished note shows the finished card.
  const finished = await render('lineage.note', {
    source: 'finished',
    from: 9,
    title: 'Built it',
    text: 'All green.',
  })
  expect(finished).toContain('All green.')
  expect(finished).toContain('finished')
  expect(finished).toContain('data-lineage-finished="9"')
  expect(finished).not.toContain('Note from')

  // A note an older conversation received when it resumed shows its text plainly.
  const main = await render('lineage.note', {
    source: 'main',
    text: 'Two notes landed in the tree, and #9 started from #1/3.',
  })
  expect(main).toContain('Two notes landed in the tree, and #9 started from #1/3.')
  expect(main.startsWith('<p')).toBe(true)
  expect(main).toContain('data-lineage-note="main"')
  expect(main).not.toContain('data-unknown-entry')
})

it('renders old lineage.finished entries with their card', async () => {
  const finished = await render('lineage.finished', {
    from: 9,
    title: 'Built it',
    text: 'All green.',
  })
  expect(finished).toContain('All green.')
  expect(finished).toContain('finished')
  expect(finished).toContain('data-lineage-finished="9"')
})
