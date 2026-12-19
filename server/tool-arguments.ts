import type { Context } from '@earendil-works/chord/context'
import { createAssistantMessageEventStream } from '@earendil-works/pi-ai'
import type {
  Api,
  AssistantMessage,
  AssistantMessageEventStream,
  Model,
  Models,
  ProviderResponse,
} from '@earendil-works/pi-ai'
import { defineExtension, GenerationTask, hook, ProviderDoc } from '@earendil-works/pi-durable'
import type { HookApi } from '@earendil-works/pi-durable'
import { anthropicAccountLimit } from '../lib/rate-limit.ts'
import { traceContext } from './trace.ts'
import type { CallTrace } from './trace.ts'

/**
 * Whitespace characters in a row past which a tool call's arguments count as degenerate. JSON never needs that much,
 * and inside a string a file's newlines arrive escaped, so even a large `write` stays far below it. Runs inside strings
 * count too: the degenerate streams seen so far pad an unterminated string, so only a line of over 1000 spaces in a
 * legitimate value would trip it.
 */
export const MAX_WHITESPACE_RUN = 1000

/** Records one model call: the trace's `begin`, and the conversation of a provider session id, when known. */
export type ModelTrace = {
  begin: CallTrace['begin']
  conversationOf(sessionId: string | undefined): number | undefined
}

/**
 * Model calls of `trace`, linked to their conversations. Pi sends a conversation's provider session id (`pi.provider`)
 * with each generation and compaction request but runs them outside any traced call, so the `model-trace` extension's
 * `beforeRequest` hook maps each session id to its conversation; a request before its conversation's first generation
 * in this process (a compaction right after a restart) and extensions' own calls stay unlinked.
 */
export function modelTrace(trace: Pick<CallTrace, 'begin'>) {
  const sessions = new Map<string, number>()
  const remember = async (api: HookApi, context: Context) => {
    const provider = await api.snapshot(ProviderDoc, api.conversationId, context)
    if (!provider) return
    sessions.delete(provider.sessionId)
    sessions.set(provider.sessionId, api.conversationId)
    if (sessions.size > 10_000) sessions.delete(sessions.keys().next().value!)
  }
  return {
    begin: trace.begin,
    conversationOf: (sessionId: string | undefined) =>
      sessionId === undefined ? undefined : sessions.get(sessionId),
    extension: defineExtension({
      name: 'model-trace',
      hooks: [
        hook(GenerationTask, {
          beforeRequest: async (_request, api, context) => {
            await remember(api, context)
          },
        }),
      ],
    }),
  } satisfies ModelTrace & { extension: unknown }
}

/**
 * `models` whose `streamSimple` ends a response with an error as soon as a tool call's arguments degenerate, instead of
 * streaming whitespace until the request times out. The error is retryable, so the generation's retry policy decides.
 * With `trace`, every stream becomes one `model` row: provider/model, duration, token counts and stop reason, never
 * the prompt or the response.
 */
