/**
 * The composed sidebar: the real web facets' contributions are placed in the `sidebar` slot by the sidebar column's
 * three sections, ordered by the merged `sidebar.layout` map. It asserts each owner's slot and id, the DOM order of
 * the parts, the layout map overrides and unlisted entries, and the sidebar without lineage, workspaces,
 * supercoordinator or memory.
 */
import { createElement as h, Fragment } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { SlotName } from '@/sdk'

const state = vi.hoisted(() => ({
  facets: [] as { name: string; extension: unknown }[],
  slots: new Map<string, unknown>(),
  slotOrder: {} as Record<string, string[]>,
  layoutMap: {} as Record<string, number>,
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, Record<string, unknown>>,
  ui: new Map<string, unknown>(),
  store: {
    view: undefined as { conversation: { id: number } } | undefined,
    requested: undefined as number | undefined,
  },
  surface: 'agent',
  shown: [] as string[],
  now: 1_700_000_000_000,
  memories: {} as Record<string, unknown>,
  standing: {} as Record<string, number>,
  coordinator: undefined as { name?: string } | undefined,
  workspaceIndex: {
    items: {},
    queue: [],
    landers: {},
    landerConversations: {},
    results: {},
  } as Record<string, unknown>,
  landings: [] as unknown[],
  automations: [] as unknown[],
  messages: [] as unknown[],
  read: {
    get: () => ({ data: state.landings, loading: false, settled: true }),
    subscribe: () => () => {},
    use: () => () => {},
    refetch: async () => undefined,
    repoll: () => {},
  },
  toggles: [] as ((open: boolean) => void)[],
  foldTriggers: {} as Record<string, ((open: boolean) => void) | undefined>,
}))

function holder() {
  const frames = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') && !line.includes('composed.test.tsx'))
  return frames.slice(0, 3).join(' ')
}

vi.mock('react', async (original) => {
  const real = await original<typeof import('react')>()
  return {
    ...real,
    useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
    useEffect: () => undefined,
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
  }
})

vi.mock('@/sdk/client', () => ({
  api: { action: async () => ({}), compact: async () => ({}) },
  reads: { get: () => state.read },
  store: { notify: () => {} },
}))

