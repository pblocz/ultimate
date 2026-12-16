/**
 * @ultimate's row of the sidebar header: the supercoordinator facet registers `supercoordinator.ultimate-row` in
 * `sidebar.header`, claims its conversation in `conversations.listed`, and the row shows @ultimate's own state.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { conversationState } from '@ultimate/lib/message-state.ts'

const state = vi.hoisted(() => ({
  coordinator: undefined as { name?: string; id?: number } | undefined,
  overview: {} as Record<number, { runState?: string; feature?: string; activity?: string }>,
  parked: undefined as ReadonlySet<number> | undefined,
  talked: 0,
  onOpen: undefined as (() => void) | undefined,
  conversations: [] as ConversationSummary[],
  docs: {} as Record<string, unknown>,
  shown: undefined as number | undefined,
  underRows: [] as number[],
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
    AllProvided: ({ children }: { children: (values: readonly unknown[]) => ReactNode }) =>
      children([new Set(state.underRows)]),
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
      children(point?.point === 'ultimate.parked' ? state.parked : undefined),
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
    useUltimate: () => ({ ...state.actions, surface: 'agent' }),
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
  ConversationsListed: { point: 'conversations.listed' },
  UnderRow: ({ id }: { id: number }) => h('div', { 'data-under-row': id }),
  topOf: (id: number | undefined, conversations: ConversationSummary[]) => {
    let current = conversations.find((item) => item.id === id)
    while (current?.parentConversationId !== undefined)
      current = conversations.find((item) => item.id === current!.parentConversationId)
    return current
  },
  useLiveConversations: () => {
    const conversations = state.conversations.map((item) => ({ ...item }))
    const working = new Map<number, 'self' | 'subagents'>()
    for (const conversation of conversations) {
      if (!conversation.busy) continue
      let top = conversation
      while (top.parentConversationId !== undefined)
        top = conversations.find((item) => item.id === top.parentConversationId) ?? top
      working.set(top.id, top.id === conversation.id ? 'self' : 'subagents')
    }
    return { conversations, overview: state.overview, working }
  },
  useShownId: () => state.store.view?.conversation.id ?? state.store.requested ?? state.shown,
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  OpenCoordinatorAction: { extension: 'subagents', name: 'openCoordinator' },
  SubagentFold: ({ conversation }: { conversation: number }) =>
    h('div', { 'data-subagent-fold': conversation }),
  StandingPhase: () => h('span', null, 'working'),
  StandingState: ({ id, state: status }: { id?: number; state: string }) =>
    h(
      'span',
      null,
      status === 'working' && id !== undefined
        ? 'working'
        : status === 'waits'
          ? 'waits on you'
          : status,
    ),
  standingPresence: (status: string, busy: boolean) =>
    status === 'working' || (busy && status === 'waits')
      ? 'working'
      : status === 'waits'
        ? 'waiting'
        : 'idle',
  StandingRow: ({
    conversation,
    name,
    shown,
    onOpen,
    presence,
    children,
  }: {
    conversation?: { id?: number }
    name: string
    shown: boolean
    onOpen: () => void
    presence: string
    children?: ReactNode
  }) => {
    state.onOpen = onOpen
    return h(
      'div',
      {
        'data-conversation': conversation?.id,
        'data-presence': presence,
        'data-selected': shown || undefined,
        'data-standing': name,
      },
      children,
    )
  },
  standingStateOf: (
    ultimateId: number | undefined,
    runStates: Record<number, { runState?: string }>,
    parked: ReadonlySet<number>,
    log: {
      messages: readonly {
        from: number | 'user' | 'remote'
        to: number | 'user' | 'remote'
        reply: boolean
        state: string
      }[]
    },
  ) => {
    if (!log || !Array.isArray(log.messages)) throw new Error('missing log')
    return (conversation: { id: number } | undefined, busy: boolean) =>
      conversation === undefined
        ? 'idle'
        : conversationState(
            {
              id: conversation.id,
              kind: conversation.id === ultimateId ? 'primary' : 'other',
              runState: runStates[conversation.id]?.runState as never,
              busy,
              parked: parked.has(conversation.id),
              primary: ultimateId,
            },
            log,
          )
  },
  talkToCoordinator: async () => {
    state.talked += 1
  },
  useCoordinator: () => state.coordinator,
}))

import facet from '../../web.tsx'
import { UltimateSidebarRow, useUltimateListed } from '../../ultimate-row.tsx'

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
const render = () => renderToStaticMarkup(h(UltimateSidebarRow))

beforeEach(() => {
  state.coordinator = { name: 'ultimate', id: 1 }
  state.overview = {}
  state.conversations = []
  state.docs = {}
  state.shown = undefined
  state.underRows = []
  state.sidebarState = {}
  state.store = { view: undefined, requested: undefined }
  state.now = 1_000
  state.parked = undefined
  state.talked = 0
  state.onOpen = undefined
})

it('registers supercoordinator.ultimate-row in sidebar.header and claims its conversation for conversations.listed', () => {
  expect(facet.slots?.['sidebar.header']).toEqual([
    { id: 'supercoordinator.ultimate-row', component: UltimateSidebarRow },
  ])
  const point = facet.provides?.find((item) => item.point === 'ultimate.waitingQuestions') // sanity
  expect(point).toBeDefined()
  expect(facet.provides?.map((item) => item.point)).toContain('conversations.listed')
  const removed = [
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const name of removed) {
    expect(Object.keys(facet.slots ?? {})).not.toContain(name)
    expect(facet.provides?.map((item) => item.point)).not.toContain(name)
  }
})

it('claims the coordinator conversation through conversations.listed', () => {
  function Probe() {
    return h('span', { 'data-listed': [...useUltimateListed()].join(',') })
  }
  expect(renderToStaticMarkup(h(Probe))).toContain('data-listed="1"')
  state.coordinator = undefined
  expect(renderToStaticMarkup(h(Probe))).toContain('data-listed=""')
})

it('shows @ultimate working, idle or waits on you only for its own open card, and idles with no conversation', () => {
  // A card another conversation asked does not make @ultimate wait.
  state.conversations = [conversation({ busy: true })]
  state.docs.board = { messages: [card(5)], next: 2 }
  const busy = render()
  expect(busy).toContain('working')
  expect(busy).toContain('data-conversation="1"')
  // Its own open card outranks its work.
  state.conversations = [conversation({ busy: true, inputAt: 1 })]
  state.docs.board = { messages: [card(1)], next: 2 }
  expect(render()).toContain('waits on you')
  state.docs.board = { messages: [], next: 1 }
  state.conversations = [conversation()]
  expect(render()).toContain('>idle<')
  state.conversations = []
  const noConversation = render()
  expect(noConversation).toContain('>idle<')
  expect(noConversation).not.toContain('data-conversation')
  // Without a coordinator there is no @ultimate row.
  state.coordinator = undefined
  expect(render()).toBe('')
})

it('draws the subagent fold and the conversations.under-row rows under the @ultimate row', () => {
  state.conversations = [conversation()]
  state.docs.board = { messages: [], next: 1 }
  state.store = { view: { conversation: { id: 1 } }, requested: 1 }
  const html = render()
  expect(html).toContain('data-subagent-fold="1"')
  expect(html).toContain('data-under-row="1"')
  expect(html.indexOf('data-standing="ultimate"')).toBeLessThan(
    html.indexOf('data-subagent-fold="1"'),
  )
})

it('shows the paused state, the latest age, the selected row, the fallback name and opens the coordinator', () => {
  state.now = 1_000_000
  state.coordinator = { id: 1 }
  state.conversations = [conversation({ inputAt: 500_000, answerAt: 900_000 })]
  state.parked = new Set([1])
  state.docs.board = { messages: [], next: 1 }
  state.docs['subagents.coordinator'] = undefined
  state.store = { view: { conversation: { id: 1 } }, requested: 1 }
  const html = render()
  expect(html).toContain('data-standing="ultimate"')
  expect(html).toContain('data-selected="true"')
  expect(html).toContain('data-presence="idle"')
  expect(html).toContain('>paused<')
  expect(html).toContain('ml-auto shrink-0 text-muted-foreground/80')
  expect(html).toContain('>1m<')
  state.onOpen!()
  expect(state.talked).toBe(1)
  state.conversations = [conversation({ inputAt: 900_000, answerAt: 500_000 })]
  expect(render()).toContain('>1m<')

  state.parked = undefined
  state.conversations = [conversation()]
  state.store = { view: undefined, requested: undefined }
  const plain = render()
  expect(plain).not.toContain('data-selected')
  expect(plain).not.toContain('ml-auto shrink-0 text-muted-foreground/80')
})
