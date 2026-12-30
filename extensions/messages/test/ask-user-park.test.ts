import type { ConversationId, TaskId, ToolExecutionApi } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { askUserTool } from '../ask-user.ts'
import type { Message } from '../api.ts'

function hostWithLog() {
  const docs = new Map<string, unknown>()
  const log = { messages: [] as Message[], next: 1 }
  docs.set('board:1', log)
  const harness = {
    snapshot: async () => undefined,
    commit: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        doc: async (
          token: { definition: { kind: string; initial: () => unknown } },
          id: unknown,
        ) => {
          const key = `${token.definition.kind}:${String(id)}`
          if (!docs.has(key)) docs.set(key, token.definition.initial())
          return docs.get(key)
        },
        conversation: async () => undefined,
      }
      return fn(tx)
    },
  }
  const host = {
    harness: () => harness,
    want: () => undefined,
    emit: async () => {},
  } as unknown as ExtensionHost
  return { host, log }
}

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

const questions = [{ text: 'Which?', kind: 'text' as const }]

it('posts a wait: false ask_user once per call id and records the call on the message', async () => {
  const { host, log } = hostWithLog()
  const tool = askUserTool(host)
  const first = await tool.execute({ text: 'Ask?', questions, wait: false }, api(), context)
  const second = await tool.execute({ text: 'Ask?', questions, wait: false }, api(), context)
  expect(log.messages).toHaveLength(1)
  expect(log.messages[0]).toMatchObject({ to: 'user', call: 'call-1' })
  expect(JSON.stringify(first)).toContain('message 1')
  expect(JSON.stringify(second)).toContain('message 1')
})

it('resumes a parked wait: false call from its checkpoint instead of posting again', async () => {
  const host = {
    harness: () => {
      throw new Error('no card should go out')
    },
  } as unknown as ExtensionHost
  const checkpoint = { message: 7, deadline: 2_000, timeoutMs: 60_000 }
  const result = await askUserTool(host).execute(
    { text: 'Ask?', questions, wait: false },
    api({ checkpoint, readSignal: async () => undefined }),
    context,
  )
  expect(result).toEqual({
    kind: 'sleep',
    signals: [{ signal: 'messages.question-answered', key: '7' }],
    until: 2_000,
    checkpoint,
  })
})
