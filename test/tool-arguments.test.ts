import { createAssistantMessageEventStream } from '@earendil-works/pi-ai'
import type {
  AssistantMessage,
  AssistantMessageEvent,
  ProviderResponse,
} from '@earendil-works/pi-ai'
import { createModels } from '@earendil-works/pi-ai/models'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import { isRetryableAssistantError } from '@earendil-works/pi-ai/utils/retry'
import { createRegistry, Harness, MemoryStorage } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import { context } from '../server/harness.ts'
import { guardStream, guardToolArguments, MAX_WHITESPACE_RUN } from '../server/tool-arguments.ts'

const cleanups: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanups.splice(0)) await close()
})

/** A provider stream of one tool call whose arguments arrive as `deltas`, and the signal it was opened with. */
function source(deltas: string[]) {
  const opened: { signal?: AbortSignal } = {}
  const pushed: AssistantMessageEvent[] = []
  const call = fauxToolCall('write', {}, { id: 'call' })
  const message = fauxAssistantMessage([call], { stopReason: 'toolUse' })
  const open = (signal: AbortSignal) => {
    opened.signal = signal
    const stream = createAssistantMessageEventStream()
    const partial: AssistantMessage = { ...message, content: [{ ...call, arguments: {} }] }
    const events: AssistantMessageEvent[] = [
      { type: 'start', partial },
      { type: 'toolcall_start', contentIndex: 0, partial },
      ...deltas.map((delta) => ({
        type: 'toolcall_delta' as const,
        contentIndex: 0,
        delta,
        partial,
      })),
      { type: 'toolcall_end', contentIndex: 0, toolCall: call, partial },
      { type: 'done', reason: 'toolUse', message },
    ]
    for (const event of events) {
      pushed.push(event)
      stream.push(event)
    }
    return stream
  }
  return { open, opened, pushed, message }
}

const model = { api: 'faux', provider: 'faux', id: 'faux-1' }

async function drain(stream: ReturnType<typeof guardStream>) {
  const events: AssistantMessageEvent[] = []
  for await (const event of stream) events.push(event)
  return { events, result: await stream.result() }
}

it('ends a tool call whose arguments gain a long whitespace run with a retryable error', async () => {
  const spaces = ' '.repeat(MAX_WHITESPACE_RUN / 2)
  const fake = source(['{"schedule":"in 30m","} 、】【 retry.', spaces, spaces, spaces, '"}'])
  const { events, result } = await drain(guardStream(fake.open, model))
  expect(events.map((event) => event.type)).toEqual([
    'start',
    'toolcall_start',
    'toolcall_delta',
    'toolcall_delta',
    'toolcall_delta',
    'error',
  ])
  expect(fake.opened.signal?.aborted).toBe(true)
  expect(result.stopReason).toBe('error')
  expect(result.errorMessage).toBe(
    `Aborted degenerate tool-call arguments: write arguments contain more than ${MAX_WHITESPACE_RUN} whitespace characters in a row; you can retry your request`,
  )
  expect(isRetryableAssistantError(result)).toBe(true)
})

it('passes a normal tool call and a large legitimate write through untouched', async () => {
  const file = `export function line() {\n${'  return 1\n'.repeat(20000)}}\n`
  const indented = `${' '.repeat(MAX_WHITESPACE_RUN)}x`
  for (const args of [{ command: 'pnpm test' }, { path: 'big.ts', content: file + indented }]) {
    const json = JSON.stringify(args)
    const deltas = json.match(/[\s\S]{1,7}/g) ?? []
    const fake = source(deltas)
    const { events, result } = await drain(guardStream(fake.open, model))
    expect(events).toEqual(fake.pushed)
    expect(result).toBe(fake.message)
    expect(fake.opened.signal?.aborted).toBe(false)
  }
})

it('settles when the source ends by its result alone', async () => {
  const { message } = source([])
  const stream = guardStream(() => {
    const silent = createAssistantMessageEventStream()
    silent.end(message)
    return silent
  }, model)
  expect(await drain(stream)).toEqual({ events: [], result: message })
})