export function guardToolArguments<T extends Models>(models: T, trace?: ModelTrace): T {
  const streamSimple: Models['streamSimple'] = (model, context, options) => {
    let response: ProviderResponse | undefined
    const onResponse = options?.onResponse
    const stream = guardStream(
      (signal) =>
        models.streamSimple(model, context, {
          ...options,
          signal,
          onResponse: async (received, responseModel) => {
            response = received
            await onResponse?.(received, responseModel)
          },
        }),
      model,
      options?.signal,
      options?.timeoutMs,
      () => response,
    )
    // An isolated call can use the session ID for routing without being part of agent generation.
    const isolated = options?.disableContinuation === true && options.cacheRetention === 'none'
    if (trace) record(trace, stream, model, isolated ? undefined : options?.sessionId)
    return stream
  }
  // The target's own completeSimple calls its streamSimple on itself, past this proxy: route it through ours.
  const completeSimple: Models['completeSimple'] = (model, context, options) =>
    streamSimple(model, context, options).result()
  return new Proxy(models, {
    get(target, key) {
      if (key === 'streamSimple') return streamSimple
      if (key === 'completeSimple') return completeSimple
      const value: unknown = Reflect.get(target, key)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

/** One trace row for `stream`, written once it settles. */
function record(
  trace: ModelTrace,
  stream: AssistantMessageEventStream,
  model: Pick<Model<Api>, 'provider' | 'id'>,
  sessionId: string | undefined,
) {
  const conversationId = trace.conversationOf(sessionId)
  // Pi's requests start a trace: the scheduler runs them in whatever context last woke it, which is no caller of
  // theirs. An extension's own call belongs to the call it runs in.
  const { finish } = trace.begin(
    {
      kind: 'model',
      // Pi's generation and compaction use the conversation's provider session.
      caller: sessionId === undefined ? 'extension' : 'agent',
      callee: model.provider,
      name: `${model.provider}/${model.id}`,
      ...(conversationId === undefined ? {} : { conversationId }),
    },
    sessionId === undefined ? (traceContext() ?? null) : null,
  )
  void stream.result().then(
    (message) => {
      const { input, output, cacheRead, cacheWrite } = message.usage
      const result = { input, output, cacheRead, cacheWrite, stopReason: message.stopReason }
      if (message.stopReason === 'error' || message.stopReason === 'aborted')
        finish(false, new Error(classify(message.stopReason, message.errorMessage)))
      else finish(true, result)
    },
    (error: unknown) =>
      finish(false, new Error(classify('error', error instanceof Error ? error.message : ''))),
  )
}

/**
 * Error codes a model failure row may name: provider and OAuth codes, network errors and a few plain words. A fixed
 * list, so nothing of a prompt, a response body or a credential can pass. Mirrors `KNOWN` in extensions/health/store.ts.
 */
const CODES = new Set([
  'invalid_grant',
  'invalid_token',
  'invalid_client',
  'invalid_request',
  'invalid_api_key',
  'unauthorized_client',
  'access_denied',
  'authentication_error',
  'permission_error',
  'insufficient_quota',
  'rate_limit_error',
  'rate_limit_exceeded',
  'usage_limit_reached',
  'overloaded_error',
  'api_error',
  'server_error',
  'not_found_error',
  'model_not_found',
  'invalid_request_error',
  'context_length_exceeded',
  'request_too_large',
  'unauthorized',
  'forbidden',
  'expired',
  'revoked',
  'overloaded',
  'timeout',
  'aborted',
  'quota',
  'unavailable',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
])

/**
 * What a failed model row stores instead of the provider's message, which can echo the request: the stop reason, then
 * the HTTP status when the message starts with one or names it (`status 401`, `HTTP 429`) and the allowlisted codes it
 * contains, in order, at most four.
 */
export function classify(stopReason: string, message = '') {
  const parts = [stopReason]
  const status = /^\s*([45]\d\d)\b|\b(?:status|http)[\s:=]*([45]\d\d)\b/i.exec(message)
  if (status) parts.push(status[1] ?? status[2])
  for (const word of message.split(/[^A-Za-z_]+/)) {
    const code = CODES.has(word) ? word : CODES.has(word.toLowerCase()) ? word.toLowerCase() : ''
    if (code && !parts.includes(code)) parts.push(code)
    if (parts.length >= 5) break
  }
  return parts.join(' ')
}

/**
 * Pi upstream: @earendil-works/pi-ai@1.10.0 src/utils/retry.ts —
 * NON_RETRYABLE_PROVIDER_LIMIT_ERROR_PATTERN decides which errors a generation does not retry; `quota exceeded` is on
 * that list. Drop when Pi Durable lets a stream mark its error non-retryable.
 */
const ANTHROPIC_ACCOUNT_QUOTA_SUFFIX = ' (Anthropic account quota exceeded)'

/** Appends Pi's non-retryable quota wording to an Anthropic account-limit error, keeping the provider message. */
function accountLimitError(
  message: AssistantMessage,
  response: ProviderResponse | undefined,
): AssistantMessage {
  if (message.stopReason !== 'error' || !message.errorMessage) return message
  if (!anthropicAccountLimit(response, message.errorMessage)) return message
  return { ...message, errorMessage: `${message.errorMessage}${ANTHROPIC_ACCOUNT_QUOTA_SUFFIX}` }
}

/** The stream `open` returns, ended with an error and aborted once a tool call's arguments degenerate. */
export function guardStream(
  open: (signal: AbortSignal) => AssistantMessageEventStream,
  model: Pick<Model<Api>, 'api' | 'provider' | 'id'>,
  signal?: AbortSignal,
  silenceMs?: number,
  providerResponse?: () => ProviderResponse | undefined,
): AssistantMessageEventStream {
  const controller = new AbortController()
  const source = open(signal ? AbortSignal.any([signal, controller.signal]) : controller.signal)
  const guarded = createAssistantMessageEventStream()
  const runs = new Map<number, number>()
  let partial: AssistantMessage = {
    role: 'assistant',
    content: [],
    api: model.api,
    provider: model.provider,
    model: model.id,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: 'error',
    timestamp: Date.now(),
  }
  const fail = (errorMessage: string) => {
    const error = { ...partial, content: [...partial.content], stopReason: 'error' as const }
    guarded.push({ type: 'error', reason: 'error', error: { ...error, errorMessage } })
  }
  // A stream that sends nothing for the request's timeout ends: pi-ai bounds only the wait for response headers, and
  // keep-alive pings defeat the HTTP idle timeout. The wording misses Pi's retryable pattern on purpose, so Pi does not
  // retry it silently; the watchdog gives it a visible retry.
  let stalled = false
  let stall: ReturnType<typeof setTimeout> | undefined
  const restartStallDeadline = () => {
    clearTimeout(stall)
    if (silenceMs === undefined) return
    stall = setTimeout(() => {
      stalled = true
      controller.abort()
      fail(
        `Model stream stalled: ${model.provider}/${model.id} sent nothing for ${Math.round(silenceMs / 1000)} s`,
      )
    }, silenceMs)
  }
  restartStallDeadline()
  void (async () => {
    for await (const event of source) {
      if (stalled) return
      restartStallDeadline()
      if ('partial' in event) partial = event.partial
      if (event.type === 'toolcall_delta') {
        let run = runs.get(event.contentIndex) ?? 0
        for (const char of event.delta) {
          run = /\s/.test(char) ? run + 1 : 0
          if (run > MAX_WHITESPACE_RUN) break
        }
        runs.set(event.contentIndex, run)
        if (run > MAX_WHITESPACE_RUN) {
          controller.abort()
          const call = event.partial.content[event.contentIndex]
          const name = call?.type === 'toolCall' ? `${call.name} ` : ''
          // Pi's retry classification matches "you can retry your request"; a new sample rarely degenerates again.
          // Pi upstream: @earendil-works/pi-ai@1.10.0 src/utils/retry.ts — RETRYABLE_PROVIDER_ERROR_PATTERN decides which errors a generation retries. Drop when Pi Durable lets a stream mark its error retryable.
          const errorMessage = `Aborted degenerate tool-call arguments: ${name}arguments contain more than ${MAX_WHITESPACE_RUN} whitespace characters in a row; you can retry your request`
          fail(errorMessage)
          return
        }
      }
      if (event.type === 'error') {
        guarded.push({ ...event, error: accountLimitError(event.error, providerResponse?.()) })
        return guarded.end()
      }
      guarded.push(event)
    }
    // A source may also settle by its result alone, without a terminal event.
    const result = await source.result()
    guarded.end(accountLimitError(result, providerResponse?.()))
  })()
    .catch((error: unknown) => {
      if (stalled) return
      fail(`Model stream failed: ${String(error)}`)
      guarded.end()
    })
    .finally(() => clearTimeout(stall))
  return guarded
}
