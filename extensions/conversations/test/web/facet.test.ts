/** What the conversations web facet registers: its summary contribution and no removed sidebar insertion point. */
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  defineWebExtension: (facet: unknown) => facet,
}))
vi.mock('../../dialogs.tsx', () => ({
  SummaryModelDialog: () => null,
  summaryModelDialog: 'summary-model',
}))
vi.mock('../../summary-entry.tsx', () => ({ SummaryAction: () => null }))
vi.mock('../../mention.tsx', () => ({ MentionLink: () => null }))
vi.mock('../../sidebar.tsx', () => ({ ConversationSummaryLine: () => null }))
vi.mock('../../seen.tsx', () => ({ Seen: () => null }))

import { Seen } from '../../seen.tsx'

it('contributes conversations.summary to sidebar.main, registers the Seen overlay and no removed sidebar point', async () => {
  const facet = (await import('../../web.tsx')).default as {
    slots?: Record<string, unknown[]>
    provides?: { point: string }[]
  }
  expect(facet.slots?.['sidebar.main']).toEqual([
    { id: 'conversations.summary', component: expect.any(Function) },
  ])
  expect(facet.slots?.overlay).toEqual([expect.any(Function), Seen])
  const removed = [
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const name of removed) {
    expect(Object.keys(facet.slots ?? {})).not.toContain(name)
    expect((facet.provides ?? []).map((item) => item.point)).not.toContain(name)
  }
})
