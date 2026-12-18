import { expect, it } from 'vitest'
import type { EntryRecord } from '@earendil-works/pi-durable'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import {
  isCompleteMessage,
  isMessageEntry,
  isThread,
  lineText,
  messageCalls,
  resultCalls,
  rowWindow,
  showsEnd,
  threadsByMessage,
  threadsBySource,
  unlistedIds,
} from '../logic.ts'
import type { Thread } from '../logic.ts'

const chat = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  busy: false,
  ...extra,
})
const fork = (id: number, source: number, at: number, extra: Partial<ConversationSummary> = {}) =>
  chat(id, {
    label: 'thread',
    title: `Thread ${id}`,
    branchOf: { conversationId: source, at },
    ...extra,
  })
const entry = (id: number, kind: string, content: unknown = []): EntryRecord =>
  ({
    id,
    conversationId: 1,
    kind,
    model: [{ role: 'assistant', content }],
  }) as unknown as EntryRecord
/** An assistant message that calls tools, and a result entry that closes one. */
const call = (id: number, ...calls: string[]): EntryRecord =>
  entry(
    id,
    'pi.assistant',
    calls.map((toolCallId) => ({ type: 'toolCall', id: toolCallId, arguments: {} })),
  )
const result = (id: number, toolCallId: string): EntryRecord =>
  ({
    id,
    conversationId: 1,
    kind: 'pi.tool-result',
    model: [{ role: 'toolResult', toolCallId, toolName: 'note', content: [] }],
  }) as unknown as EntryRecord
const thread = (id: number, at: number, extra: Partial<Thread> = {}): Thread => ({
  id,
  source: 3,
  at,
  title: `Thread ${id}`,
  working: false,
  closed: false,
  ...extra,
})
const userEntry = (kind = 'pi.user', content = 'hi'): EntryRecord =>
  ({ id: 1, conversationId: 1, kind, model: [{ role: 'user', content }] }) as unknown as EntryRecord
const bare = (kind: string): EntryRecord =>
  ({ id: 1, conversationId: 1, kind }) as unknown as EntryRecord

it('recognises a thread as a labelled fork, not as a label alone', () => {
  expect(isThread(fork(82, 3, 40))).toBe(true)
  expect(isThread(chat(3))).toBe(false)
  // A thread is a fork at an entry: the label without a fork origin is no thread.
  expect(isThread(chat(90, { label: 'thread' }))).toBe(false)
  // Another label with a fork origin, a branch, is no thread either.
  expect(isThread(chat(60, { label: 'coordinator', branchOf: { conversationId: 3, at: 9 } }))).toBe(
    false,
  )
})

it('names the threads and the stored side chats, and nothing else', () => {
  const ids = unlistedIds([
    chat(3),
    chat(60, { label: 'coordinator', branchOf: { conversationId: 3, at: 9 } }),
    fork(82, 3, 9),
    chat(90, { label: 'side-chat', branchOf: { conversationId: 3, at: 9 } }),
    // A stored side chat is a fork too: a bare label is not one.
    chat(91, { label: 'side-chat' }),
  ])
  expect([...ids].toSorted((a, b) => a - b)).toEqual([82, 90])
  expect(unlistedIds([]).size).toBe(0)
})

it('groups the threads under their source, the newest first, and says which are closed', () => {
  const bySource = threadsBySource(
    [
      chat(3),
      fork(82, 3, 40, { inputAt: 1_000 }),
      fork(83, 3, 41, { inputAt: 3_000 }),
      fork(84, 3, 42, { answerAt: 2_000 }),
      fork(85, 7, 1),
    ],
    [83],
  )
  expect([...bySource.keys()].toSorted((a, b) => a - b)).toEqual([3, 7])
  expect(bySource.get(3)!.map((item) => item.id)).toEqual([83, 84, 82])
  expect(bySource.get(3)![0]).toMatchObject({
    at: 41,
    closed: true,
    latest: 3_000,
    source: 3,
    title: 'Thread 83',
    working: false,
  })
  expect(bySource.get(3)![2]).toMatchObject({ closed: false, latest: 1_000 })
  // Two threads with the same age come newest id first.
  expect(
    threadsBySource([fork(86, 3, 43, { inputAt: 5 }), fork(87, 3, 44, { inputAt: 5 })], [])
      .get(3)!
      .map((item) => item.id),
  ).toEqual([87, 86])
  // A thread with no input or answer has no age, and one without a title names itself.
  expect(bySource.get(7)![0].latest).toBeUndefined()
  expect(bySource.get(7)![0].title).toBe('Thread 85')
  expect(
    threadsBySource([chat(3), fork(86, 3, 43, { busy: true, title: undefined })], []).get(3)![0],
  ).toMatchObject({ title: 'Thread #86', working: true })
})

