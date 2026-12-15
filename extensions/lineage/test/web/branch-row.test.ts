/**
 * Branch rows get their worktree state through `lineage.branch-row`, filled by the real `workspaces` provider: the
 * isolate badge, the commits and edits line, the lander state, the row menu items and the pending-work check. With no
 * provider those show nothing.
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { BranchRowConversation, BranchRowInput, BranchRowService } from '../../ui.tsx'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, { runState?: string; feature?: string; activity?: string }>,
  docs: {} as Record<string, unknown>,
  workspaceIndex: {
    items: {},
    queue: [],
    landers: {},
    landerConversations: {},
    results: {},
  } as unknown,
  landings: [] as unknown[],
  progress: (_ids: number[]) => [] as { id: number; uncommitted: number; unlanded: number }[],
  progressArgs: [] as number[][],
  pendingWork: [] as { id: number; uncommitted: number; unlanded: number }[],
  actions: [] as { name: string; args: unknown }[],
  branchEnabled: true,
  sidebarState: {} as Record<string, unknown>,
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  actionsForShell: {
    switchConversation: () => {},
    showSurface: () => {},
    openPanel: () => {},
  },
  now: 1_000_000,
}))

const hooks = vi.hoisted(() => ({
  useBranchRow: undefined as unknown as (input: BranchRowInput) => BranchRowService,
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
            ? []
            : [],
      ),
    api: {
      action: async (ref: { name: string }, args: unknown) => {
        state.actions.push({ name: ref.name, args })
        if (ref.name === 'pending') return state.pendingWork
        return {}
      },
      compact: async () => ({}),
    },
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
      if (id === 'lineage.branch-row') {
        const value = hooks.useBranchRow(input as BranchRowInput)
        return children(state.branchEnabled ? value : undefined)
      }
      if (id === 'workspaces.review') return children(() => {})
      return children(undefined)
    },
    Slot: () => null,
    useAction: (ref: { name?: string }, args?: unknown) => {
      if (ref?.name === 'progress')
        state.progressArgs.push(((args ?? {}) as { ids?: number[] }).ids ?? [])
      return {
        data:
          ref?.name === 'progress'
            ? state.progress(((args ?? {}) as { ids?: number[] }).ids ?? [])
            : undefined,
        error: undefined,
        loading: false,
        refetch: async () => undefined,
      }
    },
    useConversation: () => undefined,
    useConversationSummary: () => undefined,
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) =>
      ref.kind === 'messages'
        ? { messages: [], next: 1 }
        : ref.kind === 'subagents.standing'
          ? {}
          : ref.kind === 'lineage.memory'
            ? { memories: {} }
            : undefined,
    useEvents: () => undefined,
    useExtensions: () => [],
    useNow: () => state.now,
    useSidebarState: (key: string, initial: unknown) => [
      Object.hasOwn(state.sidebarState, key) ? state.sidebarState[key] : initial,
      () => {},
    ],
    useStore: (select: (value: typeof state.store) => unknown) => select(state.store),
    useSystem: () => undefined,
    useTasks: () => undefined,
    useUiState: (_key: string, initial: unknown) => [initial, () => {}],
    useUltimate: () => state.actionsForShell,
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/components/ui/button', () => ({ Button: pass }))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: pass,
  CollapsibleContent: pass,
  CollapsibleTrigger: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) =>
    createElement('button', props, children),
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
  DropdownMenuItem: ({ children, ...props }: { children?: ReactNode }) =>
    createElement('div', { ...props, 'data-menu-item': true }, children),
  DropdownMenuTrigger: pass,
}))
vi.mock('@ultimate/ext/coding-tools/ui.tsx', () => ({ Committed: { name: 'committed' } }))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  AgentMark: ({ presence }: { presence: string }) =>
    createElement('span', { 'data-presence': presence }),
  ConcludeAction: { extension: 'conversations', name: 'conclude' },
  ConversationPhase: { point: 'conversations.phase' },
  FeatureTag: ({ feature }: { feature: string }) =>
    createElement('span', { 'data-feature': feature }, feature),
  RenameAction: { extension: 'conversations', name: 'rename' },
  ResumeAction: { extension: 'conversations', name: 'resume' },
  SummaryHistory: pass,
  hiddenConversationIds: (_conversations: unknown, ids: number[]) => new Set(ids),
  useAgentTitle: (name: string) => ({ title: name.replace(/^./, (c) => c.toUpperCase()) }),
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
  useCoordinator: () => undefined,
}))
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({
  UnderRow: () => null,
  UnderUltimate: { point: 'sidebar.under-ultimate' },
  Unlisted: { point: 'sidebar.unlisted' },
  useShell: () => state.actionsForShell,
  useSidebarState: (key: string, initial: unknown) => [
    Object.hasOwn(state.sidebarState, key) ? state.sidebarState[key] : initial,
    () => {},
  ],
}))
vi.mock('@ultimate/ext/workspaces/data.tsx', () => ({
  useWorkspaceIndex: () => state.workspaceIndex,
}))
vi.mock('@ultimate/ext/workspaces/landed.tsx', () => ({ useLandings: () => state.landings }))
vi.mock('@ultimate/ext/workspaces/landing.tsx', () => ({
  CommitCount: ({ count, range }: { count: number; range?: string }) =>
    createElement(
      'span',
      { 'data-commits': count, 'data-range': range },
      `${count} commit${count === 1 ? '' : 's'}`,
    ),
  Review: { point: 'workspaces.review' },
}))

import { Conversations, concludeAfterPending, concludeWarningText } from '../../sidebar.tsx'
import type { ConcludeWarning } from '../../sidebar.tsx'
import { Row } from '../../rows.tsx'
import { useBranchRow } from '@ultimate/ext/workspaces/branch-row.tsx'

hooks.useBranchRow = useBranchRow

const branch12: ConversationSummary = {
  id: 12,
  label: 'coordinator',
  title: 'Fix the bug',
  branchOf: { conversationId: 1, at: 1 },
  inputAt: 1_000,
  busy: false,
}
const branch20: ConversationSummary = {
  id: 20,
  label: 'coordinator',
  title: 'Landed branch',
  branchOf: { conversationId: 1, at: 1 },
  inputAt: 500,
  busy: false,
}
const branch30: ConversationSummary = {
  id: 30,
  label: 'coordinator',
  title: 'Concluded branch',
  branchOf: { conversationId: 99, at: 1 },
  inputAt: 2_000,
  busy: false,
}
const workspace = (id: number) => ({
  path: `/home/worktrees/${id}`,
  branch: `ultimate/abc-${id}`,
  base: 'main',
  source: '/repo',
  target: 'main',
  state: 'ready',
})

const input = (): BranchRowInput => ({
  conversations: state.conversations.map((conversation): BranchRowConversation => ({
    ...conversation,
    working: false,
    listed: true,
  })),
})

beforeEach(() => {
  state.conversations = [branch12, branch20, branch30]
  state.overview = {}
  state.docs = {}
  state.landings = [
    { type: 'landed', entry: 5, at: 2_000, sha: 'b', base: 'a', commits: 1, from: 20, lander: 9 },
  ]
  state.progress = (ids) => (ids.includes(12) ? [{ id: 12, uncommitted: 2, unlanded: 3 }] : [])
  state.progressArgs = []
  state.pendingWork = [{ id: 12, uncommitted: 2, unlanded: 3 }]
  state.actions = []
  state.branchEnabled = true
  state.sidebarState = { concluded: [30] }
  state.store = { view: undefined, requested: undefined }
  state.workspaceIndex = {
    items: { '12': workspace(12), '20': workspace(20), '30': workspace(30) },
    queue: [{ id: 'q', conversationId: 12, source: '/repo', state: 'landing', steps: [] }],
    landers: {},
    landerConversations: { '/repo': 9 },
    results: {
      landed: {
        outcome: 'landed',
        conversationId: 20,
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
})

it('draws the worktree state of an isolated branch with the workspaces provider, and nothing without it', async () => {
  const html = renderToStaticMarkup(createElement(Conversations))
  // In flight: the landing state, the commits and edits line, and the menu items from workspaces.
  expect(html).toContain('Fix the bug')
  expect(html).toContain('text-success">landing</span>')
  expect(html).toContain('data-flight-work="12"')
  expect(html).toContain('3 commits')
  expect(html).toContain('+ 2 edits')
  expect(html).toContain('Workspace details')
  expect(html).toContain('Review changes')
  // Only the listed open branch's ready checkout is read; the concluded branch's ready checkout is not.
  expect(state.progressArgs[0]).toEqual([12])

  // An isolated conversation row in Earlier: the #id badge and the menu items.
  const read = vi.fn<(service: BranchRowService) => void>()
  function Capture() {
    read(useBranchRow(input()))
    return null
  }
  renderToStaticMarkup(createElement(Capture))
  const service = read.mock.lastCall![0]
  const isolated = renderToStaticMarkup(
    createElement(Row, {
      conversation: branch20,
      shown: false,
      draft: false,
      isolated: service.isolated(20),
      menu: service.menu(20),
      unseen: false,
      concluded: false,
      now: state.now,
      onConclude: () => {},
      state: 'idle',
    }),
  )
  expect(isolated).toContain('title="Isolated checkout"')
  expect(isolated).toContain('#20')
  expect(isolated).toContain('Workspace details')
  expect(isolated).toContain('Review changes')

  // Conclude with uncommitted or unlanded work shows the pending-work warning before concluding.
  const warnings: ConcludeWarning[] = []
  const concluded: [number, boolean][] = []
  await concludeAfterPending(12, true, service, {
    warn: (warning) => warning && warnings.push(warning),
    setError: () => {},
    conclude: async (id, conclude) => {
      concluded.push([id, conclude])
    },
  })
  expect(concluded).toEqual([])
  expect(warnings).toHaveLength(1)
  expect(concludeWarningText(warnings[0])).toBe(
    '#12 has 2 uncommitted files and 3 unlanded commits. Its checkout is kept until that work lands or is discarded.',
  )
  expect(state.actions).toContainEqual({ name: 'pending', args: { ids: [12] } })

  // With the point unfilled, the worktree state and its items are absent.
  state.branchEnabled = false
  const without = renderToStaticMarkup(createElement(Conversations))
  expect(without).not.toContain('data-flight-work')
  expect(without).not.toContain('>landing<')
  expect(without).not.toContain('Workspace details')
  expect(without).not.toContain('Review changes')
  const plain = renderToStaticMarkup(
    createElement(Row, {
      conversation: branch20,
      shown: false,
      draft: false,
      isolated: false,
      unseen: false,
      concluded: false,
      now: state.now,
      onConclude: () => {},
      state: 'idle',
    }),
  )
  expect(plain).not.toContain('Isolated checkout')
  expect(plain).not.toContain('Workspace details')
  expect(plain).not.toContain('Review changes')
  await concludeAfterPending(12, true, undefined, {
    warn: () => {},
    setError: () => {},
    conclude: async (id, conclude) => {
      concluded.push([id, conclude])
    },
  })
  expect(concluded).toEqual([[12, true]])
})
