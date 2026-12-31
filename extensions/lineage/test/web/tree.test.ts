/**
 * The lineage sidebar lists: In flight for open branches, and Earlier and Concluded for every other top-level
 * conversation that no section claims, except conversation 1. A branch never nests under another conversation row.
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
    switchConversation: (id: number) => {
      state.switched.push(id)
    },
    showSurface: () => {},
    surface: 'agent',
  },
  switched: [] as number[],
  actionCalls: [] as { extension?: string; name?: string; args?: unknown }[],
  actionFail: false,
  menuItems: [] as { children?: ReactNode; onSelect?: () => void }[],
  buttons: [] as { children?: ReactNode; onClick?: () => unknown; disabled?: boolean }[],
  dialogOnOpenChange: [] as ((open: boolean) => void)[],
  actionGate: undefined as Promise<void> | undefined,
  resolveAction: undefined as (() => void) | undefined,
  toggles: [] as ((open: boolean) => void)[],
  slots: new Map<string, unknown>(),
  branchOpen: true,
  branchEnabled: true,
  branchPending: [] as { id: number; uncommitted: number; unlanded: number }[],
  boardDoc: { messages: [] } as { messages: unknown[] } | undefined,
  rowMenu: [] as { top?: ReactNode; items?: ReactNode }[],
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
    }) =>
      children(
        point?.point === 'conversations.listed'
          ? state.claimedSets
          : point?.point === 'conversations.row-menu'
            ? state.rowMenu
            : [],
      ),
    api: {
      action: async (ref: { extension?: string; name?: string }, args?: unknown) => {
        state.actionCalls.push({ ...ref, args })
        if (state.actionGate) await state.actionGate
        if (state.actionFail) throw new Error('action failed')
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
      if (id === 'lineage.branch-row' && state.branchEnabled) {
        const service: BranchRowService = {
          isolated: () => false,
          queued: () => undefined,
          open: () => state.branchOpen,
          work: () => undefined,
          menu: () => undefined,
          pending: async () => state.branchPending,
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
          ? state.boardDoc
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
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: pass,
  TooltipContent: pass,
  TooltipTrigger: pass,
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children?: ReactNode
    onClick?: () => unknown
    disabled?: boolean
  }) => {
    state.buttons.push({ children, onClick, disabled })
    return h('button', { disabled, onClick, type: 'button' }, children)
  },
}))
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
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({
    children,
    open,
    onOpenChange,
  }: {
    children?: ReactNode
    open?: boolean
    onOpenChange?: (open: boolean) => void
  }) => {
    if (onOpenChange) state.dialogOnOpenChange.push(onOpenChange)
    return open ? children : null
  },
  DialogContent: ({
    children,
    showCloseButton,
    ...props
  }: { children?: ReactNode; showCloseButton?: boolean } & Record<string, unknown>) =>
    h('div', { ...props, 'data-close': String(showCloseButton) }, children),
  DialogDescription: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
    h('p', props, children),
  DialogTitle: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
    h('h2', props, children),
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: pass,
  DropdownMenuContent: pass,
  DropdownMenuItem: ({
    children,
    onSelect,
  }: {
    children?: ReactNode
    onSelect?: () => void
  } & Record<string, unknown>) => {
    state.menuItems.push({ children, onSelect })
    return h('button', { onClick: onSelect, type: 'button' }, children)
  },
  DropdownMenuTrigger: pass,
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  CompactMenu: () => null,
  StandingPhase: () => null,
  StandingRow: pass,
  SubagentFold: ({ conversation }: { conversation: number }) =>
    h('div', { 'data-subagent-fold': conversation }),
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

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Conversation ${id}`,
  busy: false,
  ...extra,
})

function render() {
  state.toggles = []
  state.menuItems = []
  state.buttons = []
  let html = renderToStaticMarkup(h('div', null, h(InFlightContribution), h(HistoryContribution)))
  // Open the Earlier and Concluded folds and render their rows.
  for (const toggle of state.toggles.splice(0)) toggle(true)
  state.menuItems = []
  state.buttons = []
  html = renderToStaticMarkup(h('div', null, h(InFlightContribution), h(HistoryContribution)))
  return html
}

const flush = async () => {
  for (let round = 0; round < 5; round++) await Promise.resolve()
}

/** The markup from a region's opening marker to the next region's marker. */
function region(html: string, label: 'Earlier' | 'Concluded') {
  const start = html.indexOf(`aria-label="${label}"`)
  if (start < 0) throw new Error(`no ${label} region`)
  const rest = html.slice(start)
  const next = rest.slice(1).search(/aria-label="(?:Earlier|Concluded)"/)
  return next < 0 ? rest : rest.slice(0, next + 1)
}

