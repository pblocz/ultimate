/** The lander rows of the sidebar header, their order, state and claimed conversations. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  parked: undefined as ReadonlySet<number> | undefined,
  shownTop: undefined as ConversationSummary | undefined,
  working: new Set<number>(),
  coordinator: undefined as { name?: string; id?: number } | undefined,
  boardDoc: { messages: [] } as { messages: unknown[] } | undefined,
  now: 1_000_000,
  inputs: [] as Record<string, unknown>[],
}))

type Point = { point?: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('@/sdk', () => ({
  AllProvided: pass,
  ParkedRuns: { point: 'ultimate.parked' },
  Provided: ({ point, children }: { point?: Point; children: (value: unknown) => ReactNode }) =>
    children(point?.point === 'ultimate.parked' ? state.parked : undefined),
  useConversations: () => state.conversations,
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'ultimate.standagents' ? {} : state.boardDoc,
  useNow: () => state.now,
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  topOf: () => state.shownTop,
  UnderRow: ({ id }: { id: number }) => h('div', { 'data-under-row': id }),
  useLiveConversations: (parked?: ReadonlySet<number>) => ({
    conversations: state.conversations,
    overview: {},
    working: new Set([...state.working].filter((id) => !parked?.has(id))),
  }),
  useShownId: () => state.shownTop?.id,
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  standingStateOf:
    (
      _ultimateId: number | undefined,
      _overview: unknown,
      _parked: ReadonlySet<number>,
      log: { messages: readonly unknown[] },
    ) =>
    (_conversation: unknown, busy: boolean) => {
      if (!log || !Array.isArray(log.messages)) throw new Error('missing log')
      return busy ? 'working' : 'idle'
    },
  useCoordinator: () => state.coordinator,
}))
vi.mock('../../landed.tsx', () => ({
  useLanderRow: (input: Record<string, unknown>) => {
    state.inputs.push(input)
    const conversation = input.conversation as ConversationSummary
    return h(
      'div',
      {
        'data-lander': conversation.id,
        'data-busy': String(input.busy),
        'data-state': String(input.state),
        'data-shown': String(input.shown),
        'data-now': String(input.now),
      },
      conversation.title ?? '',
    )
  },
}))

import { landerConversations, LanderSidebar, useLanderListed } from '../../sidebar.tsx'

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'lander',
  title: `Lander ${id}`,
  busy: false,
  ...extra,
})

beforeEach(() => {
  state.conversations = []
  state.parked = undefined
  state.shownTop = undefined
  state.working = new Set()
  state.coordinator = undefined
  state.boardDoc = { messages: [] }
  state.now = 1_000_000
  state.inputs = []
})

it('filters the top-level lander conversations and sorts them by id', () => {
  const rows = [
    conversation(9, { title: 'Nine' }),
    conversation(3, { title: 'Three' }),
    conversation(5, { title: 'Chat', label: 'chat' }),
    conversation(7, { title: 'Child', parentConversationId: 1 }),
    conversation(8, { title: 'Owned', ownerTaskId: 2 }),
  ]
  expect(landerConversations(rows).map((row) => row.id)).toEqual([3, 9])
})

it('claims the lander conversations through conversations.listed', () => {
  state.conversations = [conversation(9), conversation(3), conversation(5, { label: 'chat' })]
  function Probe() {
    return h('span', { 'data-listed': [...useLanderListed()].toSorted((a, b) => a - b).join(',') })
  }
  expect(renderToStaticMarkup(h(Probe))).toContain('data-listed="3,9"')
})

it('renders each lander row with its state, busy flag, selection, time and under rows, and nothing without landers', () => {
  state.conversations = [
    conversation(9, { title: 'Nine' }),
    conversation(3, { title: 'Three' }),
    conversation(5, { title: 'Chat', label: 'chat' }),
  ]
  state.shownTop = state.conversations[1]
  state.working = new Set([3])
  state.parked = new Set([3])
  state.coordinator = { name: 'ultimate', id: 1 }
  const html = renderToStaticMarkup(h(LanderSidebar))
  expect(html).toContain('data-lander="3"')
  expect(html).toContain('data-lander="9"')
  expect(html.indexOf('data-lander="3"')).toBeLessThan(html.indexOf('data-lander="9"'))
  // A parked run is not busy.
  expect(html).toContain('data-busy="false"')
  expect(html).toContain('data-state="idle"')
  expect(html).toContain('data-shown="true"')
  expect(html).toContain('data-now="1000000"')
  expect(html).toContain('data-under-row="3"')
  expect(html).toContain('data-under-row="9"')
  expect(state.inputs.map((input) => (input.conversation as ConversationSummary).id)).toEqual([
    3, 9,
  ])

  state.conversations = [conversation(5, { label: 'chat' })]
  expect(renderToStaticMarkup(h(LanderSidebar))).toBe('')
})

it('shows a lander row with no coordinator and no message log yet', () => {
  state.conversations = [conversation(3)]
  state.coordinator = undefined
  state.boardDoc = undefined
  const html = renderToStaticMarkup(h(LanderSidebar))
  expect(html).toContain('data-lander="3"')
  expect(html).toContain('data-shown="false"')
})
