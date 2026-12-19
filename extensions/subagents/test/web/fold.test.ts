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
  expanded: [] as number[],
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
          ? state.expanded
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