vi.mock('@/sdk', async () => {
  const registry = await import('@/sdk/registry.ts')
  const format = await import('@/sdk/format.ts')
  const { cn } = await import('cn')
  type Point = { point: string }
  const records = () =>
    state.facets.map(({ name, extension }) => ({
      name,
      extension: extension as never,
      loading: false,
      version: 1,
    }))
  function Provide({
    use,
    input,
    render,
  }: {
    use: (input: never) => unknown
    input: unknown
    render: (value: unknown) => ReactNode
  }) {
    return render(use(input as never))
  }
  const uiState = <T>(key: string, initial: T) => {
    if (!state.ui.has(key))
      state.ui.set(key, typeof initial === 'function' ? (initial as () => T)() : initial)
    return [
      state.ui.get(key) as T,
      (next: T | ((value: T) => T)) =>
        state.ui.set(
          key,
          typeof next === 'function' ? (next as (value: T) => T)(state.ui.get(key) as T) : next,
        ),
    ] as const
  }
  const docs: Record<string, () => unknown> = {
    board: () => ({ messages: state.messages, next: state.messages.length + 1 }),
    'ultimate.conversation-overview': () => ({ conversations: state.overview }),
    'ultimate.standing-agents': () => state.standing,
    'subagents.coordinator': () => state.coordinator,
    'ultimate.workspaces': () => state.workspaceIndex,
    'lineage.memory': () => ({ memories: state.memories }),
  }
  const actions = {
    switchConversation: () => {},
    showSurface: (surface: string) => state.shown.push(surface),
    openPanel: () => {},
    closePanel: () => {},
    togglePanel: () => {},
    toggleSidebar: () => {},
    runCommand: () => {},
    open: () => {},
    close: () => {},
    openPalette: () => {},
    focusComposer: () => {},
    setTheme: () => {},
  }
  const point = (name: string) => ({ point: name })
  return {
    ...format,
    cn,
    AllProvided: ({
      point: at,
      input,
      children,
    }: {
      point: Point
      input: unknown
      children: (values: readonly unknown[]) => ReactNode
    }) => {
      const provisions = registry.provisionsOf(records(), at.point)
      const chain = (index: number, values: readonly unknown[]): ReactNode => {
        const provision = provisions[index]
        if (!provision) return children(values)
        return h(Provide, {
          key: `${provision.extension}:${index}`,
          use: provision.use,
          input,
          render: (value: unknown) => chain(index + 1, [...values, value]),
        })
      }
      return chain(0, [])
    },
    api: { action: async () => ({}), compact: async () => ({}) },
    column: () => '',
    ComposerModes: point('ultimate.composerModes'),
    ConversationKind: point('ultimate.conversationKind'),
    defineEvent: (name: string) => ({ name, is: () => true }),
    definePoint: (name: string) => ({ point: name }),
    defineWebExtension: (facet: unknown) => facet,
    ErrorReport: point('ultimate.errorReport'),
    errorMessage: (error: unknown) => String(error),
    events: { emit: () => {}, on: () => () => {} },
    FileUpload: point('ultimate.fileUpload'),
    Header: ({ children }: { children?: ReactNode }) => h('header', null, children),
    InputSummary: point('ultimate.inputSummary'),
    insertIntoComposer: () => {},
    LandingMark: point('ultimate.landingMark'),
    MessageReference: point('ultimate.messageReference'),
    ParkedRuns: point('ultimate.parked'),
    PhonePaletteButton: () => null,
    ProjectLabel: point('ultimate.projectLabel'),
    provide: (at: Point, use: unknown) => ({ point: at.point, use }),
    Provided: ({
      point: at,
      input,
      children,
    }: {
      point: Point
      input: unknown
      children: (value: unknown) => ReactNode
    }) => {
      const provision = registry.provisionOf(records(), at.point)
      if (!provision) return children(undefined)
      return h(Provide, {
        key: `${provision.extension}:${provision.version}`,
        use: provision.use,
        input,
        render: children,
      })
    },
    Rendered: ({ children }: { children?: ReactNode }) => children,
    RunStart: point('ultimate.runStart'),
    shortenPath: format.shortenPath,
    Sidebar: () => null,
    Slot: ({ name, layout }: { name: SlotName; layout?: Record<string, number> }) => {
      const items = registry.slotItems(records(), name, layout)
      state.slotOrder[name] = items.map((item) => item.id ?? `${item.extension}:?`)
      return items.map((item) => h(Fragment, { key: item.key }, h(item.component)))
    },
    StatusLine: () => null,
    useAction: (ref?: { extension?: string; name?: string }) => ({
      data: ref?.extension === 'sidebar' && ref.name === 'config' ? { recent: 5 } : undefined,
      error: undefined,
      loading: false,
      refetch: async () => undefined,
    }),
    useConversation: () => undefined,
    useConversationSummary: (id?: number) =>
      state.conversations.find((conversation) => conversation.id === id),
    useConversations: () => state.conversations,
    useDoc: (ref: { kind: string }) => docs[ref.kind]?.(),
    useDocOf: (_conversation: number, ref: { kind: string }) => docs[ref.kind]?.(),
    useEvent: () => {},
    useEvents: () => undefined,
    useExtensionUiState: (key: string, initial: unknown) => uiState(`ext.ui.${key}`, initial),
    useExtensions: () => records(),
    useNow: () => state.now,
    useStore: (select: (value: typeof state.store) => unknown) => select(state.store),
    useSystem: () => ({
      project: { name: 'app', root: '/home/node/app' },
      machine: { home: '/home/node' },
      extensions: [],
    }),
    useTasks: () => undefined,
    useTranscript: () => [],
    useUiState: uiState,
    useUltimate: () => ({ ...actions, surface: state.surface }),
    useViewport: () => 'desktop',
    WaitingQuestions: point('ultimate.waitingQuestions'),
  }
})

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
    h('button', props, children),
}))
vi.mock('@/components/ui/collapsible', async () => {
  const { createContext, useContext } = await import('react')
  const Toggle = createContext<((open: boolean) => void) | undefined>(undefined)
  return {
    Collapsible: ({
      children,
      onOpenChange,
      ...props
    }: { children?: ReactNode; onOpenChange?: (open: boolean) => void } & Record<
      string,
      unknown
    >) => {
      if (onOpenChange) state.toggles.push(onOpenChange)
      return h(Toggle.Provider, { value: onOpenChange }, h('div', props, children))
    },
    CollapsibleContent: ({ children }: { children?: ReactNode }) => h(Fragment, null, children),
    CollapsibleTrigger: ({
      children,
      ...props
    }: { children?: ReactNode } & Record<string, unknown>) => {
      const toggle = useContext(Toggle)
      const label = props['aria-label']
      if (typeof label === 'string' && toggle) state.foldTriggers[label] = toggle
      return h('button', props, children)
    },
  }
})
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children?: ReactNode; open?: boolean }) =>
    open ? children : null,
  DialogContent: ({ children }: { children?: ReactNode }) => h(Fragment, null, children),
  DialogDescription: ({ children }: { children?: ReactNode }) => h('p', null, children),
  DialogTitle: ({ children }: { children?: ReactNode }) => h('h2', null, children),
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuContent: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuItem: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => children ?? null,
  TooltipContent: ({ children }: { children?: ReactNode }) => children ?? null,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/kbd', () => ({
  Kbd: ({ children }: { children?: ReactNode }) => h('kbd', null, children),
}))
vi.mock('@/components/ai/message', () => ({
  MentionText: ({ text }: { text: string }) => h('span', null, text),
  Message: ({ children }: { children?: ReactNode }) => h('div', null, children),
  MessageResponse: ({ children }: { children?: ReactNode }) => h('div', null, children),
}))
vi.mock('@/components/ai/shimmer', () => ({
  Shimmer: ({ children }: { children?: ReactNode }) => h('span', null, children),
}))
vi.mock('@/components/ai/tool', () => {
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return {
    Tool: pass,
    ToolContent: pass,
    ToolDiagnostics: pass,
    ToolHeader: pass,
    ToolOutput: pass,
    ToolSection: pass,
  }
})
vi.mock('@ultimate/ext/settings/ui.tsx', () => ({
  openSettings: () => {},
  SettingsSection: { point: 'settings.section' },
}))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  ModelTargetPoint: { point: 'models.target' },
  useFamilies: () => undefined,
}))
vi.mock('@ultimate/ext/coding-tools/ui.tsx', () => ({
  Committed: { name: 'committed' },
  StateMark: () => null,
}))
vi.mock('@ultimate/ext/questions/ui.tsx', () => ({
  AnswerAction: { extension: 'questions', name: 'answer' },
  DismissAction: { extension: 'questions', name: 'dismiss' },
  MessageQuestions: () => null,
  waiting: () => [],
}))
vi.mock('@ultimate/ext/subagents/definitions.tsx', () => ({ DefinitionDialog: () => null }))
vi.mock('@ultimate/ext/subagents/persona.tsx', () => ({ PersonaButton: () => null }))
vi.mock('@ultimate/ext/subagents/section.tsx', () => ({
  useAgentsSection: () => ({ id: 'agents', title: 'Agents', body: () => null }),
}))
vi.mock('@ultimate/ext/subagents/messages.tsx', () => ({
  AgentInbox: () => null,
  AgentInput: () => null,
  AgentMessages: () => null,
}))
vi.mock('@ultimate/ext/lineage/branchmode.tsx', () => ({
  BranchFolderPicker: () => null,
  useBranchMode: () => undefined,
  useBranchTarget: () => undefined,
}))
vi.mock('@ultimate/ext/automations/panel.tsx', () => ({ AutomationsPanel: () => null }))
vi.mock('@ultimate/ext/automations/chip.tsx', () => ({ Chip: () => null }))
vi.mock('@ultimate/ext/automations/parts.tsx', async (original) => ({
  ...(await original<typeof import('@ultimate/ext/automations/parts.tsx')>()),
  useAutomations: () => ({ data: state.automations }),
}))
vi.mock('@ultimate/ext/workspaces/log.tsx', () => ({
  headline: () => '',
  LanderLogEntry: () => null,
  LanderReport: () => null,
  toneOf: () => 'landed',
  WorkspaceCall: () => null,
}))
vi.mock('@ultimate/ext/workspaces/landing.tsx', () => ({
  CommitCount: () => null,
  LandedAt: () => null,
  LandingCard: () => null,
  Review: { point: 'workspaces.review' },
  useGithubRepo: () => null,
}))
vi.mock('@ultimate/ext/workspaces/project-label.ts', () => ({ worktreeLabel: () => undefined }))

