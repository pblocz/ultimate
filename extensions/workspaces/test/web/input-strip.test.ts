import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { InputLine } from '@/sdk'

vi.mock('@/sdk/client.ts', async () => {
  const { createStore } = await import('@/sdk/store.ts')
  const { createApi } = await import('@/sdk/api.ts')
  const { createRegistry } = await import('@/sdk/registry.ts')
  const { createReads } = await import('@/sdk/reads.ts')
  const { createUiState } = await import('@/sdk/ui-state.ts')
  const { FakeSource } = await import('@ultimate/test/web/fake-source.ts')
  const fetchMock = vi.fn<typeof globalThis.fetch>()
  const store = createStore({
    eventSource: (url: string) => new FakeSource(url),
    fetch: fetchMock,
    retryMs: 5,
  })
  const api = createApi(store, { fetch: fetchMock })
  return {
    store,
    api,
    reads: createReads(api, store),
    registry: createRegistry(),
    uiState: createUiState(undefined),
    bundle: undefined,
    switched: undefined,
  }
})
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/events.ts', () => ({ events: { emit: () => {} }, useEvent: () => {} }))
vi.mock('@/sdk/hooks.ts', async (original) => {
  const actual = await original<typeof import('@/sdk/hooks.ts')>()
  return {
    ...actual,
    useConversations: () => [],
    useConversationSummary: () => undefined,
    useDocOf: () => undefined,
    useAction: () => ({ data: undefined }),
    useExtensions: () => [],
  }
})

import facet from '../../web.tsx'

const provision = (facet as { provides?: { point: string; use: unknown }[] }).provides?.find(
  (entry) => entry.point === 'ultimate.inputSummary',
)
if (!provision) throw new Error('workspaces provides no ultimate.inputSummary')
const useInput = provision.use as (entry: EntryRecord) => InputLine | undefined

function Probe({ entry }: { entry: EntryRecord }) {
  const line = useInput(entry)
  if (!line) return null
  return h(
    'div',
    { 'data-tint': line.tint ? `${line.tint.fill}|${line.tint.edge}|${line.tint.tone}` : 'none' },
    h('span', { 'data-label': '' }, line.label),
    h('span', { 'data-text': '' }, line.text),
    line.tint?.icon,
  )
}

const render = (entry: EntryRecord) => renderToStaticMarkup(h(Probe, { entry }))

const lander = (id: number, outcome: object) =>
  ({
    id,
    conversationId: 7,
    kind: 'workspaces.lander-report',
    input: true,
    data: { id: `s${id}`, outcome },
    model: [{ role: 'user', content: 'Landing report', timestamp: 0 }],
  }) as unknown as EntryRecord

it('provides the lander line with the outcome tone, icon and headline', () => {
  let html = render(
    lander(2, {
      outcome: 'landed',
      sha: '1a2b3c4d5e6f',
      commits: ['1a2b3c4d5e6f'],
      target: 'main',
    }),
  )
  expect(html).toContain('>lander</span>')
  expect(html).toContain('Landed 1a2b3c4 on main · not pushed')
  expect(html).toContain('bg-success/[0.07]|border-success/25|text-success')
  expect(html).toContain('class="lucide lucide-check size-3.5 shrink-0 text-success"')

  html = render(
    lander(3, {
      outcome: 'landed',
      sha: '1a2b3c4d5e6f',
      commits: ['1a2b3c4d5e6f'],
      target: 'main',
      reason: 'Push failed: denied',
    }),
  )
  expect(html).toContain('>lander</span>')
  expect(html).toContain('Landed 1a2b3c4 on main · Push failed: denied')
  expect(html).toContain('bg-warning/[0.07]|border-warning/25|text-warning')
  expect(html).toContain('lucide-triangle-alert')
  expect(html).toContain('size-3.5 shrink-0 text-warning')

  html = render(lander(4, { outcome: 'failed', reason: 'landing gates blocked it: audit' }))
  expect(html).toContain('>lander</span>')
  expect(html).toContain('Not landed: landing gates blocked it: audit')
  expect(html).toContain('bg-error/[0.07]|border-error/25|text-error')
  expect(html).toContain('class="lucide lucide-x size-3.5 shrink-0 text-error"')
})

it('declines an entry another source owns', () => {
  const other = {
    id: 5,
    conversationId: 7,
    kind: 'automations.fired',
    input: true,
    data: {},
    model: [{ role: 'user', content: 'Fired', timestamp: 0 }],
  } as unknown as EntryRecord
  expect(render(other)).toBe('')
})
