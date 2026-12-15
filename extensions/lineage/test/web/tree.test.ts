/**
 * The lineage sidebar lists: In flight for open branches, and Earlier and Concluded for every other top-level
 * conversation that no section claims, except conversation 1. A branch never nests under a standing agent.
 */
import { createElement as h } from 'react'
import type { EffectCallback, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { BranchRowService } from '../../ui.tsx'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, Record<string, unknown>>,
  claimedSets: [] as ReadonlySet<number>[],
  sidebarState: {} as Record<string, unknown>,
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  actions: {
    switchConversation: () => {},
    showSurface: () => {},
    surface: 'agent',
  },
  toggles: [] as ((open: boolean) => void)[],
  slots: new Map<string, unknown>(),
  branchOpen: true,
  branchEnabled: true,
}))

type Point = { point: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

function holder() {
  const frames = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') && !line.includes('tree.test.ts'))
  return frames.slice(0, 3).join(' ')
}

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (_effect: EffectCallback) => undefined,
  useState: (initial: unknown) => {
    const key = holder()
    if (!state.slots.has(key))
      state.slots.set(key, typeof initial === 'function' ? (initial as () => unknown)() : initial)
    return [
      state.slots.get(key),
      (next: unknown) => {
        state.slots.set(
          key,
          typeof next === 'function'
            ? (next as (value: unknown) => unknown)(state.slots.get(key))
            : next,
        )
      },
    ]
  },
}))
vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format')
  return {
    ...format,
    AllProvided: ({
      point,
      children,
    }: {
      point?: Point
      children: (values: readonly unknown[]) => ReactNode
    }) => children(point?.point === 'conversations.listed' ? state.claimedSets : []),
    api: { action: async () => ({}), compact: async () => ({}) },
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    errorMessage: String,
    events: { emit: () => {} },
    ParkedRuns: { point: 'ultimate.parked' },
    Provided: ({
      point,
      input,
      children,
    }: {
      point?: Point
      input?: unknown
      children: (value: unknown) => ReactNode
    }) => {
      const id = point?.point
      if (id === 'lineage.branch-row' && state.branchEnabled) {
        const service: BranchRowService = {
          isolated: () => false,
          queued: () => undefined,
          open: () => state.branchOpen,
          work: () => undefined,
          menu: () => undefined,
          pending: async () => [],
        }
        void input
        return children(service)
      }
      return children(undefined)
    },
    Slot: () => null,
    useAction: () => ({ data: undefined }),
    useConversation: () => undefined,
    useConversationSummary: () => undefined,
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) =>
      ref.kind === 'ultimate.conversation-overview'
        ? { conversations: state.overview }
        : ref.kind === 'board'
          ? { messages: [] }
          : ref.kind === 'subagents.standing'
            ? {}
            : undefined,
    useEvents: () => undefined,
    useExtensions: () => [],
    useNow: () => 1_000_000,
    useStore: (select: (value: typeof state.store) => unknown) => select(state.store),
    useSystem: () => undefined,
    useTasks: () => undefined,
    useUiState: (_key: string, initial: unknown) => [initial, () => {}],
    useUltimate: () => ({ ...state.actions, surface: state.actions.surface }),
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/components/ui/button', () => ({ Button: pass }))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({
    children,
    onOpenChange,
    ...props
  }: { children?: ReactNode; onOpenChange?: (open: boolean) => void } & Record<
    string,
    unknown
  >) => {
    if (onOpenChange) state.toggles.push(onOpenChange)
    return h('div', props, children)
  },
  CollapsibleContent: pass,
  CollapsibleTrigger: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) =>
    h('button', props, children),
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children?: ReactNode; open?: boolean }) =>
    open ? children : null,
  DialogContent: pass,
  DialogDescription: pass,
  DialogTitle: pass,
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: pass,
  DropdownMenuContent: pass,
  DropdownMenuItem: pass,
  DropdownMenuTrigger: pass,
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  CompactMenu: () => null,
  StandingPhase: () => null,
  StandingRow: pass,
  SubagentFold: ({ conversation }: { conversation: number }) =>
    h('div', { 'data-subagent-fold': conversation }),
  SubagentLines: () => null,
  standingStateOf: () => () => 'idle',
  talkToCoordinator: async () => undefined,
  useCoordinator: () => undefined,
}))
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({
  useShell: () => state.actions,
  useSidebarState: (key: string, initial: unknown) => {
    if (!Object.hasOwn(state.sidebarState, key)) state.sidebarState[key] = initial
    return [state.sidebarState[key], () => {}]
  },
}))
vi.mock('@ultimate/ext/workspaces/landing.tsx', () => ({
  CommitCount: () => null,
  Review: { point: 'workspaces.review' },
}))

