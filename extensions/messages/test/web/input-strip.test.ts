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
import { accentOf } from '../../accent.tsx'

const provision = (facet as { provides?: { point: string; use: unknown }[] }).provides?.find(
  (entry) => entry.point === 'ultimate.inputSummary',
)
if (!provision) throw new Error('messages provides no ultimate.inputSummary')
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

const message = (
  id: number,
  kind: 'board.message' | 'board.reply',
  data: {
    from: number | 'user' | 'remote'
    text: string
    remote?: { project: string; machine: string }
  },
) =>
  ({
    id,
    conversationId: 7,
    kind,
    input: true,
    data,
    model: [{ role: 'user', content: data.text, timestamp: 0 }],
  }) as unknown as EntryRecord

beforeEach(() => {
  shell.standing = undefined
  shell.destination = undefined
  shell.conversations = []
  shell.overview = undefined
})

it('provides the neutral You line for a message from the user through the inbox', () => {
  const html = render(
    message(2, 'board.message', { from: 'user', text: 'Keep the **strip** one line.' }),
  )
  expect(html).toContain('>You</span>')
  expect(html).toContain('Keep the strip one line.')
  expect(html).not.toContain('**')
  expect(html).toContain('data-tint="none"')
  expect(html).not.toContain('lucide-mail')
  expect(html).not.toContain('border-sky-500')
})

it('provides the sender address, accent, mail icon and words for another conversation and a remote Ultimate', () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  let html = render(message(2, 'board.message', { from: 7, text: '**Refine** the task.' }))
  const ultimate = accentOf('ultimate')
  expect(html).toContain('@ultimate')
  expect(html).toContain(`${ultimate.fill}|${ultimate.edge}|${ultimate.name}`)
  expect(html).toContain('class="lucide lucide-mail size-3.5 shrink-0 ')
  expect(html).toContain(ultimate.name)
  expect(html).toContain('Refine the task.')
  expect(html).not.toContain('**')

  shell.conversations = [{ id: 14, title: 'Fix the flaky test' }]
  shell.destination = undefined
  shell.standing = undefined
  html = render(message(3, 'board.reply', { from: 14, text: 'Approved. The branch is clean.' }))
  const other = accentOf(14)
  expect(html).toContain('Fix the flaky test')
  expect(html).toContain('#14')
  expect(html).toContain(`${other.fill}|${other.edge}|${other.name}`)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Approved. The branch is clean.')

  shell.conversations = []
  html = render(
    message(4, 'board.message', {
      from: 'remote',
      remote: { project: 'other', machine: 'box' },
      text: 'Remote request',
    }),
  )
  const remote = accentOf('remote')
  expect(html).toContain('@ultimate@other on box')
  expect(html).toContain(`${remote.fill}|${remote.edge}|${remote.name}`)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Remote request')
})

it('declines an entry another source owns', () => {
  const other = {
    id: 5,
    conversationId: 7,
    kind: 'subagents.report',
    input: true,
    data: {},
  } as unknown as EntryRecord
  expect(render(other)).toBe('')
})
