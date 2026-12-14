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
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({ stateTone: { waits: 'text-waits' } }))
vi.mock('@ultimate/ext/questions/card.tsx', () => ({
  MessageAnswered: () => null,
  MessageQuestions: () => null,
}))
import { oldestWait, questionsOnly, rows, tagOf, titleOf } from '../../items.tsx'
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

it('shows only the question rows on the questions view', () => {
  expect(questionsOnly(listed()).map((row) => row.key)).toEqual(['question:1'])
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
      gist: row.kind === 'provided' ? row.item.gist : undefined,
      now: row.at + 12 * 60_000,
      onSelect: () => {},
      origin: createElement('span', null, origin),
      rowKey: row.key,
      selected: false,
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
  // A notice has no message, so the `?inbox=` selector and its link stay question-only.
  expect(shown).not.toContain('data-inbox-row')
  const failedRun = render(all[2], 'refine-task #43')
  expect(failedRun).toContain('refine-task #43')
  expect(failedRun).toContain('failure')
  expect(failedRun).toContain('Refine ULT-108 failed')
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