import { Slot } from '@/sdk'
import { OpenLatest } from '@ultimate/ext/sidebar/ordinary.tsx'
import sidebarFacet from '@ultimate/ext/sidebar/web.tsx'
import lineageFacet from '@ultimate/ext/lineage/web.tsx'
import supercoordinatorFacet from '@ultimate/ext/supercoordinator/web.tsx'
import workspacesFacet from '@ultimate/ext/workspaces/web.tsx'
import inboxFacet from '@ultimate/ext/inbox/web.tsx'
import automationsFacet from '@ultimate/ext/automations/web.tsx'
import conversationsFacet from '@ultimate/ext/conversations/web.tsx'
import memoryFacet from '@ultimate/ext/memory/web.tsx'
import threadsFacet from '@ultimate/ext/threads/web.tsx'
import subagentsFacet from '@ultimate/ext/subagents/web.tsx'

const allFacets = [
  ['sidebar', sidebarFacet],
  ['lineage', lineageFacet],
  ['supercoordinator', supercoordinatorFacet],
  ['workspaces', workspacesFacet],
  ['inbox', inboxFacet],
  ['automations', automationsFacet],
  ['conversations', conversationsFacet],
  ['memory', memoryFacet],
  ['threads', threadsFacet],
  ['subagents', subagentsFacet],
] as const