const occurrences = (html: string, needle: string) => html.split(needle).length - 1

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
  state.branchPending = []
  state.switched = []
  state.actionCalls = []
  state.actionFail = false
  state.menuItems = []
  state.buttons = []
  state.dialogOnOpenChange = []
  state.actionGate = undefined
  state.resolveAction = undefined
  state.boardDoc = { messages: [] }
  state.rowMenu = []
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

it('shows open branches in In flight with no branch provider, and hides the history when there is nothing to list', () => {
  state.branchEnabled = false
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Open branch',
      branchOf: { conversationId: 1, at: 1 },
    }),
  ]
  const html = render()
  expect(html).toContain('data-in-flight="12"')
  expect(html).not.toContain('data-lineage-history')
  expect(html).not.toContain('Earlier ·')
  expect(html).not.toContain('Concluded ·')
})

it('lists concluded conversations under Concluded with their count', () => {
  state.conversations = [conversation(30, { label: 'automation', title: 'Concluded run' })]
  state.sidebarState = { concluded: [30], seen: {} }
  const html = render()
  expect(html).toContain('data-lineage-history')
  expect(html).toContain('Concluded · 1')
  expect(html).toContain('data-conversation="30"')
  expect(html).toContain('group/concluded')
  expect(html).not.toContain('Earlier ·')
})

it('shows a concluded branch of a concluded conversation as its own row in Concluded', () => {
  state.conversations = [
    conversation(30, {
      label: 'coordinator',
      title: 'Landed source',
      branchOf: { conversationId: 1, at: 1 },
    }),
    conversation(31, {
      label: 'coordinator',
      title: 'Landed child',
      branchOf: { conversationId: 30, at: 1 },
    }),
  ]
  state.sidebarState = { concluded: [30, 31], seen: {} }
  const html = render()
  expect(html).toContain('Concluded · 2')
  expect(occurrences(region(html, 'Concluded'), 'data-conversation="30"')).toBe(1)
  expect(occurrences(region(html, 'Concluded'), 'data-conversation="31"')).toBe(1)
  expect(occurrences(html, 'data-conversation="31"')).toBe(1)
  expect(html).not.toContain('data-branches-of')
})

it('shows a landed branch of @ultimate once in Earlier and never under the @ultimate row', () => {
  state.conversations = [
    conversation(1, { label: 'agent', title: '@ultimate' }),
    conversation(24, {
      label: 'coordinator',
      title: 'Branch of @ultimate',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
  ]
  state.claimedSets = [new Set([1])]
  const html = render()
  expect(html).not.toContain('data-conversation="1"')
  expect(html).toContain('Earlier · 1')
  expect(region(html, 'Earlier')).toContain('data-conversation="24"')
  expect(occurrences(html, 'data-conversation="24"')).toBe(1)
  expect(html).not.toContain('data-branches-of')
})

it('shows a landed branch of a standing agent once in Earlier and never under the agent row', () => {
  state.conversations = [
    conversation(2, { label: 'agent', title: '@helper' }),
    conversation(25, {
      label: 'coordinator',
      title: 'Branch of helper',
      branchOf: { conversationId: 2, at: 1 },
      inputAt: 100,
    }),
  ]
  state.claimedSets = [new Set([2])]
  const html = render()
  expect(html).not.toContain('data-conversation="2"')
  expect(html).toContain('Earlier · 1')
  expect(region(html, 'Earlier')).toContain('data-conversation="25"')
  expect(occurrences(html, 'data-conversation="25"')).toBe(1)
  expect(html).not.toContain('data-branches-of')
})

it('shows a landed child branch of a landed branch as its own row in Earlier', () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Landed branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
    conversation(13, {
      label: 'coordinator',
      title: 'Landed child',
      branchOf: { conversationId: 12, at: 1 },
      inputAt: 150,
    }),
  ]
  state.claimedSets = [new Set([1])]
  const html = render()
  expect(html).toContain('Earlier · 2')
  expect(occurrences(region(html, 'Earlier'), 'data-conversation="12"')).toBe(1)
  expect(occurrences(region(html, 'Earlier'), 'data-conversation="13"')).toBe(1)
  expect(occurrences(html, 'data-conversation="13"')).toBe(1)
  expect(html).not.toContain('data-branches-of')
})

