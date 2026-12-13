import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { standingStateOf } from '../../sidebar.tsx'

// No live store in the static import; the rule under test reads only what it is given.
vi.mock('@/sdk/client', () => ({}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  api: { action: () => new Promise(() => {}) },
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  Provided: ({ children }: { children: () => ReactNode }) => children(),
  useConversations: () => [],
  useDocOf: () => ({}),
  useStore: () => undefined,
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
}))

/** @ultimate is conversation 1, and conversation 5 asked a card with the user. */
const stateOf = standingStateOf({
  ultimateId: 1,
  runStates: {},
  parked: new Set(),
  log: {
    messages: [
      { id: 1, from: 5, to: 'user', text: 'Question', at: 0, reply: true, state: 'delivered' },
    ],
    next: 2,
  },
})

it("gives @ultimate's row its own state, never another conversation's card", () => {
  // The bug: @ultimate's row said `waits on you` for a card that conversation 5 asked.
  expect(stateOf({ id: 1 }, true)).toBe('working')
  expect(stateOf({ id: 1 }, false)).toBe('idle')
  // The card stays on the row of the conversation that asked it.
  expect(stateOf({ id: 5 }, false)).toBe('waits')
})

it('idles a standing row that has no conversation yet, since it asked no card', () => {
  expect(stateOf(undefined, true)).toBe('idle')
})

it('reads the run state of the conversation it shows', () => {
  const answered = standingStateOf({
    ultimateId: 1,
    runStates: { 5: { runState: 'error' } },
    parked: new Set(),
    log: { messages: [], next: 1 },
  })
  expect(answered({ id: 1 }, false)).toBe('idle')
  expect(answered({ id: 5 }, false)).toBe('failed')
  expect(answered({ id: 7 }, false)).toBe('idle')
})
