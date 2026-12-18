import type { AssistantMessage } from '@earendil-works/pi-ai'
import { getOpenAICodexWebSocketDebugStats } from '@earendil-works/pi-ai/api/openai-codex-responses'
import { defineExtension, GenerationTask, hook, ProviderDoc } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { SummaryExchanges } from '@ultimate/ext/conversations/api.ts'
import { diffBodies } from './diff.ts'
import { CallAction, DiffAction, ListAction } from './refs.ts'
import type { WireCall } from './refs.ts'
import { list, load, save } from './store.ts'

export default function wire(host: ExtensionHost) {
  // The last body pi-ai built for each conversation, waiting for its response; a provider retry replaces it.
  const pending = host.resource(
    'wire.pending',
    () => new Map<number, { payload: unknown; at: number; sessionId?: string }>(),
  )
  const queue = host.resource('wire.writes', () => ({
    tail: Promise.resolve() as Promise<unknown>,
  }))
  const store = (call: Omit<WireCall, 'n'>) => {
    save(queue, host.home, call).catch((error: unknown) => {
      // Wire only observes: a failed write must never fail or delay the agent's generation.
      console.error('wire: storing a call failed:', error)
    })
  }
  host.implement(SummaryExchanges, {
    record(read) {
      try {
        const {
          conversationId,
          provider,
          model,
          api,
          startedAt,
          endedAt,
          request,
          message,
          failure,
        } = read()
        const usage = message?.usage
        store({
          conversationId,
          source: 'payload',
          purpose: 'summary',
          provider: message?.provider ?? provider,
          model: message?.model ?? model,
          api: message?.api ?? api,
          startedAt,
          endedAt,
          request: JSON.stringify(request) ?? '',
          message,
          failure: message?.errorMessage ?? failure,
          ...(usage && {
            usage: {
              input: usage.input,
              output: usage.output,
              cacheRead: usage.cacheRead,
              cacheWrite: usage.cacheWrite,
            },
          }),
          ...(message?.responseId && { responseId: message.responseId }),
        })
      } catch {
        // Keep raw exchange data out of trace errors if the payload cannot be serialized.
        console.error('wire: could not prepare a summary call')
      }
    },
  })
  return defineExtension({
    name: 'wire',
    hooks: [
      hook(GenerationTask, {
        async beforeProviderRequest({ payload }, api, ctx) {
          const session = await api.snapshot(ProviderDoc, api.conversationId, ctx)
          pending.set(api.conversationId, {
            payload,
            at: Date.now(),
            ...(session ? { sessionId: session.sessionId } : {}),
          })
          return undefined
        },
        afterResponse(message: AssistantMessage, api) {
          const sent = pending.get(api.conversationId)
          pending.delete(api.conversationId)
          if (!sent) return
          const { input, output, cacheRead, cacheWrite } = message.usage
          // pi-ai's Codex WebSocket sends only the input after the previous response when the rest matches it.
          const stats =
            message.api === 'openai-codex-responses' && sent.sessionId
              ? getOpenAICodexWebSocketDebugStats(sent.sessionId.slice(0, 64))
              : undefined
          store({
            conversationId: api.conversationId,
            source: 'payload',
            provider: message.provider,
            model: message.model,
            api: message.api,
            startedAt: sent.at,
            endedAt: Date.now(),
            ...(message.responseId ? { responseId: message.responseId } : {}),
            request: JSON.stringify(sent.payload),
            message,
            usage: { input, output, cacheRead, cacheWrite },
            ...(message.errorMessage ? { failure: message.errorMessage } : {}),
            ...(stats?.lastPreviousResponseId
              ? {
                  transport: `WebSocket continuation: sent only the last ${stats.lastDeltaInputItems ?? 0} input items, with previous_response_id ${stats.lastPreviousResponseId}`,
                }
              : {}),
          })
        },
      }),
    ],
  })
}

const conversationOf = (id: number | undefined) => {
  if (id === undefined) throw new Error('No conversation')
  return id
}

const numberArg = (args: unknown) => {
  const n =
    args && typeof args === 'object' && !Array.isArray(args)
      ? (args as { n?: unknown }).n
      : undefined
  if (!Number.isSafeInteger(n)) throw new Error('Expected { n }')
  return n as number
}

const parsed = (text: string) => {
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined
  } catch {
    // A body that is not JSON (a truncated or non-JSON request) has nothing to compare.
    return undefined
  }
}

export const actions = {
  list: implementAction(ListAction, (_args, { host, conversationId }) =>
    list(host.home, conversationOf(conversationId)),
  ),
  call: implementAction(
    CallAction,
    async (args, { host, conversationId }) =>
      (await load(host.home, conversationOf(conversationId), numberArg(args))) ?? null,
  ),
  diff: implementAction(DiffAction, async (args, { host, conversationId }) => {
    const id = conversationOf(conversationId)
    const n = numberArg(args)
    const earlier = (await list(host.home, id)).findLast((call) => call.n < n && !call.purpose)
    if (!earlier) return null
    const [before, after] = await Promise.all([
      load(host.home, id, earlier.n),
      load(host.home, id, n),
    ])
    if (!before || !after || after.purpose || before.api !== after.api) return null
    const previous = parsed(before.request)
    const current = parsed(after.request)
    return previous && current ? diffBodies(previous, current, earlier.n) : null
  }),
}