it('shows concluded branches of @ultimate and a standing agent once in Concluded', () => {
  state.conversations = [
    conversation(1, { label: 'agent', title: '@ultimate' }),
    conversation(2, { label: 'agent', title: '@helper' }),
    conversation(10, {
      label: 'coordinator',
      title: 'Branch of @ultimate',
      branchOf: { conversationId: 1, at: 1 },
    }),
    conversation(11, {
      label: 'coordinator',
      title: 'Branch of helper',
      branchOf: { conversationId: 2, at: 1 },
    }),
  ]
  state.claimedSets = [new Set([1, 2])]
  state.sidebarState = { concluded: [10, 11], seen: {} }
  const html = render()
  expect(html).not.toContain('data-conversation="1"')
  expect(html).not.toContain('data-conversation="2"')
  expect(html).toContain('Concluded · 2')
  expect(occurrences(region(html, 'Concluded'), 'data-conversation="10"')).toBe(1)
  expect(occurrences(region(html, 'Concluded'), 'data-conversation="11"')).toBe(1)
  expect(occurrences(html, 'data-conversation="10"')).toBe(1)
  expect(occurrences(html, 'data-conversation="11"')).toBe(1)
  expect(html).not.toContain('data-branches-of')
})

it('keeps every open branch in In flight and never nests it under its source row', () => {
  state.branchOpen = true
  state.conversations = [
    conversation(1, { label: 'agent', title: '@ultimate' }),
    conversation(2, { label: 'agent', title: '@helper' }),
    conversation(10, {
      label: 'coordinator',
      title: 'Branch of @ultimate',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
    conversation(11, {
      label: 'coordinator',
      title: 'Branch of helper',
      branchOf: { conversationId: 2, at: 1 },
      inputAt: 100,
    }),
    conversation(12, {
      label: 'coordinator',
      title: 'Another branch',
      branchOf: { conversationId: 3, at: 1 },
      inputAt: 100,
    }),
    conversation(13, {
      label: 'coordinator',
      title: 'Open child',
      branchOf: { conversationId: 12, at: 1 },
      inputAt: 100,
    }),
  ]
  state.claimedSets = [new Set([1, 2])]
  const html = render()
  for (const id of [10, 11, 12, 13]) {
    expect(html).toContain(`data-in-flight="${id}"`)
    expect(occurrences(html, `data-in-flight="${id}"`)).toBe(1)
    expect(occurrences(html, `data-conversation="${id}"`)).toBe(0)
  }
  expect(html).not.toContain('data-branches-of')
  expect(html).not.toContain('Earlier ·')
  expect(html).not.toContain('Concluded ·')
})

it('draws Earlier rows with their features, activity, working state, unseen mark and classes', () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Parent branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
      answerAt: 200,
    }),
    conversation(13, {
      label: 'coordinator',
      title: 'Nested branch',
      branchOf: { conversationId: 12, at: 1 },
      inputAt: 150,
    }),
    conversation(5, { label: 'automation', title: 'Unclaimed run', inputAt: 50, answerAt: 60 }),
  ]
  state.overview = {
    12: { runState: 'working', activity: 'Building rows', feature: 'Sidebar' },
  }
  state.sidebarState = { concluded: [], seen: { 5: 0, 12: 0 } }
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  const html = render()
  expect(html).toContain('data-lineage-history')
  expect(html).toContain('pt-3 pb-2')
  expect(html).toContain('Earlier · 3')
  expect(html).toContain('group/earlier')
  expect(html).toContain('section-label')
  expect(html).toContain('data-conversation="13"')
  expect(html).toContain('data-feature="Sidebar"')
  expect(html).toContain('Building rows')
  expect(html).toContain('New answer')
  expect(html.match(/aria-label="New answer"/g)).toHaveLength(1)
  expect(html.match(/data-selected="true"/g)).toHaveLength(1)
  expect(html).not.toContain('data-branches-of')
  expect(html).not.toContain('Concluded ·')
  // The row keeps the history list's data attributes and the under-row slot.
  expect(html).toContain('role="region"')
  expect(html).toContain('aria-label="Earlier"')
  expect(html).toContain('flex flex-col gap-px pt-1')
})

it('lists an Earlier row with no message log yet', () => {
  state.boardDoc = undefined
  state.conversations = [conversation(5, { label: 'automation', title: 'Unclaimed run' })]
  const html = render()
  expect(html).toContain('data-conversation="5"')
})