type Facet = {
  slots?: Record<string, { id?: string; component: unknown; order?: number }[]>
  provides?: { point: string; use: unknown }[]
}
const facet = (name: string, list: readonly (readonly [string, unknown])[] = allFacets) =>
  list.find(([id]) => id === name)![1] as Facet

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Conversation ${id}`,
  busy: false,
  inputAt: state.now - id * 1000,
  ...extra,
})

function seed() {
  state.slots = new Map()
  state.slotOrder = {}
  state.layoutMap = {}
  state.shown = []
  state.ui = new Map()
  state.surface = 'agent'
  state.coordinator = { name: 'ultimate' }
  state.standing = { ultimate: 1, helper: 2 }
  state.memories = {
    one: { kind: 'fact', line: 'One fact', body: 'One fact in full.', updated: 1 },
    two: { kind: 'decision', line: 'Two', body: 'Two in full.', updated: 2 },
  }
  state.conversations = [
    conversation(1, { label: 'agent', title: '@ultimate', inputAt: state.now - 1000 }),
    conversation(2, { label: 'agent', title: '@helper', inputAt: state.now - 2000 }),
    conversation(3, { label: 'lander', title: '@lander', inputAt: state.now - 3000 }),
    conversation(12, {
      label: 'coordinator',
      title: 'Open branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: state.now - 4000,
    }),
    conversation(13, {
      label: 'coordinator',
      title: 'Landed branch',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: state.now - 9000,
    }),
    conversation(22, { label: 'chat', title: 'Pinned chat', inputAt: state.now - 5000 }),
    conversation(40, {
      label: 'worker',
      title: 'A child',
      parentConversationId: 1,
      ownerTaskId: 5,
      busy: true,
    }),
    conversation(41, {
      label: 'worker',
      title: 'Branch child',
      parentConversationId: 13,
      ownerTaskId: 6,
    }),
  ]
  state.overview = {
    1: { runState: 'working' },
    12: { summary: 'Summary of the open branch', summaryStatus: 'done' },
    40: { runState: 'working' },
  }
  state.store = { view: { conversation: { id: 12 } }, requested: 12 }
  state.workspaceIndex = {
    items: {},
    queue: [],
    landers: {},
    landerConversations: { '/repo': 3 },
    results: {
      landed: {
        outcome: 'landed',
        conversationId: 13,
        lander: 3,
        sha: 'b',
        steps: [{ step: 'landed', at: state.now - 1000 }],
        at: state.now - 1000,
        target: 'main',
        tip: 't',
        divergence: 'None',
      },
    },
  }
  state.landings = [
    {
      type: 'landed',
      entry: 5,
      at: state.now - 1000,
      sha: 'b',
      base: 'a',
      commits: 1,
      from: 13,
      lander: 3,
    },
  ]
  state.automations = [
    {
      id: 'A1',
      name: 'Nightly sweep',
      enabled: true,
      createdAt: 1,
      updatedAt: 1,
      fires: 0,
      runs: [],
      nextAt: state.now + 3_600_000,
      trigger: { kind: 'schedule' },
      action: { kind: 'wake', to: '@ultimate' },
      words: { trigger: 'every night', action: 'wake @ultimate' },
    },
  ]
  state.messages = []
  state.ui.set('ext.conversations.pinned', [22])
  state.ui.set('ext.conversations.expanded', [1, 13])
  state.foldTriggers = {}
}

function renderSidebar() {
  state.toggles = []
  state.foldTriggers = {}
  let html = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  // Open every fold (Earlier, Concluded, subagents) and render again.
  for (const toggle of state.toggles.splice(0)) toggle(true)
  html = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  return html
}

beforeEach(() => {
  state.facets = allFacets.map(([name, extension]) => ({ name, extension }))
  seed()
})

function expectContribution(owner: string, slot: string, id: string) {
  const slots = facet(owner).slots ?? {}
  const entries = Object.entries(slots).flatMap(([slotName, items]) =>
    (Array.isArray(items) ? items : []).map((item) => ({ slot: slotName, id: item.id })),
  )
  expect(entries).toContainEqual({ slot, id })
}

it('places each owner’s contribution with its agreed id and slot, and renders the parts in order', () => {
  expectContribution('sidebar', 'sidebar.header', 'sidebar.title')
  expectContribution('memory', 'sidebar.title.actions', 'memory.button')
  expectContribution('supercoordinator', 'sidebar.header', 'supercoordinator.ultimate-row')
  expectContribution('inbox', 'sidebar.header', 'inbox.row')
  expectContribution('workspaces', 'sidebar.header', 'workspaces.lander')
  expectContribution('subagents', 'sidebar.header', 'subagents.standing')
  expectContribution('automations', 'sidebar.main', 'automations.section')
  expectContribution('sidebar', 'sidebar.main', 'sidebar.pinned')
  expectContribution('lineage', 'sidebar.main', 'lineage.in-flight')
  expectContribution('conversations', 'sidebar.main', 'conversations.summary')
  expectContribution('lineage', 'sidebar.footer', 'lineage.history')
  expectContribution('sidebar', 'sidebar.footer', 'sidebar.chats')
  // The recording overlay lives in conversations, so the sidebar keeps only its landing overlay.
  expect((sidebarFacet as { slots?: Record<string, unknown> }).slots?.overlay).toEqual([OpenLatest])

  const html = renderSidebar()
  expect(state.slotOrder['sidebar.header']).toEqual([
    'sidebar.title',
    'supercoordinator.ultimate-row',
    'inbox.row',
    'workspaces.lander',
    'subagents.standing',
  ])
  expect(state.slotOrder['sidebar.main']).toEqual([
    'automations.section',
    'sidebar.pinned',
    'lineage.in-flight',
    'conversations.summary',
  ])
  expect(state.slotOrder['sidebar.footer']).toEqual(['lineage.history', 'sidebar.chats'])
  expect(state.slotOrder['sidebar.title.actions']).toEqual(['memory.button'])

  // The sidebar renders its three sections in order, and the parts in the decided order.
  const header = html.indexOf('data-sidebar-region="header"')
  const main = html.indexOf('data-sidebar-region="main"')
  const footer = html.indexOf('data-sidebar-region="footer"')
  expect(header).toBeGreaterThan(-1)
  expect(header).toBeLessThan(main)
  expect(main).toBeLessThan(footer)
  const order = [
    'aria-label="Project"',
    'data-standing="ultimate"',
    'data-inbox-sidebar',
    'data-lander-row',
    'data-standing="helper"',
    'data-sidebar-section="automations"',
    'data-sidebar-pinned',
    'data-in-flight="12"',
    'data-summary-conversation="12"',
    'data-lineage-history',
    'aria-label="Ordinary conversations"',
  ].map((marker) => html.indexOf(marker))
  expect(order.every((position) => position > -1)).toBe(true)
  expect(order.slice(1).every((position, index) => order[index] < position)).toBe(true)
  // The memory button fills the title actions slot and shows the count.
  expect(html).toContain('data-project-memory="1"')
  expect(html).toContain('aria-label="Open the project memory, 2 memories"')

  // Without a contribution to the title actions slot, the title row still shows without a button.
  state.facets = allFacets
    .filter(([name]) => name !== 'memory')
    .map(([name, extension]) => ({ name, extension }))
  const withoutMemory = renderSidebar()
  expect(withoutMemory).toContain('aria-label="Project"')
  expect(withoutMemory).not.toContain('data-project-memory')
})

it('orders a new id between built-ins, moves an overridden built-in, and places an unlisted contribution after them', () => {
  state.facets = [
    ...allFacets.map(([name, extension]) => ({ name, extension })),
    {
      name: 'mine',
      extension: {
        slots: {
          'sidebar.header': [
            {
              id: 'mine.new',
              component: () => h('span', { 'data-marker': 'mine.new' }, 'new'),
            },
            {
              id: 'mine.extra',
              component: () => h('span', { 'data-marker': 'mine.extra' }, 'extra'),
              order: -10,
            },
          ],
        },
        provides: [
          {
            point: 'sidebar.layout',
            use: () => ({ 'mine.new': 250, 'workspaces.lander': 50 }),
          },
        ],
      },
    },
  ]
  const html = renderSidebar()
  expect(state.slotOrder['sidebar.header']).toEqual([
    'workspaces.lander',
    'sidebar.title',
    'supercoordinator.ultimate-row',
    'mine.new',
    'inbox.row',
    'subagents.standing',
    'mine.extra',
  ])
  const positions = [
    'data-lander-row',
    'aria-label="Project"',
    'data-standing="ultimate"',
    'data-marker="mine.new"',
    'data-inbox-sidebar',
    'data-standing="helper"',
    'data-marker="mine.extra"',
  ].map((marker) => html.indexOf(marker))
  for (let index = 1; index < positions.length; index++)
    expect(positions[index - 1]).toBeLessThan(positions[index])
})

it('keeps the header, Automations, pinned chats, the summary and chats while lineage is disabled, with no In flight or Earlier', () => {
  state.facets = allFacets
    .filter(([name]) => name !== 'lineage')
    .map(([name, extension]) => ({ name, extension }))
  const html = renderSidebar()
  expect(html).toContain('aria-label="Project"')
  expect(html).toContain('data-standing="ultimate"')
  expect(html).toContain('data-inbox-sidebar')
  expect(html).toContain('data-lander-row')
  expect(html).toContain('data-standing="helper"')
  expect(html).toContain('data-sidebar-section="automations"')
  expect(html).toContain('data-sidebar-pinned')
  expect(html).toContain('data-summary-conversation="12"')
  expect(html).toContain('aria-label="Ordinary conversations"')
  expect(html).not.toContain('data-in-flight')
  expect(html).not.toContain('data-lineage-history')
  expect(html).not.toContain('Earlier ·')
  expect(html).not.toContain('Concluded ·')
})

it('shows the subagent fold under the @ultimate row and under an Earlier branch row', () => {
  const html = renderSidebar()
  expect(html).toContain('aria-label="Sub-agents of conversation 1"')
  expect(html).toContain('aria-label="Sub-agents of conversation 13"')
  expect(html).toContain('data-child-conversation="40"')
  expect(html).toContain('data-child-conversation="41"')
  // The fold under the @ultimate row sits inside its header contribution, before the Inbox row.
  expect(html.indexOf('aria-label="Sub-agents of conversation 1"')).toBeLessThan(
    html.indexOf('data-inbox-sidebar'),
  )
})

it('shows the subagents of an ordinary chat row as a closed fold, and none for a chat without subagents', () => {
  state.conversations.push(
    conversation(50, { label: 'chat', title: 'Delegating chat', inputAt: state.now - 500 }),
    conversation(51, {
      label: 'worker',
      title: 'A chat child',
      parentConversationId: 50,
      ownerTaskId: 8,
    }),
    conversation(60, { label: 'chat', title: 'Plain chat', inputAt: state.now - 600 }),
  )
  state.toggles = []
  state.foldTriggers = {}
  const first = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  const fold = first.indexOf('aria-label="Sub-agents of conversation 50"')
  expect(fold).toBeGreaterThan(-1)
  expect(first.slice(fold, first.indexOf('</button>', fold))).toContain('Sub-agents · 1')
  expect(first).not.toContain('data-child-conversation="51"')
  expect(first).not.toContain('aria-label="Sub-agents of conversation 60"')

  // Opening the fold shows the chat's child row.
  state.foldTriggers['Sub-agents of conversation 50']!(true)
  const opened = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  expect(opened).toContain('data-child-conversation="51"')
})

it('shows the subagents of a pinned chat open in the pinned group, with a fold trigger that hides the lines', () => {
  state.ui.set('ext.conversations.pinned', [23, 22])
  state.conversations.push(
    conversation(23, { label: 'chat', title: 'Pinned without children', inputAt: state.now - 450 }),
    conversation(61, {
      label: 'scout',
      title: 'First pinned child',
      parentConversationId: 22,
      ownerTaskId: 9,
    }),
    conversation(62, {
      label: 'worker',
      title: 'Second pinned child',
      parentConversationId: 22,
      ownerTaskId: 10,
    }),
  )
  state.toggles = []
  state.foldTriggers = {}
  const first = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  const start = first.indexOf('data-sidebar-pinned')
  const end = first.indexOf('data-in-flight', start)
  expect(start).toBeGreaterThan(-1)
  expect(end).toBeGreaterThan(start)
  const pinned = first.slice(start, end)
  const firstRow = pinned.indexOf('data-ui="pinned-row"')
  const secondRow = pinned.indexOf('data-ui="pinned-row"', firstRow + 1)
  const trigger = pinned.indexOf('aria-label="Sub-agents of conversation 22"')
  const child61 = pinned.indexOf('data-child-conversation="61"')
  const child62 = pinned.indexOf('data-child-conversation="62"')
  expect(firstRow).toBeGreaterThan(-1)
  expect(secondRow).toBeGreaterThan(firstRow)
  expect(trigger).toBeGreaterThan(firstRow)
  expect(trigger).toBeLessThan(secondRow)
  expect(pinned.slice(trigger, pinned.indexOf('</button>', trigger))).toContain('Sub-agents · 2')
  expect(child61).toBeGreaterThan(trigger)
  expect(child62).toBeGreaterThan(trigger)
  expect(child62).toBeLessThan(secondRow)
  for (const child of [child61, child62]) {
    const row = pinned.slice(
      pinned.lastIndexOf('<button', child),
      pinned.indexOf('</button>', child),
    )
    expect(row).toContain('└')
    expect(row).toContain('mx-2 flex h-6')
  }
  // The second pinned chat has no fold and no child rows.
  expect(pinned).not.toContain('aria-label="Sub-agents of conversation 23"')
  expect(pinned.slice(secondRow)).not.toContain('data-child-conversation')
})

it('shows an In flight branch row with its visible subagent rows, fold trigger and next branch', () => {
  const child = (
    id: number,
    parentConversationId: number,
    extra: Partial<ConversationSummary> = {},
  ): ConversationSummary => ({
    id,
    label: 'worker',
    title: `Child ${id}`,
    busy: false,
    parentConversationId,
    ownerTaskId: id,
    ...extra,
  })
  state.conversations = [
    ...state.conversations.filter((item) => item.id !== 12 && item.id !== 13),
    conversation(70, {
      label: 'coordinator',
      title: 'Many subagents',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: state.now - 100,
    }),
    conversation(71, {
      label: 'coordinator',
      title: 'Few subagents',
      branchOf: { conversationId: 1, at: 1 },
      inputAt: state.now - 200,
    }),
    child(701, 70, { busy: true }),
    child(702, 70, { answerAt: state.now - 1000 }),
    child(703, 70, { answerAt: state.now - 2000 }),
    child(704, 70, { answerAt: state.now - 3000 }),
    child(705, 70, { answerAt: state.now - 4000 }),
    child(711, 71, { answerAt: state.now - 5000 }),
    child(712, 71, { answerAt: state.now - 6000 }),
  ]
  state.overview = {
    ...state.overview,
    70: { feature: 'Ledger Task', runState: 'working' },
    71: { feature: 'Ledger Tasks' },
    701: { runState: 'working' },
    702: { runState: 'answered' },
    703: { runState: 'answered' },
    704: { runState: 'answered' },
    705: { runState: 'answered' },
    711: { runState: 'answered' },
    712: { runState: 'answered' },
  }
  state.ui.delete('ext.conversations.expanded')
  state.toggles = []
  state.foldTriggers = {}

  const first = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  const inFlightStart = first.indexOf('data-sidebar-section="in-flight"')
  const footerStart = first.indexOf('data-sidebar-region="footer"', inFlightStart)
  expect(inFlightStart).toBeGreaterThan(-1)
  expect(footerStart).toBeGreaterThan(inFlightStart)
  const inFlight = first.slice(inFlightStart, footerStart)
  const firstBranch = inFlight.indexOf('data-in-flight="70"')
  const child701 = inFlight.indexOf('data-child-conversation="701"')
  const child702 = inFlight.indexOf('data-child-conversation="702"')
  const child703 = inFlight.indexOf('data-child-conversation="703"')
  const trigger = inFlight.indexOf('aria-label="Sub-agents of conversation 70"')
  const secondBranch = inFlight.indexOf('data-in-flight="71"')
  const child711 = inFlight.indexOf('data-child-conversation="711"')
  const child712 = inFlight.indexOf('data-child-conversation="712"')
  expect(firstBranch).toBeGreaterThan(-1)
  expect(child701).toBeGreaterThan(firstBranch)
  expect(child702).toBeGreaterThan(child701)
  expect(child703).toBeGreaterThan(child702)
  expect(trigger).toBeGreaterThan(child703)
  expect(inFlight.slice(trigger, inFlight.indexOf('</button>', trigger))).toContain(
    'Sub-agents · 2',
  )
  expect(inFlight).not.toContain('data-child-conversation="704"')
  expect(inFlight).not.toContain('data-child-conversation="705"')
  expect(secondBranch).toBeGreaterThan(trigger)
  expect(child711).toBeGreaterThan(secondBranch)
  expect(child712).toBeGreaterThan(child711)
  expect(inFlight).not.toContain('aria-label="Sub-agents of conversation 71"')
  expect(inFlight.match(/Sub-agents ·/g)).toHaveLength(1)

  state.foldTriggers['Sub-agents of conversation 70']!(true)
  expect(state.ui.get('ext.conversations.expanded')).toEqual([70])
  const opened = renderToStaticMarkup(h(Slot, { name: 'sidebar' }))
  const openedInFlight = opened.slice(
    opened.indexOf('data-sidebar-section="in-flight"'),
    opened.indexOf(
      'data-sidebar-region="footer"',
      opened.indexOf('data-sidebar-section="in-flight"'),
    ),
  )
  const openedTrigger = openedInFlight.indexOf('aria-label="Sub-agents of conversation 70"')
  const child704 = openedInFlight.indexOf('data-child-conversation="704"')
  const child705 = openedInFlight.indexOf('data-child-conversation="705"')
  expect(child704).toBeGreaterThan(openedTrigger)
  expect(child705).toBeGreaterThan(child704)
})

it('registers no removed sidebar insertion point in any of the facets', () => {
  const removed = [
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const [name, extension] of allFacets) {
    const facetModule = extension as Facet
    for (const point of removed) {
      expect({ name, entries: Object.keys(facetModule.slots ?? {}) }).not.toEqual({
        name,
        entries: expect.arrayContaining([point]),
      })
      expect({ name, points: (facetModule.provides ?? []).map((item) => item.point) }).not.toEqual({
        name,
        points: expect.arrayContaining([point]),
      })
    }
  }
})

it('shows no lander row and lists the lander conversation in Earlier without workspaces, and no @ultimate row without supercoordinator', () => {
  state.facets = allFacets
    .filter(([name]) => name !== 'workspaces' && name !== 'supercoordinator')
    .map(([name, extension]) => ({ name, extension }))
  state.coordinator = undefined
  state.standing = { helper: 2 }
  const html = renderSidebar()
  expect(html).not.toContain('data-lander-row')
  expect(html).not.toContain('data-standing="ultimate"')
  expect(html).toContain('aria-label="Project"')
  expect(html).toContain('data-standing="helper"')
  // The lander conversation is unclaimed and stays reachable in Earlier.
  expect(html).toContain('Earlier ·')
  expect(html).toContain('data-conversation="3"')
  // The keeper conversation 1 is in no list.
  expect(html).not.toContain('data-conversation="1"')
})

it('renders a conversations.row-menu provider item in a row menu', () => {
  state.facets = [
    ...allFacets.map(([name, extension]) => ({ name, extension })),
    {
      name: 'row-menu-test',
      extension: {
        provides: [
          {
            point: 'conversations.row-menu',
            use: (id: number) => ({
              items: h('span', { key: 'menu', 'data-test-row-menu': id }, 'Stop all and pause'),
            }),
          },
        ],
      },
    },
  ]
  const html = renderSidebar()
  expect(html).toContain('data-test-row-menu="22"')
  expect(html).toContain('Stop all and pause')
})
