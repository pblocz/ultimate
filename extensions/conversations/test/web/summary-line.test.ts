/** The conversation summary line of `sidebar.main`: the summary and its pending and error states. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

const state = vi.hoisted(() => ({
  conversations: [] as ConversationSummary[],
  overview: {} as Record<string, Record<string, unknown>>,
  concluded: [] as number[],
  initial: undefined as unknown,
  shown: undefined as number | undefined,
  surface: 'agent',
}))

vi.mock('@/sdk', () => ({
  AllProvided: ({ children }: { children: (values: readonly unknown[]) => ReactNode }) =>
    children([]),
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  useConversations: () => state.conversations,
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'ultimate.conversation-overview' ? { conversations: state.overview } : undefined,
  useStore: (
    select: (value: { view?: { conversation: { id: number } }; requested?: number }) => unknown,
  ) =>
    select({
      view: state.shown === undefined ? undefined : { conversation: { id: state.shown } },
      requested: state.shown,
    }),
  useTasks: () => undefined,
  useUiState: (key: string, initial: unknown) => {
    if (key === 'ext.conversations.concluded') {
      state.initial = initial
      return [state.concluded, () => {}]
    }
    return [initial, () => {}]
  },
  useUltimate: () => ({ surface: state.surface }),
  useConversationSummary: () => undefined,
}))
vi.mock('@/sdk/client', () => ({ api: {}, store: { notify: () => {} } }))

import { ConversationSummaryLine } from '../../sidebar.tsx'

const conversation = (
  id: number,
  extra: Partial<ConversationSummary> = {},
): ConversationSummary => ({
  id,
  label: 'coordinator',
  title: `Conversation ${id}`,
  busy: false,
  ...extra,
})
const render = () => renderToStaticMarkup(h(ConversationSummaryLine))

beforeEach(() => {
  state.conversations = [conversation(5)]
  state.overview = { 5: { summary: 'The summary line' } }
  state.concluded = []
  state.shown = 5
  state.surface = 'agent'
})

it('shows the shown conversation’s summary and its pending and error status', () => {
  const html = render()
  expect(html).toContain('data-summary-conversation="5"')
  expect(html).toContain('The summary line')
  expect(html).toContain('aria-label="Conversation summary"')
  expect(html).toContain('mx-4 mt-[15px] border-t')
  expect(html).toContain('text-xs leading-relaxed')
  expect(state.initial).toEqual([])

  state.overview = {
    5: { summary: 'The summary line', summaryStatus: 'pending', assessmentStatus: 'done' },
  }
  const pendingSummary = render()
  expect(pendingSummary).toContain('Updating summary…')
  expect(pendingSummary).toContain('mt-1 text-[10.5px]')

  state.overview = {
    5: { summaryStatus: 'done', assessmentStatus: 'pending' },
  }
  expect(render()).toContain('Assessing reply…')

  state.overview = {
    5: { summary: 'The summary line', summaryStatus: 'done', assessmentStatus: 'error' },
  }
  const error = render()
  expect(error).toContain('Assessment unavailable · retries after next reply')

  state.overview = { 5: { summaryStatus: 'error' } }
  expect(render()).toContain('Summary unavailable · retries after next reply')

  // A settled summary shows no status line.
  state.overview = { 5: { summary: 'Done', summaryStatus: 'done', assessmentStatus: 'done' } }
  const settled = render()
  expect(settled).toContain('Done')
  expect(settled).not.toContain('role="status"')
  expect(settled).not.toContain('Updating summary')
  expect(settled).not.toContain('Assessing reply')
  expect(settled).not.toContain('unavailable')

  // A child shows its top-level parent's summary.
  state.conversations = [conversation(5), conversation(6, { parentConversationId: 5 })]
  state.overview = { 5: { summary: 'Parent summary' } }
  state.shown = 6
  expect(render()).toContain('data-summary-conversation="5"')
  expect(render()).toContain('Parent summary')

  // No summary and no pending or error status shows nothing.
  state.overview = { 5: { summary: '', summaryStatus: 'done', assessmentStatus: 'done' } }
  state.shown = 5
  expect(render()).toBe('')
})

it('shows nothing for a standing agent, a lander or a concluded conversation', () => {
  state.conversations = [conversation(5, { label: 'agent' })]
  expect(render()).toBe('')
  state.conversations = [conversation(5, { label: 'lander' })]
  expect(render()).toBe('')
  state.conversations = [conversation(5)]
  state.concluded = [5]
  expect(render()).toBe('')
  // Beside another surface no conversation is shown, so no summary shows.
  state.concluded = []
  state.surface = 'memory'
  expect(render()).toBe('')
})
