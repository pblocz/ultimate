/**
 * The subagent fold of a conversation row: it shows the child count, unfolds the children, and draws a child's
 * isolated-checkout icon through the `subagents.child-isolated` provider. Its default-open mode shows one-line rows for
 * every descendant and records each chat the user hides.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  isolated: null as ReactNode,
  overview: {} as Record<number, Record<string, unknown>>,
  expanded: [] as number[] | undefined,
  hidden: [] as number[],
  toggles: [] as ((open: boolean) => void)[],
}))

type Point = { point?: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format')
  return {
    ...format,
    AllProvided: ({ children }: { children: (values: readonly unknown[]) => ReactNode }) =>
      children([]),
    api: { action: async () => ({}), compact: async () => ({}) },
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    errorMessage: String,
    events: { emit: () => {} },
    ParkedRuns: { point: 'ultimate.parked' },
    Provided: ({ point, children }: { point?: Point; children: (value: unknown) => ReactNode }) =>
      children(point?.point === 'subagents.child-isolated' ? state.isolated : undefined),
    useConversations: () => state.conversations,
    useDocOf: () => undefined,
    useUiState: (key: string, initial: unknown) => {
      const current =
        key === 'ext.conversations.expanded'
          ? (state.expanded ??= initial as number[])
          : key === 'ext.conversations.subagentsHidden'
            ? state.hidden
            : initial
      const set = (next: unknown) => {
        const value = typeof next === 'function' ? next(current) : next
        if (key === 'ext.conversations.expanded') state.expanded = value as number[]
        if (key === 'ext.conversations.subagentsHidden') state.hidden = value as number[]
      }
      return [current, set]
    },
    useUltimate: () => ({
      switchConversation: () => {},
      showSurface: () => {},
    }),
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({
    children,
    onOpenChange,
    open,
    ...props
  }: {
    children?: ReactNode
    onOpenChange?: (open: boolean) => void
    open?: boolean
  } & Record<string, unknown>) => {
    if (onOpenChange) state.toggles.push(onOpenChange)
    return h('div', { ...props, 'data-open': String(Boolean(open)) }, children)
  },
  CollapsibleContent: pass,
  CollapsibleTrigger: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => h('button', props, children),
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: pass,
  DropdownMenuContent: pass,
  DropdownMenuItem: pass,
  DropdownMenuTrigger: pass,
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', async () => {
  const stateModule = await import('@ultimate/lib/message-state.ts')
  return {
    AgentMark: () => null,
    ConversationPhase: { point: 'conversations.phase' },
    FeatureTag: () => null,
    StateMark: () => null,
    conversationState: stateModule.conversationState,
    isSettledState: stateModule.isSettledState,
    settledState: stateModule.settledState,
    stateTone: stateModule.stateTone,
    stateWord: stateModule.stateWord,
    useAgentTitle: (name: string) => ({ title: name, brand: false }),
    useOverview: () => state.overview,
    useShownId: () => undefined,
  }
})

import { SubagentFold } from '../../rows.tsx'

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

const shownIds = (html: string) =>
  [...html.matchAll(/data-child-conversation="(\d+)"/g)].map((match) => Number(match[1]))

beforeEach(() => {
  state.conversations = [
    { id: 1, label: 'agent', title: 'Parent', busy: false },
    {
      id: 2,
      label: 'worker',
      title: 'A child',
      busy: false,
      parentConversationId: 1,
      ownerTaskId: 5,
    },
  ]
  state.isolated = null
  state.overview = {}
  state.expanded = [1]
  state.hidden = []
  state.toggles = []
})

it('shows the fold for a conversation with one child and draws the checkout icon only with its provider', () => {
  const html = renderToStaticMarkup(h(SubagentFold, { conversation: 1 }))
  expect(html).toContain('Sub-agents · 1')
  expect(html).toContain('data-child-conversation="2"')
  expect(html).toContain('A child')
  expect(html).not.toContain('Isolated checkout')

  state.isolated = h('span', { 'aria-label': 'Isolated checkout', 'data-checkout': true })
  const withProvider = renderToStaticMarkup(h(SubagentFold, { conversation: 1 }))
  expect(withProvider).toContain('Sub-agents · 1')
  expect(withProvider).toContain('data-checkout="true"')
  expect(withProvider).toContain('aria-label="Isolated checkout"')
  // A conversation with no children draws no fold.
  expect(renderToStaticMarkup(h(SubagentFold, { conversation: 2 }))).toBe('')
})

it('starts a default-open fold open with every descendant, hides its lines when closed, and shows them again', () => {
  state.conversations = [
    { id: 1, label: 'chat', title: 'Parent', busy: false },
    {
      id: 2,
      label: 'worker',
      title: 'A child',
      busy: false,
      parentConversationId: 1,
      ownerTaskId: 5,
    },
    {
      id: 3,
      label: 'worker',
      title: 'Another child',
      busy: false,
      parentConversationId: 1,
      ownerTaskId: 6,
    },
    {
      id: 4,
      label: 'scout',
      title: 'A grandchild',
      busy: false,
      parentConversationId: 2,
      ownerTaskId: 7,
    },
    // A conversation that names the chat as its parent but is not a subagent, such as a thread.
    { id: 5, label: 'thread', title: 'Not a subagent', busy: false, parentConversationId: 1 },
  ]
  state.expanded = []
  state.hidden = []
  state.toggles = []
  const first = renderToStaticMarkup(h(SubagentFold, { conversation: 1, defaultOpen: true }))
  const trigger = first.slice(
    first.indexOf('aria-label="Sub-agents of conversation 1"'),
    first.indexOf('</button>'),
  )
  expect(trigger).toContain('Sub-agents · 3')
  expect(first).toContain('data-child-conversation="2"')
  expect(first).toContain('data-child-conversation="3"')
  expect(first).toContain('data-child-conversation="4"')
  expect(first).not.toContain('data-child-conversation="5"')
  expect(first).toContain('└')
  expect(first).toContain('padding-left:20px')
  expect(first).toContain('padding-left:32px')

  // Closing the fold records the chat as hidden and the next render with that saved state keeps it hidden.
  state.toggles.at(-1)!(false)
  expect(state.hidden).toEqual([1])
  state.toggles = []
  const closed = renderToStaticMarkup(h(SubagentFold, { conversation: 1, defaultOpen: true }))
  expect(closed).toContain('Sub-agents · 3')
  expect(closed).not.toContain('data-child-conversation')

  // Opening it again removes the chat from the hidden list and shows the lines.
  state.toggles.at(-1)!(true)
  expect(state.hidden).toEqual([])
  const open = renderToStaticMarkup(h(SubagentFold, { conversation: 1, defaultOpen: true }))
  expect(open).toContain('data-child-conversation="2"')
  expect(open).toContain('data-child-conversation="3"')
  expect(open).toContain('data-child-conversation="4"')

  // Hiding this chat keeps the chats already hidden.
  state.hidden = [9]
  state.toggles = []
  renderToStaticMarkup(h(SubagentFold, { conversation: 1, defaultOpen: true }))
  state.toggles.at(-1)!(false)
  expect(state.hidden).toEqual([9, 1])
  state.toggles = []
  renderToStaticMarkup(h(SubagentFold, { conversation: 1, defaultOpen: true }))
  state.toggles.at(-1)!(true)
  expect(state.hidden).toEqual([9])
})

it('shows working rows and the newest other rows up to 3, folding 2 or more hidden rows', () => {
  const branch = (id: number): ConversationSummary => ({
    id,
    label: 'coordinator',
    title: `Branch ${id}`,
    busy: false,
    branchOf: { conversationId: 1, at: 1 },
  })
  const answered = (ids: number[]) =>
    Object.fromEntries(ids.map((id) => [id, { runState: 'answered' }]))
  state.expanded = []

  // (a) 5 subagents: 1 working and 4 done at different times.
  state.conversations = [
    branch(1),
    child(2, 1, { busy: true, answerAt: 9000 }),
    child(3, 1, { answerAt: 5000 }),
    child(4, 1, { answerAt: 4000 }),
    child(5, 1, { answerAt: 3000 }),
    child(6, 1, { answerAt: 2000 }),
  ]
  state.overview = answered([3, 4, 5, 6])
  const a = renderToStaticMarkup(h(SubagentFold, { conversation: 1, branch: true }))
  expect(shownIds(a)).toEqual([2, 3, 4])
  expect(a).toContain('Sub-agents · 2')

  // (b) 6 subagents: a working child and a working grandchild whose parent is the oldest done child.
  state.conversations = [
    branch(10),
    child(11, 10, { busy: true }),
    child(12, 10, { answerAt: 1000 }),
    child(13, 12, { busy: true }),
    child(14, 10, { answerAt: 4000 }),
    child(15, 10, { answerAt: 3000 }),
    child(16, 10, { answerAt: 2000 }),
  ]
  state.overview = answered([12, 14, 15, 16])
  const b = renderToStaticMarkup(h(SubagentFold, { conversation: 10, branch: true }))
  expect(shownIds(b)).toEqual([11, 13, 14])
  expect(b).toContain('Sub-agents · 3')
  expect(b).not.toContain('data-child-conversation="12"')
  expect(b).not.toContain('data-child-conversation="15"')
  expect(b).not.toContain('data-child-conversation="16"')
  const grandchildStart = b.lastIndexOf('<button', b.indexOf('data-child-conversation="13"'))
  expect(b.slice(grandchildStart, b.indexOf('</button>', grandchildStart))).toContain(
    'padding-left:32px',
  )

  // (c) 4 working and 2 done: all working rows show and the 2 done rows fold.
  state.conversations = [
    branch(20),
    child(21, 20, { busy: true }),
    child(22, 20, { busy: true }),
    child(23, 20, { busy: true }),
    child(24, 20, { busy: true }),
    child(25, 20, { answerAt: 2000 }),
    child(26, 20, { answerAt: 1000 }),
  ]
  state.overview = answered([25, 26])
  const c = renderToStaticMarkup(h(SubagentFold, { conversation: 20, branch: true }))
  expect(shownIds(c)).toEqual([21, 22, 23, 24])
  expect(c).toContain('Sub-agents · 2')

  // (d) 4 working and 1 done: only 1 row would hide, so all 5 show with no trigger.
  state.conversations = [
    branch(30),
    child(31, 30, { busy: true }),
    child(32, 30, { busy: true }),
    child(33, 30, { busy: true }),
    child(34, 30, { busy: true }),
    child(35, 30, { answerAt: 2000 }),
  ]
  state.overview = answered([35])
  const d = renderToStaticMarkup(h(SubagentFold, { conversation: 30, branch: true }))
  expect(shownIds(d)).toEqual([31, 32, 33, 34, 35])
  expect(d).not.toContain('Sub-agents ·')

  // (e) 4 subagents: only 1 row would hide, so all 4 show with no trigger.
  state.conversations = [
    branch(40),
    child(41, 40, { answerAt: 4000 }),
    child(42, 40, { answerAt: 3000 }),
    child(43, 40, { answerAt: 2000 }),
    child(44, 40, { answerAt: 1000 }),
  ]
  state.overview = answered([41, 42, 43, 44])
  const e = renderToStaticMarkup(h(SubagentFold, { conversation: 40, branch: true }))
  expect(shownIds(e)).toEqual([41, 42, 43, 44])
  expect(e).not.toContain('Sub-agents ·')
})

it('uses the latest input or answer time and breaks a recency tie by the higher id', () => {
  state.conversations = [
    { id: 50, label: 'coordinator', title: 'Branch', busy: false },
    child(51, 50, { inputAt: 100, answerAt: 5000 }),
    child(52, 50, { inputAt: 4500, answerAt: 3000 }),
    child(53, 50, { inputAt: 0, answerAt: 4000 }),
    child(54, 50, { inputAt: 0, answerAt: 4000 }),
    child(55, 50, { inputAt: 0, answerAt: 3000 }),
    child(56, 50, { inputAt: 0, answerAt: 2000 }),
  ]
  state.overview = Object.fromEntries(
    [51, 52, 53, 54, 55, 56].map((id) => [id, { runState: 'answered' }]),
  )
  state.expanded = []
  const html = renderToStaticMarkup(h(SubagentFold, { conversation: 50, branch: true }))
  expect(shownIds(html)).toEqual([51, 52, 54])
  expect(html).toContain('Sub-agents · 3')
  expect(html).not.toContain('data-child-conversation="53"')
})

it('starts a branch fold closed with an empty expanded-state default', () => {
  state.conversations = [
    { id: 60, label: 'coordinator', title: 'Branch', busy: false },
    child(61, 60, { answerAt: 5000 }),
    child(62, 60, { answerAt: 4000 }),
    child(63, 60, { answerAt: 3000 }),
    child(64, 60, { answerAt: 2000 }),
    child(65, 60, { answerAt: 1000 }),
  ]
  state.overview = Object.fromEntries(
    [61, 62, 63, 64, 65].map((id) => [id, { runState: 'answered' }]),
  )
  state.expanded = undefined
  state.toggles = []
  const closed = renderToStaticMarkup(h(SubagentFold, { conversation: 60, branch: true }))
  expect(shownIds(closed)).toEqual([61, 62, 63])
  expect(closed).toContain('Sub-agents · 2')
  state.toggles.at(-1)!(true)
  expect(state.expanded).toEqual([60])
})

it('folds after the visible branch rows and keeps the open choice in the expanded state', () => {
  state.conversations = [
    { id: 1, label: 'coordinator', title: 'Branch', busy: false },
    child(2, 1, { busy: true }),
    child(3, 1, { answerAt: 5000 }),
    child(4, 1, { answerAt: 4000 }),
    child(5, 1, { answerAt: 3000 }),
    child(6, 1, { answerAt: 2000 }),
  ]
  state.overview = {
    3: { runState: 'answered' },
    4: { runState: 'answered' },
    5: { runState: 'answered' },
    6: { runState: 'answered' },
  }
  state.expanded = [9]
  state.hidden = [9]
  state.toggles = []

  const closed = renderToStaticMarkup(h(SubagentFold, { conversation: 1, branch: true }))
  expect(shownIds(closed)).toEqual([2, 3, 4])
  expect(closed).toContain('Sub-agents · 2')
  expect(closed).not.toContain('data-child-conversation="5"')
  expect(closed).not.toContain('data-child-conversation="6"')
  const trigger = closed.indexOf('Sub-agents · 2')
  expect(trigger).toBeGreaterThan(closed.indexOf('data-child-conversation="4"'))

  state.toggles.at(-1)!(true)
  expect(state.expanded).toEqual([9, 1])
  expect(state.hidden).toEqual([9])
  state.toggles = []
  const opened = renderToStaticMarkup(h(SubagentFold, { conversation: 1, branch: true }))
  expect(shownIds(opened)).toEqual([2, 3, 4, 5, 6])
  expect(opened).toContain('Sub-agents · 2')
  expect(opened.indexOf('data-child-conversation="5"')).toBeGreaterThan(
    opened.indexOf('Sub-agents · 2'),
  )

  state.toggles = []
  const openedAgain = renderToStaticMarkup(h(SubagentFold, { conversation: 1, branch: true }))
  expect(shownIds(openedAgain)).toEqual([2, 3, 4, 5, 6])

  state.toggles.at(-1)!(false)
  expect(state.expanded).toEqual([9])
  expect(state.hidden).toEqual([9])
  const reclosed = renderToStaticMarkup(h(SubagentFold, { conversation: 1, branch: true }))
  expect(shownIds(reclosed)).toEqual([2, 3, 4])
  expect(reclosed).not.toContain('data-child-conversation="5"')
  expect(reclosed).not.toContain('data-child-conversation="6"')
})
