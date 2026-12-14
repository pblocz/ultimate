/** The rules that keep the Inbox's server items short and small enough to copy to every page. */
import { expect, it } from 'vitest'
import { addItem, failureItem, LIMIT, noticeItem } from '../open.ts'
import type { InboxItem } from '../refs.ts'

const noticeEvent = (id: number, message: string) => ({
  id,
  name: 'ultimate.notice',
  kind: 'event.ultimate.notice',
  v: 1,
  at: new Date(1_000).toISOString(),
  data: { extension: 'core', message, level: 'warning' },
})
const failedEvent = (id: number, at: number) => ({
  id,
  name: 'watchdog.run-failed',
  kind: 'event.watchdog.run-failed',
  v: 1,
  at: new Date(at).toISOString(),
  data: {
    conversation: 3,
    title: 'Long task',
    error: 'invalid model configuration',
    step: 'model request',
    retried: false,
    at,
  },
})
const failure = (at: number): InboxItem => ({
  key: `failure:${at}`,
  kind: 'failure',
  at,
  conversation: 3,
  text: 'Long task failed',
  error: 'invalid model configuration',
})

it('names an item by its event, with when it was reported or failed', () => {
  const item = noticeItem(noticeEvent(7, 'Disk full'))
  expect(item).toMatchObject({
    key: 'notice:7',
    kind: 'notice',
    at: 1_000,
    extension: 'core',
    text: 'Disk full',
  })
  // The digest is the whole text, the item keeps 300 characters of it.
  expect(item.kind === 'notice' && item.digest).toHaveLength(16)
  expect(failureItem(failedEvent(8, 5_000))).toEqual({
    key: 'failure:8',
    kind: 'failure',
    at: 5_000,
    conversation: 3,
    text: 'Long task failed',
    error: 'invalid model configuration',
  })
})

it('keeps the first 300 characters of a long notice and a long error', () => {
  expect(noticeItem(noticeEvent(1, 'n'.repeat(500)))).toMatchObject({ text: 'n'.repeat(300) })
  expect(
    failureItem({
      ...failedEvent(2, 2_000),
      data: { ...failedEvent(2, 2_000).data, error: 'e'.repeat(500) },
    }),
  ).toMatchObject({ error: 'e'.repeat(300) })
})

it('adds nothing when the text of a notice is already open, and keeps the list oldest first', () => {
  const items: InboxItem[] = [
    {
      key: 'failure:2',
      kind: 'failure',
      at: 200,
      conversation: 3,
      text: 'Long task failed',
      error: 'x',
    },
  ]
  const notice = (key: string, at: number, text: string, digest: string): InboxItem => ({
    key,
    kind: 'notice',
    at,
    extension: 'core',
    text,
    digest,
  })
  addItem(items, notice('notice:3', 300, 'Disk full', 'a'))
  expect(items.map((item) => item.key)).toEqual(['failure:2', 'notice:3'])
  // One whole text reported twice is one item, though the copy comes later and from another extension.
  addItem(items, notice('notice:4', 400, 'Disk full', 'a'))
  // Two texts that share their first 300 characters are two items.
  addItem(items, notice('notice:6', 500, 'Disk full', 'b'))
  // An earlier report takes its place in order.
  addItem(items, notice('notice:5', 100, 'First thing', 'c'))
  expect(items.map((item) => item.key)).toEqual(['notice:5', 'failure:2', 'notice:3', 'notice:6'])
})

it('drops the oldest item when no notice is left to drop', () => {
  const items: InboxItem[] = Array.from({ length: LIMIT }, (_, index) => failure(10 + index))
  addItem(items, failure(1_000))
  expect(items).toHaveLength(LIMIT)
  expect(items.some((item) => item.key === 'failure:10')).toBe(false)
  expect(items.some((item) => item.key === 'failure:1000')).toBe(true)
})

it('keeps at most 200 items and drops the oldest notice first', () => {
  const items: InboxItem[] = [
    { key: 'notice:1', kind: 'notice', at: 1, extension: 'core', text: 'First', digest: 'a' },
    { key: 'notice:2', kind: 'notice', at: 2, extension: 'core', text: 'Second', digest: 'b' },
    ...Array.from({ length: LIMIT - 2 }, (_, index) => failure(10 + index)),
  ]
  expect(items).toHaveLength(200)
  addItem(items, failure(1_000))
  expect(items).toHaveLength(200)
  expect(items.filter((item) => item.kind === 'notice').map((item) => item.key)).toEqual([
    'notice:2',
  ])
  expect(items.some((item) => item.key === 'failure:10')).toBe(true)
})
