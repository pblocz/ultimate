/**
 * The @ultimate row of the project tree: `supercoordinator` provides `lineage.ultimate-row`, the row shows @ultimate's
 * own state, and the lineage tree keeps the `sidebar.under-ultimate` rows under it, also without this provider.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  coordinator: undefined as { name: string; id?: number } | undefined,
  overview: {} as Record<number, { runState?: string; feature?: string; activity?: string }>,
  conversations: [] as ConversationSummary[],
  docs: {} as Record<string, unknown>,
  underRows: [] as ReactNode[],
  ultimateRow: undefined as ReactNode,
  sidebarState: {} as Record<string, unknown>,
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  actions: {
    switchConversation: () => {},
    showSurface: () => {},
    openPanel: () => {},
    focusComposer: () => {},
    closePanel: () => {},
    togglePanel: () => {},
    toggleSidebar: () => {},
    runCommand: () => {},
    open: () => {},
    close: () => {},
    openPalette: () => {},
    setTheme: () => {},
  },
  now: 1_000,
}))

type Point = { point: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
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
            ? state.underRows
            : [],
      ),
    api: { action: async () => ({}) },
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    defineWebExtension: (facet: unknown) => facet,
    ErrorReport: { point: 'ultimate.errorReport' },
    events: { emit: () => {} },
    insertIntoComposer: () => {},
    ParkedRuns: { point: 'ultimate.parked' },
    provide: (point: Point, use: unknown) => ({ point: point.point, use }),
    Provided: ({ point, children }: { point?: Point; children: (value: unknown) => ReactNode }) =>
      children(point?.point === 'lineage.ultimate-row' ? state.ultimateRow : undefined),
    Slot: () => null,
    useAction: () => ({ data: undefined }),
    useConversation: () => undefined,
    useConversationSummary: () => undefined,
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) => state.docs[ref.kind],
    useEvent: () => {},
    useEvents: () => undefined,
    useExtensionUiState: () => [0, () => {}],
    useExtensions: () => [],
    useModels: () => undefined,
    useNow: () => state.now,
    useSidebarState: (key: string, initial: unknown) => [
      Object.hasOwn(state.sidebarState, key) ? state.sidebarState[key] : initial,
      () => {},
    ],
    useStore: (select: (value: typeof state.store) => unknown) => select(state.store),
    useSystem: () => undefined,
    useTasks: () => undefined,
    useUiState: (_key: string, initial: unknown) => [initial, () => {}],
    useUltimate: () => state.actions,
    useViewport: () => 'desktop',
    WaitingQuestions: { point: 'ultimate.waitingQuestions' },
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
  Dialog: pass,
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
  AgentTitle: () => null,
  ConcludeAction: { extension: 'conversations', name: 'conclude' },
  ConversationPhase: { point: 'conversations.phase' },
  FeatureTag: () => null,
  RenameAction: { extension: 'conversations', name: 'rename' },
  ResumeAction: { extension: 'conversations', name: 'resume' },
  SummaryHistory: pass,
  hiddenConversationIds: () => new Set(),
  useAgentTitle: (name: string) => ({ title: name, brand: name === 'ultimate' }),
  useOverview: () => state.overview,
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
    waitingOnUser: data.waitingOnUser,
  }
})
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  OpenCoordinatorAction: { extension: 'subagents', name: 'openCoordinator' },
  RunName: () => null,
  StandingDoc: { kind: 'subagents.standing' },
  talkToCoordinator: async () => undefined,
  useCoordinator: () => state.coordinator,
}))
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({
  UnderRow: () => null,
  UnderUltimate: { point: 'sidebar.under-ultimate' },
  Unlisted: { point: 'sidebar.unlisted' },
  useShell: () => state.actions,
  useSidebarState: (key: string, initial: unknown) => [
    Object.hasOwn(state.sidebarState, key) ? state.sidebarState[key] : initial,
    () => {},
  ],
}))

import { Conversations } from '@ultimate/ext/lineage/sidebar.tsx'
import { useUltimateRow } from '../../ultimate-row.tsx'

const conversation = (extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id: 1,
  label: 'agent',
  title: '@ultimate',
  busy: false,
  ...extra,
})
const card = (from: number) => ({
  id: 1,
  from,
  to: 'user',
  text: 'Which path?',
  at: 0,
  reply: true,
  state: 'delivered',
})
/** The row the provider returns for `input`, rendered as the sidebar renders it. */
function row(input: Parameters<typeof useUltimateRow>[0]) {
  function Probe() {
    return useUltimateRow(input)
  }
  return renderToStaticMarkup(h(Probe))
}

beforeEach(() => {
  state.coordinator = { name: 'ultimate', id: 1 }
  state.overview = {}
  state.conversations = []
  state.docs = {}
  state.underRows = []
  state.ultimateRow = undefined
  state.sidebarState = {}
  state.store = { view: undefined, requested: undefined }
  state.now = 1_000
})

it('provides lineage.ultimate-row from the supercoordinator facet', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as {
    provides: { point: string; use: unknown }[]
  }
  expect(facet.provides.find((entry) => entry.point === 'lineage.ultimate-row')?.use).toBe(
    useUltimateRow,
  )
})

it('shows @ultimate working, idle or waits on you only for its own open card, and idles with no conversation', () => {
  // A card another conversation asked does not make @ultimate wait.
  state.docs.messages = { messages: [card(5)], next: 2 }
  expect(
    row({ conversation: conversation(), busy: true, parked: false, shown: false, now: 1000 }),
  ).toContain('working')
  // Its own open card outranks its work.
  state.docs.messages = { messages: [card(1)], next: 2 }
  expect(
    row({ conversation: conversation(), busy: true, parked: false, shown: false, now: 1000 }),
  ).toContain('waits on you')
  state.docs.messages = { messages: [], next: 1 }
  expect(
    row({ conversation: conversation(), busy: false, parked: false, shown: false, now: 1000 }),
  ).toContain('>idle<')
  const noConversation = row({ busy: true, parked: false, shown: false, now: 1000 })
  expect(noConversation).toContain('>idle<')
  expect(noConversation).not.toContain('data-conversation')
})

it('draws sidebar.under-ultimate rows under the @ultimate row, also with no supercoordinator provider', () => {
  const inbox = h('span', { 'data-inbox': 2, key: 'inbox' }, 'Inbox 2')
  state.underRows = [inbox]
  state.conversations = [conversation()]
  state.docs['subagents.standing'] = { ultimate: 1 }
  state.ultimateRow = h('div', { 'data-ultimate-row': true, key: 'ultimate' }, '@ultimate')
  const withProvider = renderToStaticMarkup(h(Conversations))
  expect(withProvider).toContain('data-ultimate-row')
  expect(withProvider).toContain('data-inbox="2"')
  expect(withProvider.indexOf('data-ultimate-row')).toBeLessThan(withProvider.indexOf('data-inbox'))

  state.coordinator = undefined
  state.ultimateRow = undefined
  state.conversations = []
  state.docs = {}
  const withoutProvider = renderToStaticMarkup(h(Conversations))
  expect(withoutProvider).toContain('data-inbox="2"')
  expect(withoutProvider).not.toContain('data-ultimate-row')
  expect(withoutProvider).not.toContain('data-standing="ultimate"')
})