it('asks before concluding a branch with pending work, and shows an error when the conclude fails', async () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Parent branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
    conversation(5, { label: 'automation', title: 'Next conversation', inputAt: 50 }),
  ]
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  state.branchPending = [{ id: 12, uncommitted: 2, unlanded: 1 }]
  state.actionFail = true
  render()
  // The first row's last menu item is Conclude.
  const conclude = state.menuItems[2].onSelect!
  conclude()
  await flush()
  let html = render()
  expect(html).toContain('Conclude #12?')
  expect(html).toContain('#12 has 2 uncommitted files and 1 unlanded commit.')
  expect(html).toContain('gap-0 overflow-hidden p-0 sm:max-w-md')
  expect(html).toContain('data-close="false"')
  expect(html).toContain('px-5 pt-5 pb-4')
  expect(html).toContain('text-[14px] font-medium')
  expect(html).toContain('mt-2 text-[13px] leading-relaxed break-words')
  expect(html).toContain('border-t border-border/70 bg-sidebar')
  // Concluding fails: the error shows in the dialog and no conversation switches.
  const dialogConclude = state.buttons.find((button) => button.children === 'Conclude')!
  await dialogConclude.onClick!()
  html = render()
  expect(html).toContain('action failed')
  expect(html).toContain('mt-3 font-mono text-[12px] break-words text-error')
  expect(state.switched).toEqual([])
  expect(html).not.toContain('disabled')
  // Cancel closes the dialog, and closing it from its open handler does too.
  const cancel = state.buttons.find((button) => button.children === 'Cancel')!
  await cancel.onClick!()
  html = render()
  expect(html).not.toContain('Conclude #12?')
  state.menuItems[2].onSelect!()
  await flush()
  render()
  state.dialogOnOpenChange.at(-1)!(false)
  expect(render()).not.toContain('Conclude #12?')
})

it('shows that a conclude is running while the action waits', async () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Parent branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
  ]
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  state.branchPending = [{ id: 12, uncommitted: 1, unlanded: 0 }]
  render()
  state.menuItems[2].onSelect!()
  await flush()
  render()
  state.actionGate = new Promise((resolve) => {
    state.resolveAction = resolve
  })
  const button = state.buttons.find((item) => item.children === 'Conclude')!
  void button.onClick!()
  await flush()
  let html = render()
  expect(html).toContain('Concluding…')
  expect(html).toContain('disabled')
  state.resolveAction!()
  await flush()
  html = render()
  expect(html).not.toContain('Conclude #12?')
  expect(state.switched).toEqual([])
})

it('concludes an In flight branch from its row menu and closes the warning from the dialog handler', async () => {
  state.branchOpen = true
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Open branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
  ]
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  state.branchPending = [{ id: 12, uncommitted: 1, unlanded: 0 }]
  render()
  state.menuItems[2].onSelect!()
  await flush()
  expect(render()).toContain('Conclude #12?')
  state.dialogOnOpenChange.at(-1)!(false)
  expect(render()).not.toContain('Conclude #12?')
})

it('concludes a shown branch without pending work and opens the next conversation outside its subtree', async () => {
  state.conversations = [
    conversation(6, { label: 'automation', title: 'First conversation', inputAt: 500 }),
    conversation(12, {
      label: 'coordinator',
      title: 'Parent branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 400,
    }),
    conversation(13, {
      label: 'coordinator',
      title: 'Child branch',
      branchOf: { conversationId: 12, at: 1 },
      inputAt: 100,
    }),
    conversation(5, { label: 'automation', title: 'Next conversation', inputAt: 50 }),
  ]
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  render()
  state.menuItems[5].onSelect!()
  await flush()
  expect(state.actionCalls).toContainEqual({
    extension: 'conversations',
    name: 'conclude',
    args: { ids: [12] },
  })
  expect(state.switched).toEqual([5])
})

it('concludes a branch with no next conversation and one whose shown top is unknown', async () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Only branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
  ]
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  render()
  state.menuItems[2].onSelect!()
  await flush()
  expect(state.switched).toEqual([])
  state.store = { view: { conversation: { id: 99 } }, requested: 99 }
  render()
  state.menuItems[2].onSelect!()
  await flush()
  expect(state.switched).toEqual([])
})

it('resumes a concluded conversation and asks when one without pending work is not the shown one', async () => {
  state.conversations = [
    conversation(12, {
      label: 'coordinator',
      title: 'Concluded branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: 100,
    }),
  ]
  state.sidebarState = { concluded: [12], seen: {} }
  state.store = { view: { conversation: { id: 99 } }, requested: 99 }
  render()
  state.menuItems[2].onSelect!()
  await flush()
  expect(state.actionCalls).toContainEqual({
    extension: 'conversations',
    name: 'resume',
    args: { ids: [12] },
  })
  expect(state.switched).toEqual([])
})

it('renders a conversations.row-menu provider item in the row menu', () => {
  state.conversations = [
    conversation(5, { label: 'automation', title: 'Unclaimed run', inputAt: 100 }),
  ]
  state.rowMenu = [
    {
      items: h('span', { key: 'menu', 'data-test-row-menu': true }, 'Stop all and pause'),
    },
  ]
  const html = render()
  expect(html).toContain('data-test-row-menu="true"')
  expect(html).toContain('Stop all and pause')
})
