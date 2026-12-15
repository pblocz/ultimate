/**
 * The moved project UI composes without the coding-workflow facet: the lineage tree with the supercoordinator
 * @ultimate row and the workspaces lander row, the project bar's Memory button, and the ordinary conversation list.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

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
    get: () => ({ data: state.landings, loading: false, settled: true }),
    subscribe: () => () => {},
    use: () => () => {},
    refetch: async () => undefined,
    repoll: () => {},
  },
  provisions: [] as { point: string; use: unknown }[],
  memories: {} as Record<string, unknown>,
  facets: [] as { name: string; extension?: { surfaces?: { id: string }[] } }[],
  records: [] as { type: unknown; props: Record<string, unknown> }[],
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
vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const jsx = real.jsx as unknown as (...args: unknown[]) => unknown
  const jsxs = real.jsxs as unknown as (...args: unknown[]) => unknown
  const record = (type: unknown, props: unknown) => {
    if (typeof type === 'string')
      state.records.push({ type, props: (props ?? {}) as Record<string, unknown> })
  }
  return {
    ...real,
    jsx: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsx(type, props, key)
    },
    jsxs: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsxs(type, props, key)
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-dev-runtime')>()
  const jsxDEV = real.jsxDEV as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key: unknown, dev: unknown, ...rest: unknown[]) => {
      if (typeof type === 'string')
        state.records.push({ type, props: (props ?? {}) as Record<string, unknown> })
      return jsxDEV(type, props, key, dev, ...rest)
    },
  }
})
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
    column: () => '',
    ComposerModes: { point: 'ultimate.composerModes' },
    definePoint: (point: string) => ({ point }),
    defineWebExtension: (facet: unknown) => facet,
    errorMessage: String,
    ErrorReport: { point: 'ultimate.errorReport' },
    events: { emit: () => {} },
    Header: () => null,
    insertIntoComposer: () => {},
    LandingMark: { point: 'ultimate.landingMark' },
    ParkedRuns: { point: 'ultimate.parked' },
    ProjectLabel: { point: 'ultimate.projectLabel' },
    provide: (point: Point, use: unknown) => ({ point: point.point, use }),
    Provided: ({
      point,
      input,
      children,
    }: {
      point?: Point
      input?: unknown
      children: (value: unknown) => ReactNode
    }) => {
      const provision = state.provisions.find((entry) => entry.point === point?.point)
      const id = point?.point
      if (
        provision &&
        (id === 'lineage.branch-row' ||
          id === 'lineage.ultimate-row' ||
          id === 'lineage.lander-row')
      )
        return children((provision.use as (value: unknown) => unknown)(input))
      return children(undefined)
    },
    Sidebar: () => null,
    Slot: () => null,
    StatusLine: () => null,
    useAction: () => ({
      data: undefined,
      error: undefined,
      loading: false,
      refetch: async () => undefined,
    }),
    useConversation: () => undefined,
    useConversationSummary: () => undefined,
    useConversations: () => state.conversations,
    useExtensions: () => state.facets,
    useDocOf: (_conversation: number, ref: { kind: string }) =>
      ref.kind === 'ultimate.workspaces'
        ? state.workspaceIndex
        : ref.kind === 'messages'
          ? { messages: [], next: 1 }
          : ref.kind === 'subagents.standing'
            ? { ultimate: 1 }
            : ref.kind === 'lineage.memory'
              ? { memories: state.memories }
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
    useTranscript: () => [],
    WaitingQuestions: { point: 'ultimate.waitingQuestions' },
    Wordmark: () => null,
  }
})
vi.mock('@/sdk/client', () => ({
  reads: { get: () => state.read },
  store: { notify: () => {} },
}))
vi.mock('@/components/ai/message', () => ({ MentionText: () => null, MessageResponse: () => null }))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: pass,
  TooltipContent: pass,
  TooltipTrigger: pass,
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
  ConversationRef: () => null,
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
    waitingOnUser: data.waitingOnUser,
  }
})
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  ChildBadge: { point: 'subagents.childBadge' },
  ChildResult: { point: 'subagents.childResult' },
  OpenCoordinatorAction: { extension: 'subagents', name: 'openCoordinator' },
  RunName: () => null,
  StandingDoc: { kind: 'subagents.standing' },
  talkToCoordinator: async () => undefined,
  useCoordinator: () => state.coordinator,
}))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  ModelTargetPoint: { point: 'models.target' },
}))
vi.mock('@ultimate/ext/lineage/branchmode.tsx', () => ({
  BranchFolderPicker: () => null,
  useBranchMode: () => undefined,
  useBranchTarget: () => undefined,
}))
vi.mock('@ultimate/ext/lineage/calls.tsx', () => ({
  MemoryCall: () => null,
  NotifyCall: () => null,
  RememberCall: () => null,
}))
vi.mock('@ultimate/ext/workspaces/data.tsx', () => ({
  useWorkspaceIndex: () => state.workspaceIndex,
}))
vi.mock('@ultimate/ext/workspaces/landing-mark.tsx', () => ({
  useLandingMark: () => undefined,
}))
vi.mock('@ultimate/ext/workspaces/log.tsx', () => ({
  LanderLogEntry: () => null,
  LanderReport: () => null,
  WorkspaceCall: () => null,
}))
vi.mock('@ultimate/ext/workspaces/child.tsx', () => ({
  IsolateBadge: () => null,
  Landed: () => null,
}))
vi.mock('@ultimate/ext/workspaces/project-label.ts', () => ({ worktreeLabel: () => undefined }))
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
  LandedAt: () => null,
  LandingCard: () => null,
  Review: { point: 'workspaces.review' },
  useGithubRepo: () => null,
}))
vi.mock('@ultimate/ext/coding-tools/ui.tsx', () => ({ Committed: { name: 'committed' } }))

import { useOpenMemory } from '@ultimate/ext/memory/ui.tsx'
import lineageFacet from '../../web.tsx'
import { OrdinaryConversations } from '@ultimate/ext/sidebar/ordinary.tsx'
import supercoordinatorFacet from '@ultimate/ext/supercoordinator/web.tsx'
import workspacesFacet from '@ultimate/ext/workspaces/web.tsx'

type Facet = {
  provides?: { point: string; use: unknown }[]
  slots?: { sidebar?: { component: ComponentType; order?: number }[] }
}
const facets = [lineageFacet, supercoordinatorFacet, workspacesFacet] as unknown as Facet[]
state.provisions = facets.flatMap((facet) => facet.provides ?? [])
const Tree = (facets[0].slots?.sidebar ?? []).find((item) => item.order === 100)!.component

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
  state.memories = {}
  state.facets = [
    { name: 'loading' },
    { name: 'settings', extension: { surfaces: [{ id: 'settings' }] } },
    { name: 'memory', extension: { surfaces: [{ id: 'memory' }] } },
  ]
  state.records = []
})

it('renders the moved project UI with the lineage, supercoordinator and workspaces providers, and the ordinary list', () => {
  expect(existsSync(resolve('extensions/coding-workflow/web.tsx'))).toBe(false)
  const html = renderToStaticMarkup(
    createElement('div', null, createElement(Tree), createElement(OrdinaryConversations)),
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

it('shows the project bar memory button with its count while memory is enabled, and hides it with memory disabled', () => {
  state.memories = {
    one: { kind: 'fact', line: 'One fact', body: 'One fact, in full.', updated: 1 },
    two: { kind: 'decision', line: 'Two', body: 'Two, in full.', updated: 2 },
  }
  const enabled = renderToStaticMarkup(
    createElement('div', null, createElement(Tree), createElement(OrdinaryConversations)),
  )
  expect(enabled).toContain('data-project-memory="1"')
  expect(enabled).toContain('aria-label="Open the project memory, 2 memories"')
  expect(enabled).toContain('flex h-6')
  const projectButton = () =>
    state.records.findLast(
      (item) => item.type === 'button' && item.props['data-project-memory'] !== undefined,
    )!
  expect(projectButton().props['aria-current']).toBeUndefined()
  ;(projectButton().props as { onClick: () => void }).onClick()
  expect(state.shown).toEqual(['memory'])
  // While the Memory surface is the shown one, the button is marked as the current page.
  state.actions.surface = 'memory'
  renderToStaticMarkup(
    createElement('div', null, createElement(Tree), createElement(OrdinaryConversations)),
  )
  expect(projectButton().props['aria-current']).toBe('page')
  expect(String(projectButton().props.className)).toContain('bg-sidebar-accent text-foreground')
  // With memory disabled, or another surface shown, the button is absent or not current.
  state.facets = [
    { name: 'loading' },
    { name: 'bare', extension: {} },
    { name: 'empty', extension: { surfaces: [] } },
    { name: 'settings', extension: { surfaces: [{ id: 'settings' }] } },
  ]
  const disabled = renderToStaticMarkup(
    createElement('div', null, createElement(Tree), createElement(OrdinaryConversations)),
  )
  expect(disabled).not.toContain('data-project-memory')
  state.facets = [
    { name: 'memory', extension: { surfaces: [{ id: 'memory' }] } },
  ]
  state.actions.surface = 'agent'
  renderToStaticMarkup(
    createElement('div', null, createElement(Tree), createElement(OrdinaryConversations)),
  )
  expect(projectButton().props['aria-current']).toBeUndefined()
  expect(String(projectButton().props.className)).not.toContain('bg-sidebar-accent text-foreground')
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
