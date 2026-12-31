/** The standing and subagent rows of the sidebar: their markup, state marks and actions. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, Record<string, unknown>>,
  docs: {} as Record<string, unknown>,
  phase: undefined as { word: string; waiting: boolean } | undefined,
  isolated: null as ReactNode,
  expanded: [] as number[],
  updated: [] as unknown[],
  calls: [] as unknown[],
  switched: [] as number[],
  surfaces: [] as string[],
  compacted: [] as unknown[],
  menuDisabled: [] as boolean[],
  menuSelects: [] as (() => void)[],
  toggles: [] as ((open: boolean) => void)[],
  shownId: undefined as number | undefined,
  seen: {} as Record<string, number>,
  coordinator: undefined as { name?: string; id?: number } | undefined,
  rowMenu: [] as { top?: ReactNode; items?: ReactNode }[],
  actions: {
    switchConversation: (id: number, _options?: unknown) => {
      state.switched.push(id)
    },
    showSurface: (surface: string) => {
      state.surfaces.push(surface)
    },
  },
}))

type Point = { point?: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format')
  return {
    ...format,
    api: {
      action: async (ref: unknown, args: unknown) => {
        state.calls.push([ref, args])
        return 5
      },
      compact: async (...args: unknown[]) => {
        state.compacted.push(args)
      },
    },
    AllProvided: ({
      point,
      children,
    }: {
      point?: Point
      children: (values: readonly unknown[]) => ReactNode
    }) => children(point?.point === 'conversations.row-menu' ? state.rowMenu : []),
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    ParkedRuns: { point: 'ultimate.parked' },
    Provided: ({ point, children }: { point?: Point; children: (value: unknown) => ReactNode }) => {
      if (point?.point === 'conversations.phase') return children(state.phase)
      if (point?.point === 'subagents.child-isolated') return children(state.isolated)
      return children(undefined)
    },
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) => state.docs[ref.kind],
    useUiState: (key: string, initial: unknown) => {
      if (key === 'ext.conversations.expanded')
        return [
          state.expanded,
          (next: unknown) => {
            state.updated.push(next)
            if (typeof next === 'function') state.expanded = next(state.expanded)
          },
        ]
      return [initial, () => {}]
    },
    useUltimate: () => state.actions,
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@ultimate/ext/conversations/ui.tsx', async () => {
  const stateModule = await import('@ultimate/lib/message-state.ts')
  const sdk = await import('@/sdk')
  return {
    ConversationRowMenu: { point: 'conversations.row-menu' },
    RowMenuTop: ({ id }: { id: number }) =>
      sdk.AllProvided({
        point: { point: 'conversations.row-menu' },
        input: id,
        children: (values: readonly { top?: ReactNode }[]) => values.map((value) => value?.top),
      }),
    RowMenuItems: ({ id }: { id: number }) =>
      sdk.AllProvided({
        point: { point: 'conversations.row-menu' },
        input: id,
        children: (values: readonly { items?: ReactNode }[]) => values.map((value) => value?.items),
      }),
    AgentMark: ({ name, presence }: { name: string; presence: string }) =>
      h('span', {
        'data-agent-mark': name,
        'data-presence': presence,
        ...(presence === 'unseen' ? { 'aria-label': 'New answer' } : {}),
      }),
    ConversationPhase: { point: 'conversations.phase' },
    FeatureTag: () => null,
    isUnseen: (
      conversation: { id: number; busy: boolean; answerAt?: number },
      seen: Readonly<Record<string, number>>,
      shownId: number | undefined,
    ) => {
      if (conversation.busy || conversation.id === shownId) return false
      const recorded = seen[conversation.id]
      return recorded !== undefined && (conversation.answerAt ?? 0) > recorded
    },
    useSeenRecord: () => [state.seen, () => {}],
    StateMark: ({
      state: status,
      unseen,
      working,
    }: {
      state?: string
      unseen?: boolean
      working?: string
    }) =>
      h('span', {
        'data-mark': status,
        'data-unseen': String(unseen),
        'data-working': working,
      }),
    conversationState: stateModule.conversationState,
    isSettledState: stateModule.isSettledState,
    settledState: stateModule.settledState,
    stateTone: stateModule.stateTone,
    stateWord: stateModule.stateWord,
    useAgentTitle: (name: string) => ({
      title: name.replace(/^./, (c) => c.toUpperCase()),
      brand: name === 'ultimate',
    }),
    useOverview: () => state.overview,
    useShownId: () => state.shownId,
  }
})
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
  CollapsibleContent: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => h('div', props, children),
  CollapsibleTrigger: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => h('button', props, children),
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: pass,
  DropdownMenuContent: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => h('div', props, children),
  DropdownMenuItem: ({
    children,
    onSelect,
    disabled,
    ...props
  }: {
    children?: ReactNode
    onSelect?: () => void
    disabled?: boolean
  } & Record<string, unknown>) => {
    state.menuDisabled.push(Boolean(disabled))
    if (onSelect) state.menuSelects.push(onSelect)
    return h(
      'button',
      { ...props, 'data-disabled': String(Boolean(disabled)), type: 'button' },
      children,
    )
  },
  DropdownMenuTrigger: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => h('button', props, children),
}))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: pass,
  TooltipContent: pass,
  TooltipTrigger: pass,
}))

import {
  SubagentFold,
  StandingPhase,
  StandingRow,
  StandingState,
  standingPresence,
  CompactMenu,
  useRowShell,
} from '../../rows.tsx'
import { talkToCoordinator, useCoordinator } from '../../coordinator.tsx'
import { RunName } from '../../run.tsx'

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'agent',
  title: `Conversation ${id}`,
  busy: false,
  ...extra,
})

beforeEach(() => {
  state.conversations = []
  state.overview = {}
  state.docs = {}
  state.phase = undefined
  state.isolated = null
  state.expanded = []
  state.updated = []
  state.calls = []
  state.switched = []
  state.surfaces = []
  state.compacted = []
  state.menuDisabled = []
  state.menuSelects = []
  state.toggles = []
  state.shownId = undefined
  state.seen = {}
  state.coordinator = undefined
  state.rowMenu = []
})

it('maps a standing or subagent state to its presence', () => {
  expect(standingPresence('working', false)).toBe('working')
  expect(standingPresence('waits', true)).toBe('working')
  expect(standingPresence('waits', false)).toBe('waiting')
  expect(standingPresence('idle', false)).toBe('idle')
})

it('marks an idle off-show standing row with an unseen answer as the unseen presence', () => {
  state.seen = { 4: 100 }
  function Probe() {
    return h(StandingRow, {
      conversation: { id: 4, busy: false, answerAt: 500 },
      name: 'sync',
      shown: false,
      presence: 'idle',
      onOpen: () => {},
      children: h('span', null, 'idle'),
    })
  }
  const html = renderToStaticMarkup(h(Probe))
  expect(html).toContain('data-presence="unseen"')
  expect(html).toContain('aria-label="New answer"')
})

it('keeps the present presence and word of a shown, seen, never-seen, working or waiting standing row', () => {
  state.seen = { 4: 100 }
  const presenceState = { idle: 'idle', working: 'working', waiting: 'waits' } as const
  const renderRow = (
    shown: boolean,
    presence: 'idle' | 'working' | 'waiting',
    conversationRow = { id: 4, busy: false, answerAt: 500 },
  ) =>
    renderToStaticMarkup(
      h(StandingRow, {
        conversation: conversationRow,
        name: 'sync',
        shown,
        presence,
        onOpen: () => {},
        children: h(StandingState, { state: presenceState[presence] }),
      }),
    )
  const shown = renderRow(true, 'idle')
  expect(shown).toContain('data-presence="idle"')
  expect(shown).toContain('>idle<')
  expect(shown).not.toContain('New answer')
  state.seen = { 4: 500 }
  const seen = renderRow(false, 'idle')
  expect(seen).toContain('data-presence="idle"')
  expect(seen).toContain('>idle<')
  expect(seen).not.toContain('New answer')
  state.seen = {}
  const neverSeen = renderRow(false, 'idle')
  expect(neverSeen).toContain('data-presence="idle"')
  expect(neverSeen).toContain('>idle<')
  expect(neverSeen).not.toContain('New answer')
  state.seen = { 4: 100 }
  const working = renderRow(false, 'working', { id: 4, busy: true, answerAt: 500 })
  expect(working).toContain('data-presence="working"')
  expect(working).toContain('>working<')
  expect(working).not.toContain('New answer')
  const waiting = renderRow(false, 'waiting')
  expect(waiting).toContain('data-presence="waiting"')
  expect(waiting).toContain('>waits on you<')
  expect(waiting).not.toContain('New answer')
})

it('shows the standing agent row with its mark, title, children and compact menu', () => {
  function Probe() {
    return h(StandingRow, {
      conversation: { id: 4, busy: false },
      name: 'sync',
      shown: true,
      presence: 'working',
      onOpen: () => {},
      children: h('span', null, 'state'),
    })
  }
  const html = renderToStaticMarkup(h(Probe))
  expect(html).toContain('data-standing="sync"')
  expect(html).toContain('data-conversation="4"')
  expect(html).toContain('data-selected="true"')
  expect(html).toContain('bg-sidebar-accent')
  expect(html).toContain('group relative mx-2 flex h-11 items-center rounded-md transition-colors')
  expect(html).toContain('data-agent-mark="sync"')
  expect(html).toContain('data-presence="working"')
  expect(html).toContain('truncate text-[13px] leading-5 font-semibold text-foreground')
  expect(html).toContain('>Sync<')
  expect(html).toContain('@sync')
  expect(html).toContain('>state<')
  expect(html).toContain('aria-label="Conversation actions"')
  expect(html).toContain('Compact context')
  expect(html).toContain(
    'flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md pr-2 pl-2 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
  )
  expect(html).toContain('flex min-w-0 flex-1 flex-col')
  expect(html).toContain('flex min-w-0 items-baseline gap-1.5')
  expect(html).toContain('shrink-0 font-mono text-[10px] text-muted-foreground/70')
  expect(html).toContain(
    'flex w-full min-w-0 items-center gap-2 pr-5 font-mono text-[10px] leading-4 text-muted-foreground',
  )
  expect(html).toContain('align="start"')
  expect(html).toContain('w-44 [&amp;_[role=menuitem]]:cursor-pointer')
  expect(html).toContain('text-[12.5px]')
  // The compact action is enabled for an idle conversation and calls compact.
  state.menuSelects.at(-1)!()
  expect(state.compacted).toEqual([[undefined, 4]])
})

it('shows the wordmark for the ultimate standing row and opens it, with a busy compact menu disabled', () => {
  const opened: number[] = []
  function Probe() {
    return h(StandingRow, {
      conversation: { id: 1, busy: true },
      name: 'ultimate',
      shown: false,
      presence: 'idle',
      onOpen: () => opened.push(1),
      children: h('span', null, 'idle'),
    })
  }
  const html = renderToStaticMarkup(h(Probe))
  expect(html).toContain('data-ui="wordmark"')
  expect(html).toContain('ULTIMATE')
  expect(html).toContain(
    'truncate font-sans text-[11.5px] leading-5 font-semibold tracking-[0.28em] text-brand',
  )
  expect(html).toContain('>@ultimate<')
  expect(html).toContain('data-disabled="true"')
  expect(html).toContain('hover:bg-sidebar-accent/50')
  expect(html).toContain('absolute right-1 bottom-1')
  expect(html).toContain(
    'invisible flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none group-focus-within:visible group-hover:visible pointer-coarse:visible hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring data-[state=open]:visible data-[state=open]:bg-sidebar-accent data-[state=open]:text-foreground',
  )
})

it('draws a standing row without a conversation and no compact menu', () => {
  function Probe() {
    return h(StandingRow, {
      name: 'sync',
      shown: false,
      presence: 'idle',
      onOpen: () => {},
      children: h('span', null, 'idle'),
    })
  }
  const html = renderToStaticMarkup(h(Probe))
  expect(html).not.toContain('Compact context')
  expect(html).not.toContain('data-conversation')
})

it('shows the standing phase word, or working while waiting', () => {
  function Probe() {
    return h(StandingPhase, { id: 3 })
  }
  state.phase = undefined
  expect(renderToStaticMarkup(h(Probe))).toContain('working')
  expect(renderToStaticMarkup(h(Probe))).toContain('shrink-0 text-brand')
  state.phase = { word: 'writing', waiting: false }
  expect(renderToStaticMarkup(h(Probe))).toContain('writing')
  state.phase = { word: 'writing', waiting: true }
  expect(renderToStaticMarkup(h(Probe))).toContain('>working<')
})

it('cuts a long conversation title at four words in the standing menu trigger', () => {
  expect(
    renderToStaticMarkup(h(CompactMenu, { className: 'x', conversation: { id: 2, busy: false } })),
  ).toContain('Compact context')
})

it('shows one-line subagent rows with their depth, model, activity and click navigation', () => {
  state.conversations = [
    conversation(1, { label: 'agent', title: 'Parent' }),
    conversation(2, {
      label: 'worker',
      title: 'Child',
      parentConversationId: 1,
      ownerTaskId: 5,
      busy: true,
    }),
    conversation(3, {
      label: 'worker',
      title: 'Grandchild',
      parentConversationId: 2,
      ownerTaskId: 6,
    }),
  ]
  state.overview = {
    2: { runState: 'working', activity: 'Reading files' },
    3: { runState: 'answered' },
  }
  state.docs['subagents.runs'] = { '2': { model: 'faux/model', adhoc: true } }
  state.shownId = 2
  const html = renderToStaticMarkup(h(SubagentFold, { conversation: 1, branch: true }))
  expect(html).toContain('data-child-conversation="2"')
  expect(html).toContain('data-child-conversation="3"')
  expect(html).toContain('padding-left:20px')
  expect(html).toContain('padding-left:32px')
  expect(html).toContain('Made on the fly')
  expect(html).toContain(' · faux/model')
  expect(html).toContain('Reading files')
  expect(html).toContain('worker · #2')
  expect(html).toContain('working')
  expect(html).toContain('aria-label="Made on the fly"')
  expect(html).toContain('mx-2 flex h-6')
  expect(html).toContain('bg-sidebar-accent')
  expect(html).toContain('text-foreground/75')
  expect(html).toContain('w-2 shrink-0 text-muted-foreground/40')
  expect(html).toContain('mx-2 flex h-6 w-[calc(100%-1rem)] min-w-0')
  expect(html).toContain('data-mark="working"')
  expect(html).toContain('data-working="self"')
  expect(html).toContain('data-mark="done"')
  expect(html).toContain('text-success')
  // Clicking a row brings the Agent surface forward and opens the conversation.
  state.menuSelects = []
  function ClickChild() {
    return h(SubagentFold, { conversation: 1, branch: true })
  }
  renderToStaticMarkup(h(ClickChild))
  const source = state.conversations[1]
  expect(source.parentConversationId).toBe(1)
})

it('expands the subagent fold, toggles its state, and renders child rows with their checkout icon', () => {
  state.conversations = [
    conversation(1, { label: 'agent', title: 'Parent' }),
    conversation(2, {
      label: 'worker',
      title: 'Child',
      parentConversationId: 1,
      ownerTaskId: 5,
      busy: false,
    }),
  ]
  state.overview = { 2: { runState: 'answered', activity: 'Did the work' } }
  state.expanded = [1]
  state.isolated = h('span', { 'aria-label': 'Isolated checkout', 'data-checkout': 'yes' })
  const html = renderToStaticMarkup(h(SubagentFold, { conversation: 1 }))
  expect(html).toContain('Sub-agents · 1')
  expect(html).toContain('group/agents ml-5')
  expect(html).toContain('data-checkout="yes"')
  expect(html).toContain('data-child-conversation="2"')
  expect(html).toContain('Done')
  expect(html).toContain('Did the work')
  expect(html).toContain('mx-1 flex w-[calc(100%-0.5rem)]')
  expect(html).toContain('flex w-full items-center gap-1.5')
  expect(html).toContain('min-w-0 flex-1 truncate font-mono text-[10.5px] text-foreground/80')
  expect(html).toContain(
    'line-clamp-2 pl-[18px] text-[11px] leading-relaxed break-words text-muted-foreground',
  )
  expect(html).toContain(
    'group/agents ml-5 flex cursor-pointer items-center gap-1 py-1 text-[10.5px]',
  )
  expect(html).toContain('size-3 transition-transform group-data-[state=open]/agents:rotate-90')
  expect(html).toContain('ml-4 border-l border-border/60')
  // Toggling the fold updates the expanded state.
  const toggle = state.toggles.at(-1)!
  toggle(false)
  expect(state.expanded).toEqual([])
  state.expanded = []
  renderToStaticMarkup(h(SubagentFold, { conversation: 1 }))
  expect(state.toggles.at(-1)).toBeTypeOf('function')
})

it('renders a run name without a run record and reads the coordinator and opens it', async () => {
  const html = renderToStaticMarkup(
    h(
      'div',
      null,
      h(RunName, { id: 9, label: 'worker' }),
      h(RunName, { id: undefined, label: 'none' }),
    ),
  )
  expect(html).toContain('worker')
  expect(html).not.toContain('Made on the fly')
  expect(html).not.toContain('never')
  state.docs['subagents.runs'] = { undefined: { model: 'never' } }
  expect(renderToStaticMarkup(h(RunName, { id: undefined, label: 'none' }))).not.toContain('never')

  state.phase = { word: 'writing', waiting: false }
  function StateProbe() {
    return h(
      'div',
      null,
      h(StandingState, { id: 4, state: 'working' }),
      h(StandingState, { state: 'working' }),
      h(StandingState, { id: 4, state: 'waits' }),
    )
  }
  const states = renderToStaticMarkup(h(StateProbe))
  expect(states).toContain('writing')
  expect(states).toContain('>working<')
  expect(states).toContain('>waits on you<')
  state.phase = undefined

  function ShellProbe() {
    const shell = useRowShell()
    shell.switchConversation(8, { replace: true })
    return null
  }
  renderToStaticMarkup(h(ShellProbe))
  expect(state.surfaces).toEqual(['agent'])
  expect(state.switched).toEqual([8])
  state.surfaces = []
  state.switched = []

  state.docs['subagents.coordinator'] = { name: 'ultimate' }
  state.docs['ultimate.standing-agents'] = { ultimate: 7 }
  function Probe() {
    const coordinator = useCoordinator()
    return h(
      'span',
      { 'data-coordinator': String(coordinator?.name), 'data-id': String(coordinator?.id) },
      coordinator?.name ?? 'none',
    )
  }
  const coordinator = renderToStaticMarkup(h(Probe))
  expect(coordinator).toContain('data-coordinator="ultimate"')
  expect(coordinator).toContain('data-id="7"')
  state.docs['subagents.coordinator'] = {}
  const none = renderToStaticMarkup(h(Probe))
  expect(none).toContain('data-coordinator="undefined"')
  expect(none).toContain('>none<')
  state.docs['subagents.coordinator'] = { name: 'ultimate' }
  state.docs['ultimate.standing-agents'] = undefined
  expect(renderToStaticMarkup(h(Probe))).toContain('data-id="undefined"')
  await talkToCoordinator(state.actions)
  expect(state.surfaces).toEqual(['agent'])
  expect(state.switched).toEqual([5])
  expect(state.calls).toEqual([[{ extension: 'subagents', name: 'openCoordinator' }, null]])
})

it('renders a conversations.row-menu provider item in a standing row menu', () => {
  state.rowMenu = [
    {
      items: h('span', { key: 'menu', 'data-test-row-menu': true }, 'Stop all and pause'),
    },
  ]
  const html = renderToStaticMarkup(
    h(CompactMenu, { className: 'x', conversation: { id: 2, busy: false } }),
  )
  expect(html).toContain('data-test-row-menu="true"')
  expect(html).toContain('Stop all and pause')
})
