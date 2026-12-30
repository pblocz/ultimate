import type { ConversationId, TaskId, ToolExecutionApi } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { Answer, Question } from '@ultimate/ext/messages/api.ts'
import { answerOf } from '@ultimate/ext/messages/parked.ts'
import { messagePark, parkWith } from '../park.ts'
import type { ParkDeps } from '../park.ts'

const question: Question = { ref: '1', kind: 'text', text: 'Which?' }
const signalAnswer: Answer = {
  outcome: 'answered',
  text: 'signal text',
  answers: [{ ref: '1', question: 'Which?', status: 'answered', answer: 'signal text' }],
}
const file = { handle: 'f1', name: 'a.txt', size: 3, mimeType: 'text/plain' }

function api(overrides: Record<string, unknown> = {}): ToolExecutionApi {
  return {
    conversationId: 42 as ConversationId,
    callId: 'call-1',
    taskId: 11 as TaskId,
    checkpoint: undefined,
    now: () => 1_000,
    ...overrides,
  } as unknown as ToolExecutionApi
}

it('posts the card with its files, images, marker and ids, and parks with files', async () => {
  const posts: Parameters<ParkDeps['post']>[] = []
  const park = parkWith({
    post: async (...args) => {
      posts.push(args)
      return { id: 7, files: [file] }
    },
    recorded: async () => ({ outcome: undefined, text: undefined, questions: undefined }),
  })
  const outcome = await park(
    {
      tool: 'ask_user',
      scriptHint: 'Ask with wait: false.',
      text: 'Ask',
      questions: [question],
      files: ['/tmp/a.txt'],
      images: 'latest',
      timeout: 60,
    },
    api(),
    context,
  )
  expect(posts).toHaveLength(1)
  expect(posts[0][0]).toEqual({
    from: 42 as ConversationId,
    text: 'Ask',
    questions: [question],
    files: ['/tmp/a.txt'],
    images: 'latest',
    imagesFrom: 42 as ConversationId,
    parked: { task: 11 as TaskId, deadline: 61_000 },
  })
  expect(posts[0][1]).toEqual({ taskId: 11 as TaskId, callId: 'call-1' })
  expect(posts[0][2]).toBe(context)
  expect(outcome).toEqual({
    status: 'waiting',
    park: {
      kind: 'sleep',
      signals: [{ signal: 'messages.question-answered', key: '7' }],
      until: 61_000,
      checkpoint: { message: 7, deadline: 61_000, timeoutMs: 60_000, files: [file] },
    },
  })
})

it('carries files through the waiting, answered and timed-out resumes and prefers the board record', async () => {
  const base: ParkDeps = {
    post: async () => {
      throw new Error('no post on resume')
    },
    recorded: async () => ({
      outcome: 'dismissed',
      text: 'board note',
      questions: [question],
    }),
  }
  const checkpoint = { message: 7, deadline: 2_000, timeoutMs: 60_000, files: [file] }
  const waiting = await parkWith(base)(
    { tool: 'ask_user', scriptHint: 'Ask with wait: false.', text: 'Ask', questions: [question] },
    api({ checkpoint, readSignal: async () => undefined }),
    context,
  )
  expect(waiting).toEqual({
    status: 'waiting',
    park: {
      kind: 'sleep',
      signals: [{ signal: 'messages.question-answered', key: '7' }],
      until: 2_000,
      checkpoint,
    },
  })
  const expired = await parkWith(base)(
    { tool: 'ask_user', scriptHint: 'Ask with wait: false.', text: 'Ask', questions: [question] },
    api({ checkpoint, readSignal: async () => ({ kind: 'expired' }) }),
    context,
  )
  expect(expired).toEqual({
    status: 'timedOut',
    message: 7,
    timeoutMs: 60_000,
    files: [file],
  })
  const answered = await parkWith(base)(
    { tool: 'ask_user', scriptHint: 'Ask with wait: false.', text: 'Ask', questions: [question] },
    api({
      checkpoint,
      readSignal: async () => ({ kind: 'value', value: signalAnswer }),
    }),
    context,
  )
  expect(answered).toEqual({
    status: 'answered',
    message: 7,
    answer: answerOf([question], 'board note', 'dismissed'),
    files: [file],
  })
})

it('refuses a wait from a Codemode script before any card goes out', async () => {
  const posts: Parameters<ParkDeps['post']>[] = []
  const park = parkWith({
    post: async (...args) => {
      posts.push(args)
      return { id: 7 }
    },
    recorded: async () => ({ outcome: undefined, text: undefined, questions: undefined }),
  })
  await expect(
    park(
      { tool: 'ask_user', scriptHint: 'Ask with wait: false.', text: 'Ask', questions: [question] },
      api({ callId: 'outer/1' }),
      context,
    ),
  ).rejects.toThrow(
    'ask_user with a wait is not available here: a Codemode script cannot wait for the answer, so the card would have no call to resume. Ask with wait: false.',
  )
  expect(posts).toEqual([])
})

it('recomputes the answer when the board record differs from the signal', async () => {
  const park = parkWith({
    post: async () => {
      throw new Error('no post on resume')
    },
    recorded: async () => ({
      outcome: 'dismissed',
      text: 'same text',
      questions: [question],
    }),
  })
  const given = { ...signalAnswer, text: 'same text' }
  const outcome = await park(
    { tool: 'ask_user', scriptHint: 'Ask with wait: false.', text: 'Ask', questions: [question] },
    api({
      checkpoint: { message: 7, deadline: 2_000, timeoutMs: 60_000 },
      readSignal: async () => ({ kind: 'value', value: given }),
    }),
    context,
  )
  expect(outcome).toEqual({
    status: 'answered',
    message: 7,
    answer: answerOf([question], 'same text', 'dismissed'),
  })
})

it('reads the board record by message id, user sender and reply target, and tolerates a missing log', async () => {
  const messages = [
    { id: 6, from: 1, to: 'user', text: 'other question', at: 1, reply: true, state: 'answered' },
    {
      id: 7,
      from: 1,
      to: 'user',
      text: 'Which?',
      at: 1,
      reply: true,
      state: 'dismissed',
      questions: [question],
    },
    { id: 8, from: 1, to: 1, text: 'agent note', at: 2, reply: false, re: 7, state: 'delivered' },
    {
      id: 9,
      from: 'user',
      to: 1,
      text: 'wrong reply',
      at: 3,
      reply: false,
      re: 6,
      state: 'delivered',
    },
    {
      id: 10,
      from: 'user',
      to: 1,
      text: 'board note',
      at: 4,
      reply: false,
      re: 7,
      state: 'delivered',
    },
  ]
  const host = (log: object[] | undefined) =>
    ({
      harness: () => ({
        snapshot: async () =>
          log === undefined ? undefined : { messages: log, next: log.length + 1 },
      }),
    }) as unknown as ExtensionHost
  const checkpoint = { message: 7, deadline: 2_000, timeoutMs: 60_000 }
  const resume = async (log: object[] | undefined) =>
    messagePark(host(log))(
      { tool: 'request_permission', scriptHint: 'Outside.', text: 'Ask', questions: [question] },
      api({
        checkpoint,
        readSignal: async () => ({ kind: 'value', value: signalAnswer }),
      }),
      context,
    )

  expect(await resume(undefined)).toEqual({
    status: 'answered',
    message: 7,
    answer: signalAnswer,
  })
  expect(await resume(messages)).toEqual({
    status: 'answered',
    message: 7,
    answer: answerOf([question], 'board note', 'dismissed'),
  })
})
