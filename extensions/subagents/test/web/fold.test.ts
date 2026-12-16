/**
 * The subagent fold of a conversation row: it shows the child count, unfolds the children, and draws a child's
 * isolated-checkout icon through the `subagents.child-isolated` provider.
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
    useUiState: (key: string, initial: unknown) =>
      key === 'ext.conversations.expanded' ? [state.expanded, () => {}] : [initial, () => {}],
    useUltimate: () => ({
      switchConversation: () => {},
      showSurface: () => {},
    }),
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: pass,
  CollapsibleContent: pass,
  CollapsibleTrigger: pass,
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
