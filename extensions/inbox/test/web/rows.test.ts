/**
 * The Inbox list: the open questions, the server's notices and failed runs and the rows other extensions provide, in one
 * list oldest first, each with its own tag and title, and the sidebar row that counts them.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { Message } from '@ultimate/ext/messages/refs.ts'

// The row's own imports, without the app shell behind the SDK or the message cards.
vi.mock('@/sdk', () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  formatAgo: (at: number, now: number) => {
    const minutes = Math.round((now - at) / 60_000)
    return minutes < 60 ? `${minutes}m` : `${Math.round(minutes / 60)}h`
  },
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({ stateTone: { waits: 'text-waits' } }))
vi.mock('@ultimate/ext/questions/card.tsx', () => ({
  MessageAnswered: () => null,
  MessageQuestions: () => null,
}))
import {
  alertsOnly,
  answeredToday,
  oldestWait,
  questionsOnly,
  rows,
  rowSelection,
  selection,
  tagOf,
  titleOf,
  viewRows,
} from '../../items.tsx'
import type { Row } from '../../items.tsx'
import type { ProvidedItem } from '../../ui.tsx'
import { ItemRow, InboxSidebarLabel } from '../../row.tsx'

const ask = (id: number, at: number): Message => ({
  id,
  from: 40 + id,
  to: 'user',
  text: `**Question ${id}** and more`,
  at,
  reply: true,
  state: 'delivered',
})

const notice = {
  key: 'notice:9',
  kind: 'notice' as const,
  at: 200,
  extension: 'web',
  text: 'Facet web.tsx did not build\nThe rest of the app kept running.',
  digest: 'facet-web',
}
const failure = {
  key: 'failure:10',
  kind: 'failure' as const,
  at: 300,
  conversation: 43,
  text: 'Refine ULT-108 failed',
  error: '429 rate limit reached for model claude-opus-5-5',
}
const provided: ProvidedItem = {
  key: 'ult-95',
  at: 400,
  conversation: 12,
  tag: 'review',
  title: 'Review the landing',
  gist: 'Two findings wait',
  pane: 'the provider pane',
}

const listed = () => rows([ask(1, 100)], [failure, notice], [provided])

it('lists nothing while no part of the Inbox has anything', () => {
  expect(rows([])).toEqual([])
  expect(oldestWait(rows([]))).toBeUndefined()
})

it('lists questions, notices, failures and provided rows in one list, oldest first', () => {
  expect(listed().map((row) => [row.kind, row.key])).toEqual([
    ['question', 'question:1'],
    ['notice', 'notice:9'],
    ['failure', 'failure:10'],
    ['provided', 'provided:ult-95'],
  ])
})

it('tags and titles each row by its kind', () => {
  expect(listed().map(tagOf)).toEqual(['question', 'notice', 'failure', 'review'])
  expect(listed().map(titleOf)).toEqual([
    'Question 1',
    'Facet web.tsx did not build',
    'Refine ULT-108 failed',
    'Review the landing',
  ])
})

it('moves the selection on by key when the shown row leaves', () => {
  const all = listed()
  expect(all.map((row) => row.key)).toEqual([
    'question:1',
    'notice:9',
    'failure:10',
    'provided:ult-95',
  ])
  // The shown row still waits: it stays. Answered or dismissed, the row at its place shows, else the newest.
  expect(rowSelection(all, 'notice:9', 0)).toBe('notice:9')
  const without = all.filter((row) => row.key !== 'notice:9')
  expect(rowSelection(without, 'notice:9', 1)).toBe('failure:10')
  expect(rowSelection(without, 'notice:9', 3)).toBe('provided:ult-95')
  expect(rowSelection([], 'notice:9', 0)).toBeUndefined()
  expect(selection([{ id: 4 }], null, 0)).toBe(4)
})

it('marks a question that links a local preview', () => {
  const preview = rows([{ ...ask(2, 200), text: 'Look at http://127.0.0.1:5173/ now' }])
  expect(tagOf(preview[0])).toBe('preview')
  expect(titleOf(preview[0])).toBe('Look at http://127.0.0.1:5173/ now')
})

it('shows only the question rows on the questions tab, and only the server rows on the alerts tab', () => {
  expect(questionsOnly(listed()).map((row) => row.key)).toEqual(['question:1'])
  expect(alertsOnly(listed()).map((row) => row.key)).toEqual(['notice:9', 'failure:10'])
  expect(viewRows(listed(), 'all')).toHaveLength(4)
  expect(viewRows(listed(), 'questions').map((row) => row.kind)).toEqual(['question'])
  expect(viewRows(listed(), 'alerts').map((row) => row.kind)).toEqual(['notice', 'failure'])
})

it('counts the questions settled today for the zero state', () => {
  const midnight = new Date(5_000).setHours(0, 0, 0, 0)
  const settled = [
    { ...ask(9, midnight + 1_000), state: 'answered' as const },
    { ...ask(10, midnight + 2_000), state: 'dismissed' as const },
    { ...ask(11, midnight + 3_000), state: 'answered' as const },
    { ...ask(12, midnight + 4_000) },
  ]
  const replies = [
    { ...ask(20, midnight + 5_000), from: 'user' as const, to: 49, re: 9 },
    { ...ask(21, midnight + 6_000), from: 'user' as const, to: 50, re: 10 },
  ]
  expect(answeredToday([...settled, ...replies], 5_000).map(({ message }) => message.id)).toEqual([
    10, 9,
  ])
})

it('counts every row and takes the oldest wait for the sidebar', () => {
  const all = listed()
  expect(all).toHaveLength(4)
  expect(oldestWait(all)).toBe(100)
  expect(oldestWait([])).toBeUndefined()
})

const render = (row: Row, origin: string) =>
  renderToStaticMarkup(
    createElement(ItemRow, {
      at: row.at,
      gist:
        row.kind === 'provided'
          ? row.item.gist
          : row.kind === 'question'
            ? 'Which name should the Inbox row use?'
            : undefined,
      now: row.at + 12 * 60_000,
      messageId: row.kind === 'question' ? row.message.id : undefined,
      more: row.kind === 'question' ? ' +1' : undefined,
      onSelect: () => {},
      origin: createElement('span', null, origin),
      rowKey: row.key,
      selected: row.key === 'notice:9',
      tag: tagOf(row),
      title: titleOf(row),
    }),
  )

it('draws a notice row and a failed run row with their tag, origin and wait', () => {
  const all = listed()
  const shown = render(all[1], 'web')
  expect(shown).toContain('web')
  expect(shown).toContain('notice')
  expect(shown).toContain('Facet web.tsx did not build')
  expect(shown).toContain('12m')
  expect(shown).toContain('data-inbox-key="notice:9"')
  expect(shown).toContain('aria-current="true"')
  // A notice has no message, so the `?inbox=` selector and its link stay question-only.
  expect(shown).not.toContain('data-inbox-row')
  const failedRun = render(all[2], 'refine-task #43')
  expect(failedRun).toContain('refine-task #43')
  expect(failedRun).toContain('failure')
  expect(failedRun).toContain('Refine ULT-108 failed')

  const question = render(all[0], 'Inbox #37')
  expect(question).toContain('data-inbox-row="1"')
  expect(question).toContain('Question 1')
  expect(question).toContain('Which name should the Inbox row use?')
  expect(question).toContain('+1')

  const providedRow = render(all[3], '47')
  expect(providedRow).toContain('review')
  expect(providedRow).toContain('Review the landing')
  expect(providedRow).toContain('Two findings wait')
})

it('draws the sidebar row with the count of every row and the oldest wait', () => {
  const shown = renderToStaticMarkup(
    createElement(InboxSidebarLabel, {
      active: false,
      count: 4,
      now: 7_300_000,
      oldest: 100,
      onClick: () => {},
    }),
  )
  expect(shown).toContain('Inbox · 4')
  expect(shown).toContain('oldest 2h')
  // Over an hour the count and the wait take the amber tone; under it they stay muted.
  expect(shown).toContain('text-waits')
  const quiet = renderToStaticMarkup(
    createElement(InboxSidebarLabel, {
      active: false,
      count: 0,
      now: 7_300_000,
      oldest: undefined,
      onClick: () => {},
    }),
  )
  expect(quiet).toContain('>Inbox<')
  expect(quiet).not.toContain('oldest')
})
