/** The conversation helpers the sidebar sections share: top-level lookup, working state, ordering and shown id. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, { runState?: string }>,
  tasks: undefined as
    | undefined
    | { tasks?: Record<string, { conversationId: number; background?: boolean }> },
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  surface: 'agent',
}))

vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  useConversations: () => state.conversations,
  useDocOf: () => ({ conversations: state.overview }),
  useStore: (select: (value: typeof state.store) => unknown) => select(state.store),
  useTasks: () => state.tasks,
  useUltimate: () => ({ surface: state.surface }),
}))

import { byInput, topOf, useLiveConversations, useShownId, workingByTop } from '../../list.tsx'

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Conversation ${id}`,
  busy: false,
  ...extra,
})

beforeEach(() => {
  state.conversations = []
  state.overview = {}
  state.tasks = undefined
  state.store = { view: undefined, requested: undefined }
  state.surface = 'agent'
})

it('finds the top-level conversation above an id through parent links', () => {
  const rows = [
    conversation(1),
    conversation(2, { parentConversationId: 1 }),
    conversation(3, { parentConversationId: 2 }),
  ]
  expect(topOf(3, rows)?.id).toBe(1)
  expect(topOf(2, rows)?.id).toBe(1)
  expect(topOf(1, rows)?.id).toBe(1)
  expect(topOf(9, rows)).toBeUndefined()
  expect(topOf(undefined, rows)).toBeUndefined()
  // A missing ancestor ends the walk with no top-level conversation.
  expect(topOf(4, [conversation(4, { parentConversationId: 99 })])).toBeUndefined()
})

it('marks each top-level conversation working by itself or by its subagents', () => {
  const rows = [
    conversation(1, { busy: true }),
    conversation(2, { busy: true, parentConversationId: 1, ownerTaskId: 5 }),
    conversation(3, { busy: false }),
    conversation(4, { busy: true, parentConversationId: 3 }),
    conversation(5, { busy: true }),
    conversation(6, { busy: true, parentConversationId: 5, ownerTaskId: 7 }),
    conversation(7, { busy: true, parentConversationId: 99, ownerTaskId: 8 }),
  ]
  const working = workingByTop(rows)
  expect(working.get(1)).toBe('self')
  expect(working.has(2)).toBe(false)
  expect(working.has(3)).toBe(false)
  expect(working.has(4)).toBe(false)
  expect(working.get(5)).toBe('self')
  expect(working.has(6)).toBe(false)
  expect(working.has(7)).toBe(false)
  // A top-level conversation whose only busy descendant is a subagent says subagents.
  expect(
    workingByTop([
      conversation(10),
      conversation(11, { busy: true, parentConversationId: 10, ownerTaskId: 2 }),
    ]).get(10),
  ).toBe('subagents')
})

it('orders siblings by latest input, newest first, then by id', () => {
  const rows = [
    conversation(1, { inputAt: 100 }),
    conversation(2, { inputAt: 300 }),
    conversation(3, { inputAt: 200 }),
    conversation(4, { inputAt: 300 }),
    conversation(5),
  ]
  expect(rows.toSorted(byInput).map((row) => row.id)).toEqual([4, 2, 3, 1, 5])
})

it('computes the live busy state from foreground tasks, the overview and parked runs', () => {
  state.conversations = [
    conversation(1, { busy: true }),
    conversation(2, { busy: true }),
    conversation(3, { busy: true }),
    conversation(4, { busy: false }),
    conversation(5, { busy: false }),
    conversation(6, { busy: true }),
  ]
  state.overview = {
    1: { runState: 'working' },
    3: { runState: 'working' },
    4: { runState: 'working' },
  }
  state.tasks = {
    tasks: {
      a: { conversationId: 2, background: false },
      b: { conversationId: 5, background: true },
      c: { conversationId: 6, background: false },
    },
  }
  function Probe({ parked }: { parked?: ReadonlySet<number> }) {
    const result = useLiveConversations(parked)
    return h('div', {
      'data-busy': result.conversations.map((row) => `${row.id}:${row.busy}`).join('|'),
      'data-working': [...result.working].map(([id, kind]) => `${id}:${kind}`).join('|'),
    })
  }
  const parked = renderToStaticMarkup(h(Probe, { parked: new Set([1]) }))
  expect(parked).toContain('data-busy="1:false|2:true|3:true|4:true|5:false|6:true"')
  expect(parked).toContain('data-working="2:self|3:self|4:self|6:self"')
  // Without a parked run, the same conversation works.
  const unparked = renderToStaticMarkup(h(Probe))
  expect(unparked).toContain('data-busy="1:true|2:true|3:true|4:true|5:false|6:true"')
  expect(unparked).toContain('data-working="1:self|2:self|3:self|4:self|6:self"')
})

it('returns the shown conversation id only on the Agent surface', () => {
  function Probe() {
    return h('div', { 'data-shown': String(useShownId()) })
  }
  state.store = { view: { conversation: { id: 7 } }, requested: 9 }
  expect(renderToStaticMarkup(h(Probe))).toContain('data-shown="7"')
  state.store = { view: undefined, requested: 9 }
  expect(renderToStaticMarkup(h(Probe))).toContain('data-shown="9"')
  state.surface = 'memory'
  expect(renderToStaticMarkup(h(Probe))).toContain('data-shown="undefined"')
})
