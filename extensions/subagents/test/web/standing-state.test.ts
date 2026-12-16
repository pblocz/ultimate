import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  api: { action: () => new Promise(() => {}) },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  ParkedRuns: { point: 'ultimate.parked' },
  Provided: ({ children }: { children?: () => unknown }) => children?.(),
  useConversations: () => [],
  useDocOf: () => ({}),
  useUiState: () => [[], () => {}],
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', async () => {
  const stateModule = await import('@ultimate/lib/message-state.ts')
  return {
    AgentMark: () => null,
    ConversationPhase: { point: 'conversations.phase' },
    StateMark: () => null,
    conversationState: stateModule.conversationState,
    isSettledState: stateModule.isSettledState,
    settledState: stateModule.settledState,
    stateTone: stateModule.stateTone,
    stateWord: stateModule.stateWord,
    useAgentTitle: (name: string) => ({ title: name, brand: false }),
    useOverview: () => ({}),
    useShownId: () => undefined,
  }
})
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children }: { children?: unknown }) => children ?? null,
  CollapsibleContent: ({ children }: { children?: unknown }) => children ?? null,
  CollapsibleTrigger: ({ children }: { children?: unknown }) => children ?? null,
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children?: unknown }) => children ?? null,
  DropdownMenuContent: ({ children }: { children?: unknown }) => children ?? null,
  DropdownMenuItem: ({ children }: { children?: unknown }) => children ?? null,
  DropdownMenuTrigger: ({ children }: { children?: unknown }) => children ?? null,
}))

import { standingStateOf } from '../../rows.tsx'

/** @ultimate is conversation 1, and conversation 5 asked a card with the user. */
const stateOf = standingStateOf(1, {}, new Set(), {
  messages: [{ from: 5, to: 'user', reply: true, state: 'delivered' }],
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
  const answered = standingStateOf(1, { 5: { runState: 'error' } }, new Set(), {
    messages: [],
  })
  expect(answered({ id: 1 }, false)).toBe('idle')
  expect(answered({ id: 5 }, false)).toBe('failed')
  expect(answered({ id: 7 }, false)).toBe('idle')
})
