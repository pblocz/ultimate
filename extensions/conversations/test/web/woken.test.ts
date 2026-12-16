/**
 * The `lineage.woken` entry renderer lives in the `conversations` web facet: with `lineage` disabled, a conversation's
 * transcript still shows the "woke after compaction" divider.
 */
import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
// The real client and hooks connect to a server; a divider needs neither.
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

it('renders the lineage.woken entry as the woke after compaction divider from the conversations facet', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  const renderer = facet.entries['lineage.woken']
  expect(renderer).toBeDefined()
  const html = renderToStaticMarkup(
    createElement(renderer as never, {
      entry: {
        id: 12,
        conversationId: 7,
        kind: 'lineage.woken',
        data: {},
      } as unknown as EntryRecord,
      core: null,
    }),
  )
  expect(html).toContain('woke after compaction')
  expect(html).toContain('data-lineage-woken')
})
