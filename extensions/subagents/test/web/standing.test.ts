/** The standing agents group of the sidebar header and the conversations it claims. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<number, Record<string, unknown>>,
  docs: {} as Record<string, unknown>,
  park: undefined as ReadonlySet<number> | undefined,
  shownTop: undefined as ConversationSummary | undefined,
  working: new Map<number, 'self' | 'subagents'>(),
  seen: {} as Record<string, number>,
  now: 1_000_000,
  switched: [] as number[],
  expanded: [] as number[],
  phase: undefined as { word: string; waiting: boolean } | undefined,
}))

type Point = { point?: string }
const { pass } = vi.hoisted(() => ({
  pass: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format')
  return {
    ...format,
    api: { action: async () => 1, compact: async () => {} },
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    ParkedRuns: { point: 'ultimate.parked' },
    Provided: ({ point, children }: { point?: Point; children: (value: unknown) => ReactNode }) => {
      if (point?.point === 'ultimate.parked') return children(state.park)
      if (point?.point === 'conversations.phase') return children(state.phase)
      return children(undefined)
    },
    useConversations: () => state.conversations,
    useDocOf: (_conversation: number, ref: { kind: string }) => state.docs[ref.kind],
    useNow: () => state.now,
    useUiState: () => [state.expanded, (next: number[]) => (state.expanded = next)],
    useUltimate: () => ({
      switchConversation: (id: number) => state.switched.push(id),
      showSurface: () => {},
    }),
  }
})
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@ultimate/ext/conversations/ui.tsx', async () => {
  const stateModule = await import('@ultimate/lib/message-state.ts')
  return {
    ConversationRowMenu: { point: 'conversations.row-menu' },
    RowMenuItems: () => null,
    RowMenuTop: () => null,
    AgentMark: ({ name, presence }: { name: string; presence: string }) =>
      h('span', {
        'data-agent-mark': name,
        'data-presence': presence,
        ...(presence === 'unseen' ? { 'aria-label': 'New answer' } : {}),
      }),
    ConversationPhase: { point: 'conversations.phase' },
    StateMark: () => null,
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
    conversationState: stateModule.conversationState,
    isSettledState: stateModule.isSettledState,
    settledState: stateModule.settledState,
    stateTone: stateModule.stateTone,
    stateWord: stateModule.stateWord,
    topOf: () => state.shownTop,
    UnderRow: ({ id }: { id: number }) => h('div', { 'data-under-row': id }),
    useAgentTitle: (name: string) => ({
      title: name.replace(/^./, (c) => c.toUpperCase()),
      brand: false,
    }),
    useLiveConversations: () => ({
      conversations: state.conversations,
      overview: state.overview,
      working: state.working,
    }),
    useOverview: () => state.overview,
    useShownId: () => state.shownTop?.id,
  }
})
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
    h('div', props, children),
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
  DropdownMenuContent: pass,
  DropdownMenuItem: ({ children }: { children?: ReactNode }) => h('button', null, children),
  DropdownMenuTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: pass,
  TooltipContent: pass,
  TooltipTrigger: pass,
}))

import { StandingAgents, standingAgents, useStandingListed } from '../../standing.tsx'

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'agent',
  title: `@agent${id}`,
  busy: false,
  ...extra,
})

beforeEach(() => {
  state.conversations = []
  state.overview = {}
  state.docs = { 'subagents.coordinator': { name: 'ultimate' }, 'ultimate.standing-agents': {} }
  state.park = undefined
  state.shownTop = undefined
  state.working = new Map()
  state.seen = {}
  state.now = 1_000_000
  state.switched = []
  state.expanded = []
  state.phase = undefined
})

it('lists only top-level standing agents in the standing index without the coordinator, in id order', () => {
  const rows = [
    conversation(20, { title: '@twenty' }),
    conversation(3, { title: '@three' }),
    conversation(4, { title: '@helper' }),
    conversation(5, { label: 'chat', title: 'Chat' }),
    conversation(6, { parentConversationId: 1, title: 'Child' }),
    conversation(7, { ownerTaskId: 2, title: 'Owned' }),
    conversation(1, { title: '@ultimate' }),
  ]
  expect(standingAgents(rows, undefined, 1).map((row) => row.id)).toEqual([3, 4, 20])
  expect(standingAgents(rows, { three: 3, twenty: 20 }, 1).map((row) => row.id)).toEqual([3, 20])
  expect(standingAgents(rows, { three: 3, twenty: 20 }, 20).map((row) => row.id)).toEqual([3])
})

it('claims its standing agents through conversations.listed', () => {
  state.conversations = [conversation(1), conversation(3), conversation(4, { label: 'chat' })]
  state.docs['ultimate.standing-agents'] = { ultimate: 1, three: 3 }
  function Probe() {
    return h('span', { 'data-listed': [...useStandingListed()].join(',') })
  }
  expect(renderToStaticMarkup(h(Probe))).toContain('data-listed="3"')
})

it('draws the agents group with the standing rows, names, states, ages, folds and under rows', () => {
  state.conversations = [
    conversation(1, { title: '@ultimate' }),
    conversation(3, {
      title: 'Custom title',
      inputAt: 500_000,
      answerAt: 900_000,
    }),
    conversation(4, { title: '', inputAt: 100 }),
  ]
  state.docs['subagents.coordinator'] = { name: 'ultimate' }
  state.docs['ultimate.standing-agents'] = { ultimate: 1, three: 3, helper: 4 }
  state.docs['board'] = { messages: [], next: 1 }
  state.working = new Map([[3, 'self']])
  state.shownTop = state.conversations[1]
  state.now = 1_000_000
  state.expanded = [3]
  const html = renderToStaticMarkup(h(StandingAgents))
  expect(html).toContain('aria-label="Agents"')
  expect(html).toContain('role="group"')
  expect(html).toContain('mb-[5px] flex flex-col gap-px border-b border-border/60 pb-1')
  expect(html).toContain('data-conversation="3"')
  expect(html).toContain('data-standing="three"')
  expect(html).toContain('data-standing="helper"')
  expect(html.indexOf('data-conversation="3"')).toBeLessThan(html.indexOf('data-conversation="4"'))
  expect(html).toContain('data-selected="true"')
  expect(html).toContain('>working<')
  expect(html).toContain('>1m<')
  expect(html).toContain('data-under-row="3"')
  expect(html).toContain('data-under-row="4"')
  expect(html).toContain('data-agent-mark="three"')
  expect(html).toContain('data-presence="working"')

  // Without a standing document every top-level agent shows; without agents the group is absent.
  state.docs['ultimate.standing-agents'] = undefined
  const unlisted = renderToStaticMarkup(h(StandingAgents))
  expect(unlisted).toContain('data-conversation="3"')
  expect(unlisted).toContain('data-standing="Custom title"')
  state.conversations = [conversation(1)]
  state.docs['ultimate.standing-agents'] = { ultimate: 1 }
  expect(renderToStaticMarkup(h(StandingAgents))).toBe('')
})

it('marks an off-show idle standing agent with an unseen answer while keeping the idle word', () => {
  state.conversations = [conversation(3, { title: '@three', inputAt: 500_000, answerAt: 900_000 })]
  state.docs['ultimate.standing-agents'] = { three: 3 }
  state.seen = { 3: 0 }
  const html = renderToStaticMarkup(h(StandingAgents))
  expect(html).toContain('data-presence="unseen"')
  expect(html).toContain('aria-label="New answer"')
  expect(html).toContain('>idle<')
})

it('falls back through the standing name sources and shows paused and waiting states', () => {
  state.conversations = [
    conversation(5, { title: 'No at sign', inputAt: 0 }),
    conversation(6, { title: '' }),
  ]
  state.docs['ultimate.standing-agents'] = { bot: 5, other: 6 }
  state.docs['subagents.coordinator'] = { name: 'ultimate' }
  state.docs['board'] = { messages: [], next: 1 }
  state.park = new Set([5])
  state.overview = { 6: { runState: 'error' } }
  const html = renderToStaticMarkup(h(StandingAgents))
  expect(html).toContain('data-standing="bot"')
  expect(html).toContain('data-standing="other"')
  expect(html).toContain('paused')
  expect(html).toContain('failed')
  expect(html).toContain('data-presence="idle"')
  expect(html).toContain('data-under-row="6"')

  // A name with no standing entry uses its title without the @, else the coordinator name.
  state.docs['ultimate.standing-agents'] = undefined
  state.park = undefined
  state.overview = {}
  state.conversations = [
    conversation(5, { title: '@from-title' }),
    conversation(6, { title: undefined }),
  ]
  state.docs['subagents.coordinator'] = { name: 'ultimate' }
  const fallback = renderToStaticMarkup(h(StandingAgents))
  expect(fallback).toContain('data-standing="from-title"')
  expect(fallback).toContain('data-standing="ultimate"')
})
