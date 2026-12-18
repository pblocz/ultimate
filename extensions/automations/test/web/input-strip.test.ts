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
if (!provision) throw new Error('automations provides no ultimate.inputSummary')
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

const fire = (id: number, data: { id: string; name: string; text: string }) =>
  ({
    id,
    conversationId: 7,
    kind: 'automations.fired',
    input: true,
    data,
    model: [{ role: 'user', content: 'Automation fired', timestamp: 0 }],
  }) as unknown as EntryRecord

it('provides the fire line with the name, success tint, dot and fired text', () => {
  let html = render(fire(2, { id: 'A1', name: 'Daily checks', text: 'Run the **test** suite.' }))
  expect(html).toContain('Daily checks')
  expect(html).toContain('fired: Run the test suite.')
  expect(html).not.toContain('**')
  expect(html).toContain('bg-success/[0.07]|border-success/25|text-success')
  expect(html).toContain('inline-block size-1.5 shrink-0 rounded-full bg-success')

  html = render(fire(3, { id: 'A2', name: 'Nightly', text: '' }))
  expect(html).toContain('Nightly')
  expect(html).toContain('>fired</span>')
  expect(html).not.toContain('fired:')
})

it('declines an entry another source owns', () => {
  const other = {
    id: 5,
    conversationId: 7,
    kind: 'workspaces.lander-report',
    input: true,
    data: {},
    model: [{ role: 'user', content: 'Landed', timestamp: 0 }],
  } as unknown as EntryRecord
  expect(render(other)).toBe('')
})
