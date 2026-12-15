/**
 * The composed lineage tree: its structure and slots (`sidebar.top`, `sidebar.under-source`), the summary line,
 * `Seen`, Earlier and Concluded, and a landed branch moving to Earlier and returning to In flight after new input.
 */
import { createElement } from 'react'
import type { EffectCallback, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { BranchRowInput } from '../../ui.tsx'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, Record<string, unknown>>,
  docs: {} as Record<string, unknown>,
  sidebarState: {} as Record<string, unknown>,
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  actions: {
    switchConversation: () => {},
    showSurface: () => {},
    openPanel: () => {},
    surface: 'agent',
  },
  now: 1_000_000,
  summary: undefined as
    | { id: number; answerAt?: number; busy?: boolean; parentConversationId?: number }
    | undefined,
  branchOpen: new Set<number>(),
  coordinator: undefined as { name: string; id?: number } | undefined,
  landings: [] as unknown[],
  workspaceIndex: {
    items: {},
    queue: [],
    landers: {},
    landerConversations: {},
    results: {},
  } as unknown,
  ultimateRow: null as ReactNode,
  sidebarTop: null as ReactNode,
  underSource: null as ReactNode,
  effects: [] as EffectCallback[],
}))

const hooks = vi.hoisted(() => ({
  useBranchRow: undefined as unknown as (input: BranchRowInput) => unknown,
}))

type Point = { point: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effect: EffectCallback) => state.effects.push(effect),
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
    }) =>
      children(
        point?.point === 'sidebar.unlisted'
          ? [new Set()]
          : point?.point === 'sidebar.under-ultimate'
            ? []
            : [],
      ),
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
      if (id === 'lineage.branch-row') return children(hooks.useBranchRow(input as BranchRowInput))
      if (id === 'lineage.ultimate-row') return children(state.ultimateRow)
      if (id === 'lineage.lander-row') return children(undefined)
      return children(undefined)
    },
    Slot: ({ name }: { name: string }) => (name === 'sidebar.top' ? state.sidebarTop : null),
    useAction: () => ({
      data: undefined,
      error: undefined,
      loading: false,
      refetch: async () => undefined,
    }),
    useConversation: () => undefined,
    useConversationSummary: () => state.summary,
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) =>
      ref.kind === 'messages'
        ? { messages: [], next: 1 }
        : ref.kind === 'subagents.standing'
          ? (state.docs['subagents.standing'] ?? {})
          : ref.kind === 'lineage.memory'
            ? { memories: {} }
            : undefined,
    useEvents: () => undefined,
    useExtensions: () => [],
    useNow: () => state.now,
    useSidebarState: (key: string, initial: unknown) => {
      if (!Object.hasOwn(state.sidebarState, key)) state.sidebarState[key] = initial
      return [
        state.sidebarState[key],
        (next: unknown) => {
          state.sidebarState[key] =
            typeof next === 'function'
              ? (next as (value: unknown) => unknown)(state.sidebarState[key])
              : next
        },
      ]
    },
    useStore: (select: (value: typeof state.store) => unknown) => select(state.store),
    useSystem: () => ({
      project: { name: 'app', root: '/home/node/app' },
      machine: { home: '/home/node' },
    }),
    useTasks: () => undefined,
    useUiState: (_key: string, initial: unknown) => [initial, () => {}],
    useUltimate: () => state.actions,
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/components/ui/button', () => ({ Button: pass }))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: pass,
  CollapsibleContent: pass,
  CollapsibleTrigger: pass,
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
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  AgentMark: () => null,
  ConcludeAction: { extension: 'conversations', name: 'conclude' },
  ConversationPhase: { point: 'conversations.phase' },
  FeatureTag: () => null,
  RenameAction: { extension: 'conversations', name: 'rename' },
  ResumeAction: { extension: 'conversations', name: 'resume' },
  SummaryHistory: pass,
  hiddenConversationIds: (_conversations: unknown, ids: number[]) => new Set(ids),
  useAgentTitle: (name: string) => ({ title: name, brand: name === 'ultimate' }),
  useOverview: () => state.overview,
  useStandingName: () => undefined,
}))
vi.mock('@ultimate/ext/messages/ui.tsx', async () => {
  const data = await import('@ultimate/ext/messages/data.tsx')
  return {
    MessagesDoc: { kind: 'messages' },
    StateMark: () => null,
    conversationState: data.conversationState,
    emptyMessages: data.emptyMessages,
    isSettledState: () => false,
    settledState: {},
    stateTone: data.stateTone,
    stateWord: data.stateWord,
  }
})
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  RunName: () => null,
  StandingDoc: { kind: 'subagents.standing' },
  talkToCoordinator: async () => undefined,
  useCoordinator: () => state.coordinator,
}))
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({
  UnderRow: ({ id }: { id: number }) =>
    state.underSource === null
      ? null
      : createElement('div', { 'data-under-source': id }, state.underSource),
  UnderUltimate: { point: 'sidebar.under-ultimate' },
  Unlisted: { point: 'sidebar.unlisted' },
  useShell: () => state.actions,
  useSidebarState: (key: string, initial: unknown) => {
    if (!Object.hasOwn(state.sidebarState, key)) state.sidebarState[key] = initial
    return [
      state.sidebarState[key],
      (next: unknown) => {
        state.sidebarState[key] =
          typeof next === 'function'
            ? (next as (value: unknown) => unknown)(state.sidebarState[key])
            : next
      },
    ]
  },
}))
vi.mock('@ultimate/ext/workspaces/data.tsx', () => ({
  useWorkspaceIndex: () => state.workspaceIndex,
}))
vi.mock('@ultimate/ext/workspaces/landed.tsx', () => ({ useLandings: () => state.landings }))
vi.mock('@ultimate/ext/workspaces/landing.tsx', () => ({
  CommitCount: () => null,
  Review: { point: 'workspaces.review' },
}))
vi.mock('@ultimate/ext/coding-tools/ui.tsx', () => ({ Committed: { name: 'committed' } }))

