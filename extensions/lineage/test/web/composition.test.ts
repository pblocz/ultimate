/**
 * The moved project UI composes without the coding-workflow facet: the lineage tree with the supercoordinator
 * @ultimate row and the workspaces lander row, the project bar's Memory button, and the ordinary conversation list.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { LanderRowInput, UltimateRowInput } from '../../ui.tsx'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, Record<string, unknown>>,
  sidebarState: {} as Record<string, unknown>,
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  actions: {
    surface: 'agent',
    switchConversation: () => {},
    showSurface: (surface: string) => {
      state.shown.push(surface)
    },
    openPanel: () => {},
  },
  shown: [] as string[],
  now: 1_000_000,
  coordinator: { name: 'ultimate', id: 1 } as { name: string; id?: number } | undefined,
  workspaceIndex: {
    items: {},
    queue: [],
    landers: {},
    landerConversations: { '/repo': 9 },
    results: {},
  },
  landings: [] as unknown[],
  read: {
    get: () => ({ data: [] as unknown[], loading: false, settled: true }),
    subscribe: () => () => {},
    use: () => () => {},
    refetch: async () => undefined,
    repoll: () => {},
  },
}))

const hooks = vi.hoisted(() => ({
  useUltimateRow: undefined as unknown as (input: UltimateRowInput) => ReactNode,
  useLanderRow: undefined as unknown as (input: LanderRowInput) => ReactNode,
}))

type Point = { point: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
  useEffect: () => undefined,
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
    }) => children(point?.point === 'sidebar.unlisted' ? [new Set()] : []),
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
      if (id === 'lineage.ultimate-row')
        return children(hooks.useUltimateRow(input as UltimateRowInput))
      if (id === 'lineage.lander-row') return children(hooks.useLanderRow(input as LanderRowInput))
      return children(undefined)
    },
    Slot: () => null,
    useAction: () => ({
      data: undefined,
      error: undefined,
      loading: false,
      refetch: async () => undefined,
    }),
    useConversation: () => undefined,
    useConversationSummary: () => undefined,
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) =>
      ref.kind === 'ultimate.workspaces'
        ? state.workspaceIndex
        : ref.kind === 'messages'
          ? { messages: [], next: 1 }
          : ref.kind === 'subagents.standing'
            ? { ultimate: 1 }
            : ref.kind === 'lineage.memory'
              ? { memories: {} }
              : undefined,
    useEvents: () => undefined,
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
      extensions: [],
    }),
    useTasks: () => undefined,
    useUiState: (_key: string, initial: unknown) => [initial, () => {}],
    useUltimate: () => state.actions,
    useViewport: () => 'desktop',
  }
})
vi.mock('@/sdk/client', () => ({
  reads: { get: () => state.read },
  store: { notify: () => {} },
}))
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
    AgentName: () => null,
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
vi.mock('@ultimate/ext/workspaces/landing.tsx', () => ({
  CommitCount: ({ count }: { count: number }) =>
    createElement('span', null, `${count} commit${count === 1 ? '' : 's'}`),
  Review: { point: 'workspaces.review' },
}))
vi.mock('@ultimate/ext/coding-tools/ui.tsx', () => ({ Committed: { name: 'committed' } }))

import { useOpenMemory } from '../../ui.tsx'
import { Conversations } from '../../sidebar.tsx'
import { OrdinaryConversations } from '@ultimate/ext/sidebar/ordinary.tsx'
import { useLanderRow } from '@ultimate/ext/workspaces/landed.tsx'
import { useUltimateRow } from '@ultimate/ext/supercoordinator/ultimate-row.tsx'

hooks.useUltimateRow = useUltimateRow
hooks.useLanderRow = useLanderRow

const conversation = (id: number, label: string, title: string): ConversationSummary => ({
  id,
  label,
  title,
  inputAt: 100 - id,
  busy: false,
})

beforeEach(() => {
  state.conversations = [
    conversation(3, 'chat', 'Plan the trip'),
    conversation(1, 'agent', '@ultimate'),
    conversation(9, 'lander', '@lander'),
  ]
  state.overview = {}
  state.sidebarState = { concluded: [], seen: {}, expanded: [] }
  state.store = { view: { conversation: { id: 3 } }, requested: 3 }
  state.actions.surface = 'agent'
  state.shown = []
  state.now = 1_000_000
  state.coordinator = { name: 'ultimate', id: 1 }
  state.workspaceIndex = {
    items: {},
    queue: [],
    landers: {},
    landerConversations: { '/repo': 9 },
    results: {},
  }
  state.landings = []
})

it('renders the moved project UI with the lineage, supercoordinator and workspaces providers, and the ordinary list', () => {
  expect(existsSync(resolve('extensions/coding-workflow/web.tsx'))).toBe(false)
  const html = renderToStaticMarkup(
    createElement('div', null, createElement(Conversations), createElement(OrdinaryConversations)),
  )
  // The project bar with its Memory button.
  expect(html).toContain('aria-label="Project"')
  expect(html).toContain('data-project-memory="1"')
  // The @ultimate row from supercoordinator, the project tree, and a lander row from workspaces.
  expect(html).toContain('data-standing="ultimate"')
  expect(html).toContain('aria-label="Conversations"')
  expect(html).toContain('data-lander-row="lander"')
  // The ordinary conversation list with the chat.
  expect(html).toContain('aria-label="Ordinary conversations"')
  expect(html).toContain('New conversation')
  expect(html).toContain('Plan the trip')
})

it('opens the Memory surface from the project bar’s memory opener', () => {
  const read = vi.fn<(opener: (slug?: string) => void) => void>()
  function Capture() {
    read(useOpenMemory())
    return null
  }
  renderToStaticMarkup(createElement(Capture))
  const opener = read.mock.lastCall![0]
  opener()
  expect(state.shown).toEqual(['memory'])
  opener('a-slug')
  expect(state.shown).toEqual(['memory', 'memory'])
})