it('matches a thread to the message that its fork origin closes, and to nothing else', () => {
  const entries = [
    entry(1, 'pi.user'),
    call(2, 't1'),
    result(3, 't1'),
    entry(4, 'pi.user'),
    entry(5, 'pi.assistant'),
  ]
  const threads = [thread(82, 3), thread(83, 5)]
  const byMessage = threadsByMessage(entries, threads)
  expect([...byMessage.keys()].toSorted((a, b) => a - b)).toEqual([2, 5])
  expect(byMessage.get(2)!.map((item) => item.id)).toEqual([82])
  expect(byMessage.get(5)!.map((item) => item.id)).toEqual([83])

  // A passive message written between a call and its result moves neither: the result belongs to the call.
  const interleaved = [
    entry(1, 'pi.user'),
    call(2, 't1'),
    entry(3, 'board.message'),
    result(4, 't1'),
  ]
  expect(
    threadsByMessage(interleaved, [thread(84, 4)])
      .get(2)!
      .map((item) => item.id),
  ).toEqual([84])

  // Two threads at one origin share the message, in the order of the list.
  const twice = threadsByMessage(entries, [thread(85, 3), thread(86, 3)])
  expect(twice.get(2)!.map((item) => item.id)).toEqual([85, 86])
  // An origin that is no entry of the transcript, and a result whose call is not there, draw nothing.
  expect(threadsByMessage(entries, [thread(87, 99)]).size).toBe(0)
  expect(threadsByMessage([result(3, 'gone')], [thread(88, 3)]).size).toBe(0)
  // The same transcript and list are walked once: every message row asks while it renders.
  const first = threadsByMessage(entries, threads)
  expect(threadsByMessage(entries, threads)).toBe(first)
  // Another list of the same transcript is read again.
  expect(threadsByMessage(entries, [thread(89, 5)])).not.toBe(first)
})

it('reads only the three message kinds as a message', () => {
  for (const kind of ['pi.user', 'pi.assistant', 'board.message'])
    expect(isMessageEntry({ kind })).toBe(true)
  for (const kind of ['pi.tool-result', 'pi.system', 'lineage.branched'])
    expect(isMessageEntry({ kind })).toBe(false)
})

it('reads the tool calls a message makes and the tool results an entry closes', () => {
  const assistant = entry(1, 'pi.assistant', [
    { type: 'toolCall', id: 'call-1', arguments: {} },
    { type: 'text', text: 'now' },
  ])
  expect(messageCalls(assistant)).toEqual(['call-1'])
  expect(messageCalls(entry(2, 'pi.assistant', [{ type: 'text', text: 'hi' }]))).toEqual([])
  expect(messageCalls(userEntry())).toEqual([])
  expect(messageCalls(bare('pi.assistant'))).toEqual([])

  expect(resultCalls(result(3, 'call-1'))).toEqual(['call-1'])
  expect(resultCalls(assistant)).toEqual([])
  expect(resultCalls(userEntry())).toEqual([])
  expect(resultCalls(bare('pi.tool-result'))).toEqual([])
})

it('keeps a message incomplete until every tool call it makes has a result after it', () => {
  const twoCalls = entry(4, 'pi.assistant', [
    { type: 'toolCall', id: 'a', arguments: {} },
    { type: 'toolCall', id: 'b', arguments: {} },
  ])
  expect(isCompleteMessage(twoCalls, new Set(['a']))).toBe(false)
  expect(isCompleteMessage(twoCalls, new Set(['a', 'b']))).toBe(true)
  // A message with no calls is complete at once, and an entry that is not a message is never complete.
  expect(isCompleteMessage(userEntry(), new Set())).toBe(true)
  expect(isCompleteMessage(bare('board.message'), new Set())).toBe(true)
  expect(isCompleteMessage(result(5, 'a'), new Set(['a']))).toBe(false)
})

it('keeps the line under a message to its last row in a compact transcript', () => {
  const three = entry(2, 'pi.assistant', [{}, {}, {}])
  expect(showsEnd(undefined, three)).toBe(true)
  expect(showsEnd([0, 2], three)).toBe(true)
  expect(showsEnd([0, 1], three)).toBe(false)
  // Content that is not a list of blocks is one row, and an entry without a message too.
  expect(showsEnd([0], entry(1, 'pi.user', 'hi'))).toBe(true)
  expect(showsEnd([0], {})).toBe(true)
  expect(showsEnd([0], { model: [] })).toBe(true)
})

it('says the thread, its title, and how it stands', () => {
  expect(lineText(thread(82, 3, { title: 'Where is the parser?' }))).toBe(
    'Thread · Where is the parser?',
  )
  expect(lineText(thread(82, 3, { title: 'A', working: true }))).toBe('Thread · A · replying…')
  expect(lineText(thread(82, 3, { title: 'A', closed: true }))).toBe('Thread · A · closed')
  // A closed thread that still runs its last turn reads closed.
  expect(lineText(thread(82, 3, { title: 'A', closed: true, working: true }))).toBe(
    'Thread · A · closed',
  )
})

it('shows at most three rows and counts the rest', () => {
  expect(rowWindow([1, 2, 3, 4, 5])).toEqual({ shown: [1, 2, 3], more: 2 })
  expect(rowWindow([1, 2])).toEqual({ shown: [1, 2], more: 0 })
  expect(rowWindow([1, 2, 3, 4], 2)).toEqual({ shown: [1, 2], more: 2 })
  expect(rowWindow([])).toEqual({ shown: [], more: 0 })
})