import { Conversations, Seen } from '../../sidebar.tsx'
import { useBranchRow } from '@ultimate/ext/workspaces/branch-row.tsx'

hooks.useBranchRow = useBranchRow

const chat = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  inputAt: 100,
  busy: false,
  ...extra,
})
const branch = chat(12, {
  label: 'coordinator',
  title: 'Landed work',
  branchOf: { conversationId: 99, at: 1 },
  inputAt: 3_000,
})

function render() {
  state.effects.length = 0
  const html = renderToStaticMarkup(
    createElement('div', null, createElement(Conversations), createElement(Seen)),
  )
  for (const effect of state.effects.splice(0)) effect()
  return html
}

beforeEach(() => {
  state.conversations = [chat(3, { title: 'Plan' }), chat(20, { title: 'Old concluded' }), branch]
  state.overview = { 3: { summary: 'The summary line', summaryStatus: 'done' } }
  state.docs = {}
  state.sidebarState = { concluded: [20], seen: {}, expanded: [] }
  state.store = { view: { conversation: { id: 3 } }, requested: 3 }
  state.now = 1_000_000
  state.summary = { id: 3, answerAt: 500, busy: false }
  state.landings = [
    { type: 'landed', entry: 5, at: 2_000, sha: 'b', base: 'a', commits: 1, from: 12, lander: 9 },
  ]
  state.workspaceIndex = {
    items: {},
    queue: [],
    landers: {},
    landerConversations: { '/repo': 9 },
    results: {
      landed: {
        outcome: 'landed',
        conversationId: 12,
        lander: 9,
        sha: 'b',
        steps: [{ step: 'landed', at: 2_000 }],
        at: 2_000,
        target: 'main',
        tip: 't',
        divergence: 'None',
      },
    },
  }
  state.ultimateRow = null
  state.coordinator = undefined
  state.sidebarTop = createElement('div', { 'data-scheduled': true, key: 'scheduled' }, 'Scheduled')
  state.underSource = createElement('span', { 'data-thread-row': true, key: 'thread' }, 'Thread')
  state.effects = []
})

it('keeps the tree structure, slots, summary, Seen, Earlier and Concluded, and moves a landed branch to Earlier', () => {
  const open = render()
  // The project bar, the sidebar.top slot and the sidebar.under-source rows.
  expect(open).toContain('aria-label="Project"')
  expect(open).toContain('data-project-swatch')
  expect(open).toContain('data-scheduled')
  expect(open).toContain('data-under-source="12"')
  expect(open).toContain('data-thread-row')
  // The open branch sits in In flight, with its subagent rows under its own row.
  expect(open).toContain('data-in-flight="12"')
  expect(open).toContain('Landed work')
  expect(open).toContain('data-under-source="12"')
  // Its summary line shows for the shown conversation.
  expect(open).toContain('data-summary-conversation="3"')
  expect(open).toContain('The summary line')
  // Seen stored the shown conversation's latest answer once idle.
  expect(state.sidebarState.seen).toMatchObject({ 3: 500 })
  // The landed branch moved to Earlier when it is no longer open: it leaves In flight and Earlier grows.
  state.conversations = [
    chat(3, { title: 'Plan' }),
    chat(20, { title: 'Old concluded' }),
    chat(12, {
      label: 'coordinator',
      title: 'Landed work',
      branchOf: { conversationId: 99, at: 1 },
      inputAt: 1_000,
    }),
  ]
  const landed = render()
  expect(landed).not.toContain('data-in-flight="12"')
  expect(landed).toContain('Earlier · 2')
  expect(landed).toContain('Concluded · 1')
  // A later input reopens it: the branch returns to In flight from the same landing and the later input timestamp.
  state.conversations = [chat(3, { title: 'Plan' }), chat(20, { title: 'Old concluded' }), branch]
  const renewed = render()
  expect(renewed).toContain('data-in-flight="12"')
  expect(renewed).toContain('Landed work')
})

it('keeps the subagent and under-source rows of a bound @ultimate under its provided row', () => {
  state.conversations = [
    chat(1, { label: 'agent', title: '@ultimate' }),
    chat(2, { label: 'worker', title: 'Child', parentConversationId: 1, ownerTaskId: 5 }),
  ]
  state.docs = { 'subagents.standing': { ultimate: 1 } }
  state.coordinator = { name: 'ultimate', id: 1 }
  state.ultimateRow = createElement(
    'div',
    { 'data-ultimate-row': true, key: 'ultimate' },
    '@ultimate',
  )
  state.sidebarState = { concluded: [], seen: {}, expanded: [] }
  state.store = { view: { conversation: { id: 1 } }, requested: 1 }
  const html = render()
  expect(html).toContain('data-ultimate-row')
  expect(html).toContain('Sub-agents · 1')
  expect(html).toContain('data-under-source="1"')
})
