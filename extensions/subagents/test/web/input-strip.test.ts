import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { InputLine } from '@/sdk'

const shell = vi.hoisted(() => ({
  standing: undefined as Record<string, number> | undefined,
  destination: undefined as { address?: string | number } | undefined,
  conversations: [] as { id: number; title?: string; label?: string }[],
  overview: undefined as Record<string, { feature?: string }> | undefined,
}))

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
    useConversation: ((select?: (conversation: { id: number | undefined }) => unknown) =>
      select ? select({ id: 7 }) : { id: 7 }) as unknown as typeof actual.useConversation,
    useConversations: () => shell.conversations,
    useConversationSummary: (id: number | undefined) =>
      shell.conversations.find((conversation) => conversation.id === id),
    useDocOf: (_conversation: number | undefined, ref: { kind: string }) => {
      if (ref.kind === 'ultimate.standing-agents') return shell.standing
      if (ref.kind === 'ultimate.conversation-overview') return shell.overview
      return undefined
    },
    useAction: () => ({ data: shell.destination }),
    useExtensions: () => [],
  }
})

import facet from '../../web.tsx'

const provision = (facet as { provides?: { point: string; use: unknown }[] }).provides?.find(
  (entry) => entry.point === 'ultimate.inputSummary',
)
if (!provision) throw new Error('subagents provides no ultimate.inputSummary')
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

const agentInput = (
  id: number,
  kind: 'subagents.instruction' | 'subagents.report',
  data: { sender: number; agent: string; body: string },
) =>
  ({
    id,
    conversationId: 7,
    kind,
    input: true,
    data: { kind: kind.split('.')[1], ...data },
    model: [{ role: 'user', content: `Agent ${kind}: ${data.body}`, timestamp: 0 }],
  }) as unknown as EntryRecord

beforeEach(() => {
  shell.standing = undefined
  shell.destination = undefined
  shell.conversations = []
  shell.overview = undefined
})

it('provides the sender, brand tint, bot icon and plain body for a report and an instruction', () => {
  let html = render(
    agentInput(2, 'subagents.report', {
      sender: 31,
      agent: 'scout',
      body: 'The strip reads only user entries.',
    }),
  )
  expect(html).toContain('scout #31')
  expect(html).toContain('bg-brand/5|border-brand/20|text-brand')
  expect(html).toContain('class="lucide lucide-bot size-3.5 shrink-0 text-brand"')
  expect(html).toContain('The strip reads only user entries.')

  shell.conversations = [{ id: 43, title: '@ultimate', label: 'agent' }]
  html = render(
    agentInput(3, 'subagents.instruction', {
      sender: 43,
      agent: 'coordinator',
      body: 'Run the **tests** first.',
    }),
  )
  expect(html).toContain('@ultimate')
  expect(html).toContain('#43')
  expect(html).toContain('bg-brand/5|border-brand/20|text-brand')
  expect(html).toContain('class="lucide lucide-bot size-3.5 shrink-0 text-brand"')
  expect(html).toContain('Run the tests first.')
  expect(html).not.toContain('**')

  shell.conversations = []
  html = render(
    agentInput(4, 'subagents.instruction', {
      sender: 99,
      agent: 'coordinator',
      body: 'No summary yet.',
    }),
  )
  expect(html).toContain('#99')
  expect(html).not.toContain('coordinator')
  expect(html).toContain('No summary yet.')
})

it('declines an entry another source owns', () => {
  const other = {
    id: 5,
    conversationId: 7,
    kind: 'board.message',
    input: true,
    data: {},
  } as unknown as EntryRecord
  expect(render(other)).toBe('')
})
