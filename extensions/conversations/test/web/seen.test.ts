/** Seen rules and the recording overlay: the shown top-level conversation's answers are recorded once idle. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  id: 3 as number | undefined,
  surface: 'agent',
  summary: undefined as
    | {
        id: number
        label?: string
        answerAt?: number
        busy?: boolean
        parentConversationId?: number
        branchOf?: { conversationId: number; at: number }
      }
    | undefined,
  overview: {} as Record<
    number,
    { runState?: 'working' | 'queued' | 'idle' | 'answered' | 'error' }
  >,
  tasks: undefined as
    | undefined
    | { tasks?: Record<string, { conversationId: number; background?: boolean }> },
  parked: undefined as ReadonlySet<number> | undefined,
  seen: {} as Record<string, number>,
  effects: [] as (() => void)[],
  deps: [] as unknown[][],
  keys: [] as string[],
  set: [] as unknown[],
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effect: () => void, deps?: unknown[]) => {
    state.effects.push(effect)
    state.deps.push(deps ?? [])
  },
}))
vi.mock('@/sdk', () => ({
  ParkedRuns: { point: 'ultimate.parked' },
  Provided: ({ children }: { children?: (value: unknown) => unknown }) => children?.(state.parked),
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  useConversationSummary: () => state.summary,
  useConversations: () => [],
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'ultimate.conversation-overview' ? { conversations: state.overview } : undefined,
  useStore: (
    select: (value: { view?: { conversation: { id: number } }; requested?: number }) => unknown,
  ) => select(state.id === undefined ? {} : { view: { conversation: { id: state.id } } }),
  useTasks: () => state.tasks,
  useUiState: (key: string, initial: unknown) => {
    state.keys.push(key)
    return [state.seen ?? initial, (next: unknown) => state.set.push(next)]
  },
  useUltimate: () => ({ surface: state.surface }),
}))

import { chatBusy } from '@ultimate/ext/sidebar/chats.ts'
import { isUnseen, nextSeenAt, Seen } from '../../seen.tsx'

const run = () => {
  state.effects.length = 0
  renderToStaticMarkup(h(Seen))
  for (const effect of state.effects.splice(0)) effect()
}

beforeEach(() => {
  state.id = 3
  state.surface = 'agent'
  state.summary = { id: 3, label: 'chat', answerAt: 500, busy: false }
  state.overview = {}
  state.tasks = undefined
  state.parked = undefined
  state.seen = {}
  state.set = []
  state.effects = []
  state.deps = []
  state.keys = []
})

it('marks an idle off-show conversation with an answer newer than the seen record as unseen', () => {
  // Never opened before (seen[id] undefined) -> not unseen (prevents historical chats lighting up).
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, {}, 99)).toBe(false)
  // Seen at 0 (switched away while the first turn was running) and now idle with answerAt 500 -> unseen.
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, { 10: 0 }, 99)).toBe(true)
  // Currently working or currently shown -> not unseen.
  expect(isUnseen({ id: 10, busy: true, answerAt: 500 }, { 10: 0 }, 99)).toBe(false)
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, { 10: 0 }, 10)).toBe(false)
  // Already seen at 500 -> not unseen.
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, { 10: 500 }, 99)).toBe(false)
})

it('follows the live run instead of a lagging chat summary when marking new answers', () => {
  const chat = { id: 10, busy: true, answerAt: 500 }
  const foreground = new Set([10])
  const seen = { 10: 0 }
  expect(
    isUnseen({ ...chat, busy: chatBusy(10, 'answered', foreground, undefined) }, seen, 9),
  ).toBe(false)
  foreground.clear()
  expect(
    isUnseen({ ...chat, busy: chatBusy(10, 'answered', foreground, undefined) }, seen, 9),
  ).toBe(true)
})

it('seeds a busy shown top-level conversation and records an answer once it is idle', () => {
  expect(nextSeenAt({ answerAt: undefined }, undefined, true, true)).toBe(0)
  expect(nextSeenAt({ answerAt: 500 }, undefined, true, true)).toBe(500)
  expect(nextSeenAt({ answerAt: 500 }, undefined, false, true)).toBeUndefined()
  expect(nextSeenAt({ answerAt: 500 }, 100, true, true)).toBeUndefined()
  expect(nextSeenAt({ answerAt: 500 }, 500, true, true)).toBeUndefined()
  expect(nextSeenAt({ answerAt: 900 }, 500, true, false)).toBe(900)
  expect(nextSeenAt({ answerAt: 900 }, 500, false, false)).toBe(900)
  expect(nextSeenAt({ answerAt: 900 }, 900, true, false)).toBeUndefined()
  expect(
    nextSeenAt({ answerAt: 900, parentConversationId: 1 }, undefined, true, false),
  ).toBeUndefined()
  expect(nextSeenAt(undefined, undefined, true, false)).toBeUndefined()
})

it('seeds the first seen time while the shown top-level conversation is busy on the Agent surface', () => {
  state.summary = { id: 3, label: 'chat', answerAt: undefined, busy: true }
  state.overview = { 3: { runState: 'working' } }
  run()
  expect(state.keys).toEqual(['ext.conversations.seen'])
  expect(state.set).toHaveLength(1)
  const update = state.set[0] as (previous: Record<string, number>) => Record<string, number>
  expect(update({ 2: 100 })).toEqual({ 2: 100, 3: 0 })
  // A busy follow-up leaves the recorded answer untouched.
  state.seen = { 3: 100 }
  state.summary = { id: 3, label: 'chat', answerAt: 500, busy: true }
  state.set = []
  state.keys = []
  run()
  expect(state.set).toEqual([])
  state.seen = { 3: 500 }
  run()
  expect(state.set).toEqual([])
  // A queued run and a foreground task also count as busy.
  state.seen = { 3: 100 }
  state.overview = { 3: { runState: 'queued' } }
  run()
  expect(state.set).toEqual([])
  state.overview = {}
  state.tasks = { tasks: { a: { conversationId: 3 } } }
  run()
  expect(state.set).toEqual([])
  // A busy conversation beside another surface writes nothing, also when its live state is idle.
  state.tasks = undefined
  state.overview = { 3: { runState: 'working' } }
  state.seen = {}
  state.surface = 'memory'
  run()
  expect(state.set).toEqual([])
  state.overview = { 3: { runState: 'answered' } }
  run()
  expect(state.set).toEqual([])
})

it('records the shown top-level conversation’s latest answer once it is idle', () => {
  run()
  expect(state.keys).toEqual(['ext.conversations.seen'])
  expect(state.deps).toEqual([[3, state.summary, true, false, 500, expect.any(Function)]])
  expect(state.set).toHaveLength(1)
  const update = state.set[0] as (previous: Record<string, number>) => Record<string, number>
  expect(update({ 2: 100 })).toEqual({ 2: 100, 3: 500 })
  // An updater that finds the answer already recorded leaves the record unchanged.
  expect(update({ 3: 500 })).toEqual({ 3: 500 })
  // An idle shown conversation records its answer beside another surface too.
  state.surface = 'memory'
  state.seen = {}
  state.set = []
  run()
  expect(state.set).toHaveLength(1)
  const besideMemory = state.set[0] as (previous: Record<string, number>) => Record<string, number>
  expect(besideMemory({ 3: 0 })).toEqual({ 3: 500 })
})

it('records the answer when the live chat state is idle even though the summary still says busy', () => {
  state.summary = { id: 3, label: 'chat', answerAt: 500, busy: true }
  state.overview = { 3: { runState: 'answered' } }
  state.seen = { 3: 0 }
  run()
  expect(state.set).toHaveLength(1)
  const update = state.set[0] as (previous: Record<string, number>) => Record<string, number>
  expect(update({ 3: 0 })).toEqual({ 3: 500 })

  // A parked chat is idle even while its overview still says working.
  state.overview = { 3: { runState: 'working' } }
  state.parked = new Set([3])
  state.set = []
  run()
  expect(state.set).toHaveLength(1)

  // A background task is not the chat's live work.
  state.parked = undefined
  state.overview = {}
  state.tasks = { tasks: { a: { conversationId: 3, background: true } } }
  state.set = []
  run()
  expect(state.set).toHaveLength(1)

  // A non-chat top-level conversation keeps the summary's busy state for its rule.
  state.tasks = undefined
  state.summary = {
    id: 3,
    label: 'coordinator',
    answerAt: 500,
    busy: true,
    branchOf: { conversationId: 1, at: 1 },
  }
  state.overview = { 3: { runState: 'answered' } }
  state.seen = { 3: 0 }
  state.set = []
  run()
  expect(state.set).toEqual([])

  // A chat that forked from another conversation is not an ordinary chat either.
  state.summary = {
    id: 3,
    label: 'chat',
    answerAt: 500,
    busy: true,
    branchOf: { conversationId: 1, at: 1 },
  }
  run()
  expect(state.set).toEqual([])

  // Another top-level conversation, such as a standing agent, keeps its summary busy state too.
  state.summary = { id: 3, label: 'agent', answerAt: 500, busy: true }
  run()
  expect(state.set).toEqual([])
})

it('records the answer when the summary is idle even though a foreground task is busy', () => {
  state.summary = { id: 3, label: 'chat', answerAt: 500, busy: false }
  state.seen = { 3: 0 }
  state.tasks = { tasks: { a: { conversationId: 3 } } }
  run()
  expect(state.deps).toEqual([[3, state.summary, true, false, 500, expect.any(Function)]])
  expect(state.set).toHaveLength(1)
  const update = state.set[0] as (previous: Record<string, number>) => Record<string, number>
  expect(update({ 3: 0 })).toEqual({ 3: 500 })
})

it('writes nothing for a child conversation, an already seen answer or no shown id', () => {
  state.summary = {
    id: 3,
    label: 'chat',
    answerAt: 500,
    busy: false,
    parentConversationId: 2,
  }
  run()
  expect(state.set).toEqual([])
  state.summary = { id: 3, label: 'chat', answerAt: 500, busy: false }
  state.seen = { 3: 500 }
  run()
  expect(state.set).toEqual([])
  // No summary has arrived yet for the shown conversation.
  state.seen = {}
  state.summary = undefined
  state.keys = []
  run()
  expect(state.keys).toEqual(['ext.conversations.seen'])
  expect(state.set).toEqual([])
  state.id = undefined
  state.keys = []
  run()
  expect(state.keys).toEqual([])
  expect(state.set).toEqual([])
})
