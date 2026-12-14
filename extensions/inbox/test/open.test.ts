/** The rules that keep the Inbox's server items short and small enough to copy to every page. */
import { expect, it } from 'vitest'
import { addItem, failureItem, KEEP, LIMIT, noticeItem } from '../open.ts'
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

it('keeps the first 300 characters of a long notice and a long error', () => {
  expect(noticeItem(noticeEvent(1, 'n'.repeat(500)))).toMatchObject({ text: 'n'.repeat(KEEP) })
  expect(failureItem({ ...failedEvent(2, 2_000), data: { ...failedEvent(2, 2_000).data, error: 'e'.repeat(500) } })).toMatchObject({
    error: 'e'.repeat(KEEP),
  })
})

it('keeps at most 200 items and drops the oldest notice first', () => {
  const items: InboxItem[] = [
    { key: 'notice:1', kind: 'notice', at: 1, extension: 'core', text: 'First' },
    ...Array.from({ length: LIMIT - 1 }, (_, index) => failure(10 + index)),
  ]
  expect(items).toHaveLength(LIMIT)
  addItem(items, failure(1_000))
  expect(items).toHaveLength(LIMIT)
  expect(items.some((item) => item.kind === 'notice')).toBe(false)
  expect(items.some((item) => item.key === 'failure:10')).toBe(true)
})