it('ends with an error when the source fails', async () => {
  const failing = createAssistantMessageEventStream()
  failing[Symbol.asyncIterator] = async function* () {
    yield* []
    throw new Error('socket closed')
  }
  const { events, result } = await drain(guardStream(() => failing, model))
  expect(events.map((event) => event.type)).toEqual(['error'])
  expect(result).toMatchObject({
    stopReason: 'error',
    errorMessage: 'Model stream failed: Error: socket closed',
    provider: 'faux',
    model: 'faux-1',
  })
})

it('ends a stream that goes silent with an error Pi does not retry by itself', async () => {
  // A provider kept connections open without sending anything: calls hung 13 to 65 minutes, then Pi retried them.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  cleanups.push(async () => void vi.useRealTimers())
  const { message } = source([])
  let opened: AbortSignal | undefined
  const stream = guardStream(
    (signal) => {
      opened = signal
      const silent = createAssistantMessageEventStream()
      const partial = { ...message, content: [] }
      silent.push({ type: 'start', partial })
      return silent
    },
    model,
    undefined,
    300_000,
  )
  const drained = drain(stream)
  await vi.advanceTimersByTimeAsync(299_000)
  expect(opened?.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(2_000)
  const { events, result } = await drained
  expect(events.map((event) => event.type)).toEqual(['start', 'error'])
  expect(opened?.aborted).toBe(true)
  expect(result.errorMessage).toBe('Model stream stalled: faux/faux-1 sent nothing for 300 s')
  expect(isRetryableAssistantError(result)).toBe(false)
})

it('lets the generation retry a degenerate response and answer', async () => {
  const faux = fauxProvider()
  const collection = createModels()
  collection.setProvider(faux.provider)
  const models = guardToolArguments(collection)
  faux.setResponses([
    fauxAssistantMessage([fauxToolCall('automation', { schedule: `in 30m${' '.repeat(8000)}` })], {
      stopReason: 'toolUse',
    }),
    fauxAssistantMessage('Scheduled.'),
  ])
  const storage = new MemoryStorage()
  storage.close = async () => {}
  const settings = { retry: { baseDelayMs: 0 } }
  const harness = await Harness.open(
    storage,
    { models, registry: createRegistry(), settings },
    context,
  )
  cleanups.push(() => harness.close(context))
  const root = await harness.root(context, {
    agent: { model: { provider: 'faux', modelId: 'faux-1' } },
  })
  const submitted = await root.submit({ type: 'input', content: 'Schedule it.' }, context)
  expect((await submitted.wait(context)).status).toBe('done')
  const answers = (await root.context(context)).entries.flatMap((entry) =>
    entry.kind === 'pi.assistant' ? (entry.model as AssistantMessage[]) : [],
  )
  expect(answers.map(({ stopReason, errorMessage }) => ({ stopReason, errorMessage }))).toEqual([
    {
      stopReason: 'error',
      errorMessage: expect.stringContaining('Aborted degenerate tool-call arguments: automation'),
    },
    { stopReason: 'stop', errorMessage: undefined },
  ])
  expect(faux.state.callCount).toBe(2)
})

const accountQuotaSuffix = ' (Anthropic account quota exceeded)'
const accountLimitMessage =
  '429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account\'s rate limit. Please try again later."}}'

/** Guarded models whose provider reports `response` through `onResponse` and then ends with `message`. */
function reported(response: ProviderResponse | undefined, message: AssistantMessage) {
  const faux = fauxProvider()
  const plain = faux.provider
  const collection = createModels()
  collection.setProvider({
    ...plain,
    streamSimple: (requestModel, transcript, options) =>
      plain.streamSimple(requestModel, transcript, {
        ...options,
        onResponse: async (_received, responseModel) => {
          if (response) await options?.onResponse?.(response, responseModel)
        },
      }),
  })
  faux.setResponses([message])
  return {
    models: guardToolArguments(collection),
    model: collection.getModel('faux', 'faux-1')!,
  }
}

it('makes a rejected Anthropic unified status a non-retryable account quota error', async () => {
  const rejectedHeaders: Record<string, string>[] = [
    { 'anthropic-ratelimit-unified-status': 'rejected' },
    { 'anthropic-ratelimit-unified-7d-status': 'rejected' },
    { 'Anthropic-Ratelimit-Unified-7d-Status': 'rejected' },
  ]
  for (const headers of rejectedHeaders) {
    const { models, model: guardedModel } = reported(
      { status: 429, headers },
      fauxAssistantMessage('', { stopReason: 'error', errorMessage: accountLimitMessage }),
    )
    const result = await models.streamSimple(guardedModel, { messages: [] }).result()
    expect(result.errorMessage).toBe(`${accountLimitMessage}${accountQuotaSuffix}`)
    expect(isRetryableAssistantError(result)).toBe(false)
  }
})

it('makes the spend-cap error code a non-retryable account quota error', async () => {
  const prefix =
    '429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account\'s rate limit. Please try again later.","details":'
  for (const details of [
    '{"error_code": "enforced_spend_limit_reached"}',
    '{"error_code" :"enforced_spend_limit_reached"}',
  ]) {
    const spendCapMessage = `${prefix}${details}}}`
    const { models, model: guardedModel } = reported(
      { status: 429, headers: {} },
      fauxAssistantMessage('', { stopReason: 'error', errorMessage: spendCapMessage }),
    )
    const result = await models.streamSimple(guardedModel, { messages: [] }).result()
    expect(result.errorMessage).toBe(`${spendCapMessage}${accountQuotaSuffix}`)
    expect(isRetryableAssistantError(result)).toBe(false)
  }
})

it('leaves other 429s and non-429 errors unchanged', async () => {
  const rejected = { 'anthropic-ratelimit-unified-status': 'rejected' }
  const errorMessage = (message: string) =>
    fauxAssistantMessage('', { stopReason: 'error', errorMessage: message })
  const cases: {
    response: ProviderResponse | undefined
    message: AssistantMessage
    retryable: boolean
  }[] = [
    {
      response: { status: 429, headers: { 'anthropic-ratelimit-unified-status': 'allowed' } },
      message: errorMessage(accountLimitMessage),
      retryable: true,
    },
    {
      response: {
        status: 429,
        headers: { 'anthropic-ratelimit-unified-7d-utilization': 'rejected' },
      },
      message: errorMessage(accountLimitMessage),
      retryable: true,
    },
    {
      response: { status: 429, headers: { 'other-status': 'rejected' } },
      message: errorMessage(accountLimitMessage),
      retryable: true,
    },
    {
      response: { status: 429, headers: {} },
      message: errorMessage('429 Too Many Requests'),
      retryable: true,
    },
    {
      response: { status: 429, headers: {} },
      message: errorMessage(
        '429 {"type":"error","error":{"message":"enforced_spend_limit_reached"}}',
      ),
      retryable: true,
    },
    { response: undefined, message: errorMessage(accountLimitMessage), retryable: true },
    {
      response: { status: 400, headers: rejected },
      message: errorMessage('400 {"type":"error","error":{"type":"invalid_request_error"}}'),
      retryable: false,
    },
    {
      response: { status: 429, headers: rejected },
      message: fauxAssistantMessage('', {
        stopReason: 'aborted',
        errorMessage: 'Request was aborted',
      }),
      retryable: false,
    },
  ]
  for (const { response, message, retryable } of cases) {
    const { models, model: guardedModel } = reported(response, message)
    const result = await models.streamSimple(guardedModel, { messages: [] }).result()
    expect(result.errorMessage).toBe(message.errorMessage)
    expect(isRetryableAssistantError(result)).toBe(retryable)
  }
})

it('passes an error event through without a response getter', async () => {
  const failing = createAssistantMessageEventStream()
  const message = fauxAssistantMessage('', { stopReason: 'error', errorMessage: '429 rate limit' })
  failing.push({ type: 'error', reason: 'error', error: message })
  failing.end(message)
  const { result } = await drain(guardStream(() => failing, model))
  expect(result.errorMessage).toBe('429 rate limit')
})

it('passes the provider response to the caller onResponse callback', async () => {
  const response = { status: 402, headers: { 'x-test': 'kept' } }
  const seen: ProviderResponse[] = []
  const { models, model: guardedModel } = reported(response, fauxAssistantMessage('ok'))
  await models
    .streamSimple(
      guardedModel,
      { messages: [] },
      { onResponse: (received) => void seen.push(received) },
    )
    .result()
  expect(seen).toEqual([response])
})