import { HistoryContribution, InFlightContribution } from '../../sidebar.tsx'

const conversation = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Conversation ${id}`,
  busy: false,
  ...extra,
})

function render() {
  state.toggles = []
  let html = renderToStaticMarkup(
    h('div', null, h(InFlightContribution), h(HistoryContribution)),
  )
  // Open the Earlier and Concluded folds and render their rows.
  for (const toggle of state.toggles.splice(0)) toggle(true)
  html = renderToStaticMarkup(h('div', null, h(InFlightContribution), h(HistoryContribution)))
  return html
}

beforeEach(() => {
  state.conversations = []
  state.overview = {}
  state.claimedSets = []
  state.sidebarState = {}
  state.store = { view: undefined, requested: undefined }
  state.toggles = []
  state.slots = new Map()
  state.branchOpen = false
  state.branchEnabled = true
})

it('shows only the branch and the unclaimed conversation in the branch lists, never claimed conversations or conversation 1', () => {
  state.conversations = [
    conversation(1, { label: 'agent', title: 'Keeper' }),
    conversation(20, { label: 'agent', title: '@helper' }),
    conversation(21, { label: 'lander', title: '@lander' }),
    conversation(22, { label: 'chat', title: 'Chat' }),
    conversation(23, {
      label: 'thread',
      title: 'Thread',
      branchOf: { conversationId: 22, at: 1 },
    }),
    conversation(24, {
      label: 'coordinator',
      title: 'A branch',
      branchOf: { conversationId: 1, at: 1 },
    }),
    conversation(25, { label: 'automation', title: 'An automation run' }),
  ]
  state.claimedSets = [new Set([20, 21, 22, 23])]
  const html = render()
  expect(html).toContain('data-conversation="24"')
  expect(html).toContain('data-conversation="25"')
  expect(html).toContain('Earlier · 2')
  for (const missing of [1, 20, 21, 22, 23])
    expect(html).not.toContain(`data-conversation="${missing}"`)
})

it('keeps conversation 1 in no list even when nothing claims it', () => {
  state.conversations = [
    conversation(1, { label: 'agent', title: 'Keeper' }),
    conversation(5, { label: 'automation', title: 'An automation run' }),
  ]
  const html = render()
  expect(html).toContain('data-conversation="5"')
  expect(html).not.toContain('data-conversation="1"')
})

it('shows an open branch in In flight, and a concluded conversation in Concluded', () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Open branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
    conversation(30, { label: 'automation', title: 'Concluded run', inputAt: 50 }),
  ]
  state.sidebarState = { concluded: [30], seen: {} }
  state.branchOpen = true
  const html = render()
  expect(html).toContain('data-in-flight="12"')
  expect(html).toContain('Concluded · 1')
  expect(html).toContain('data-conversation="30"')
  expect(html).not.toContain('Earlier ·')
})

it('shows the subagent fold and conversations.under-row under an Earlier branch row', () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Landed work',
      branchOf: { conversationId: 1, at: 1 },
    }),
  ]
  state.claimedSets = [new Set([1])]
  const html = render()
  expect(html).toContain('data-conversation="12"')
  expect(html).toContain('data-subagent-fold="12"')
})
