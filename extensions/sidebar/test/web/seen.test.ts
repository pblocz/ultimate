/** Seen records the shown top-level conversation's latest answer once it is idle. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  id: 3 as number | undefined,
  summary: undefined as
    | { id: number; answerAt?: number; busy?: boolean; parentConversationId?: number }
    | undefined,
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
  useConversationSummary: () => state.summary,
  useStore: (select: (value: { view?: { conversation: { id: number } } }) => unknown) =>
    select(state.id === undefined ? {} : { view: { conversation: { id: state.id } } }),
}))
vi.mock('../../state.tsx', () => ({
  useSidebarState: (key: string, initial: unknown) => {
    state.keys.push(key)
    return [state.seen ?? initial, (next: unknown) => state.set.push(next)]
  },
}))

import { Seen } from '../../seen.tsx'

const run = () => {
  state.effects.length = 0
  renderToStaticMarkup(h(Seen))
  for (const effect of state.effects.splice(0)) effect()
}

beforeEach(() => {
  state.id = 3
  state.summary = { id: 3, answerAt: 500, busy: false }
  state.seen = {}
  state.set = []
  state.effects = []
  state.deps = []
  state.keys = []
})

it('records the shown top-level conversation’s answer once it is idle', () => {
  run()
  expect(state.keys).toEqual(['seen'])
  expect(state.set).toHaveLength(1)
  expect(state.deps).toEqual([[3, 500, state.seen, expect.any(Function)]])
  // The updater writes the answer at the shown id.
  const update = state.set[0] as (previous: Record<string, number>) => Record<string, number>
  expect(update({ 2: 100 })).toEqual({ 2: 100, 3: 500 })
})

it('writes nothing while busy, for a child, for an already seen answer or with no shown id', () => {
  state.summary = { id: 3, answerAt: 500, busy: true }
  run()
  expect(state.set).toEqual([])
  state.seen = { 3: 100 }
  run()
  expect(state.set).toEqual([])
  state.seen = {}
  state.summary = { id: 3, answerAt: 500, busy: false, parentConversationId: 2 }
  run()
  expect(state.set).toEqual([])
  state.summary = { id: 3, answerAt: 500, busy: false }
  state.seen = { 3: 500 }
  run()
  expect(state.set).toEqual([])
  state.seen = {}
  state.id = undefined
  run()
  expect(state.set).toEqual([])
})
