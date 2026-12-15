/**
 * Recall in the memory extension: before the first request after a new input to @ultimate, from the user or from a
 * branch, one classify choice over the memory lines places the picked memories in full after that input.
 */
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { Message } from '@earendil-works/pi-ai'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { ContextUsageDoc } from '@ultimate/ext/conversations/api.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { fixture } from './fixture.ts'
import { applyMemoryOps } from '../memory.ts'
import { Recall } from '../recall.ts'

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')
const contentOf = (message: Message) =>
  typeof message.content === 'string' ? message.content : JSON.stringify(message.content)

const memories = {
  'night-watch': {
    kind: 'decision' as const,
    line: 'When Daniel goes to sleep, @ultimate keeps watch',
    body: 'Set up a 30-minute schedule automation that wakes @ultimate.',
  },
  'tmp-quota-not-flaky': {
    kind: 'lesson' as const,
    line: 'Error -122 means /tmp is full',
    body: 'Not flaky tests.',
  },
}

/** The classify stub's table: the message's first matching substring names its choice probabilities. */
const classify = {
  sleep: { 'night-watch': 0.84, 'tmp-quota-not-flaky': 0.05 },
  quota: { 'tmp-quota-not-flaky': 0.9 },
  both: { 'night-watch': 0.9, 'tmp-quota-not-flaky': 0.8 },
  report: { 'night-watch': 0.6 },
}

type AskArgs = {
  state: { from: string; message: string }
  questions: {
    memory: {
      type: string
      instructions: string
      criteria: Record<string, string>
    }
  }
}

/** A fixture whose model answers a tool call, then the final text, and records each chat request. */
async function launch(
  options: {
    classify?: Record<string, Record<string, number>>
    percent?: number
    window?: number
  } = {},
) {
  const requests: Message[][] = []
  const route = (faux: FauxProviderHandle): FauxResponseFactory => {
    const respond: FauxResponseFactory = async (transcript) => {
      faux.appendResponses([respond])
      const [system] = transcript.messages
      const systemText = textOf(system?.content)
      if (systemText.startsWith('You condense') || /"(activity|title|summary)"/.test(systemText))
        return fauxAssistantMessage('{}')
      requests.push(structuredClone(transcript.messages))
      const last = transcript.messages.at(-1)!
      if (last.role === 'toolResult') return fauxAssistantMessage('Setting up the night watch.')
      return fauxAssistantMessage([fauxToolCall('missing', {})], { stopReason: 'toolUse' })
    }
    return respond
  }
  const { server } = await fixture({
    settings: { summaryModel: 'unavailable/test' },
    ...(options.classify ? { classify: options.classify } : {}),
    route,
  })
  const { model } = await server.root.agent(context)
  const ultimate = await server.harness.createConversation(
    { ownership: { kind: 'ownerless' }, agent: { model } },
    context,
  )
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = ultimate.id
    await applyMemoryOps(tx, [
      {
        op: 'add',
        slug: 'night-watch',
        kind: 'decision',
        line: memories['night-watch'].line,
        body: memories['night-watch'].body,
      },
      {
        op: 'add',
        slug: 'tmp-quota-not-flaky',
        kind: 'lesson',
        line: memories['tmp-quota-not-flaky'].line,
        body: memories['tmp-quota-not-flaky'].body,
      },
    ])
  }, context)
  const window = options.window ?? 100_000
  const handler = (await server.harness.conversation(ultimate.id, context))!
  const seed = async (percent: number) => {
    const view = await handler.context(context)
    const latest = view.entries
      .filter((entry) => entry.conversationId === ultimate.id)
      .reduce(
        (at, entry) =>
          ['pi.assistant', 'pi.compaction', 'pi.reset'].includes(entry.kind)
            ? Math.max(at, entry.id)
            : at,
        0,
      )
    await server.harness.commit(async (tx) => {
      Object.assign(await tx.doc(ContextUsageDoc, ultimate.id), {
        at: 1,
        tokens: Math.round((percent / 100) * window),
        window,
        percent,
        entry: latest,
      })
    }, context)
  }
  await seed(options.percent ?? 40)
  server.harness.resume()
  const run = async (text: string, entry?: { kind: string; data?: { from: number } }) => {
    const submitted = await handler.submit(
      { type: 'input', content: text, ...(entry ? { entry } : {}) },
      context,
    )
    expect((await submitted.wait(context)).status).toBe('done')
  }
  const entries = async () => (await handler.context(context)).entries
  const state = () => server.harness.snapshot(Recall, ultimate.id, context)
  const asks = async (): Promise<AskArgs[]> => {
    const result = await server.call('classify-fake', 'asked')
    return (result.result as AskArgs[] | undefined) ?? []
  }
  return { server, ultimate: ultimate.id, run, seed, entries, state, asks, requests }
}

it('recalls a memory after the user input, in the first request and once in the next', async () => {
  const f = await launch({ classify })
  await f.run("I'm going to sleep now")
  expect(f.requests).toHaveLength(2)
  const [first, second] = f.requests
  const recalled = first.findIndex((message) =>
    contentOf(message).includes('Recalled from project memory'),
  )
  expect(recalled).toBeGreaterThan(0)
  expect(contentOf(first[recalled - 1])).toContain("I'm going to sleep now")
  expect(contentOf(first[recalled])).toContain('Set up a 30-minute schedule automation')
  expect(contentOf(first[recalled])).not.toContain('/tmp is full')
  // The second request of the run carries the stored entry once, at the same place: the prompt prefix stays cached.
  expect(second.slice(0, first.length)).toEqual(first)
  expect(second.filter((message) => contentOf(message).includes('Recalled from')).length).toBe(1)
  const entries = await f.entries()
  const input = entries.find((entry) => entry.kind === 'pi.user')!
  expect(entries.find((entry) => entry.kind === 'recall.memories')?.data).toEqual({
    input: input.id,
    memories: [
      { slug: 'night-watch', line: memories['night-watch'].line, confidence: 0.84 },
    ],
  })
  expect(await f.state()).toEqual({ last: input.id })
  // One choice over every memory's line, sent to classify with who wrote the message.
  const asks = await f.asks()
  expect(asks).toHaveLength(1)
  expect(asks[0].state.from).toBe('the user')
  expect(asks[0].state.message).toContain("I'm going to sleep now")
  expect(asks[0].questions.memory.type).toBe('choice')
  expect(asks[0].questions.memory.instructions).toContain('project memory')
  expect(asks[0].questions.memory.criteria).toMatchObject({
    'night-watch': memories['night-watch'].line,
    'tmp-quota-not-flaky': memories['tmp-quota-not-flaky'].line,
    none: expect.any(String),
  })
})

it('recalls a memory for a branch message, named as a branch', async () => {
  const f = await launch({ classify })
  await f.run('night report from the branch', { kind: 'board.message', data: { from: 9 } })
  const entries = await f.entries()
  const input = entries.find((entry) => entry.kind === 'board.message')!
  expect(entries.find((entry) => entry.kind === 'recall.memories')?.data).toEqual({
    input: input.id,
    memories: [
      { slug: 'night-watch', line: memories['night-watch'].line, confidence: 0.6 },
    ],
  })
  expect(await f.state()).toEqual({ last: input.id })
  const asks = await f.asks()
  expect(asks).toHaveLength(1)
  expect(asks[0].state.from).toBe('a branch (#9) reporting to @ultimate')
  expect(asks[0].state.message).toContain('night report from the branch')
  // The recall message follows the branch's message in the request the model gets.
  const [first] = f.requests
  const recalled = first.findIndex((message) =>
    contentOf(message).includes('Recalled from project memory'),
  )
  expect(contentOf(first[recalled - 1])).toContain('night report from the branch')
})

it('skips a memory recalled within the last 30% of the window', async () => {
  const f = await launch({ classify })
  await f.run('I am going to sleep now')
  await f.seed(40)
  await f.run('both memories apply here')
  const markers = (await f.entries()).filter((entry) => entry.kind === 'recall.memories')
  expect(markers).toHaveLength(2)
  expect(markers.map((marker) => (marker.data as { memories: { slug: string }[] }).memories.map((one) => one.slug))).toEqual([
    ['night-watch'],
    ['tmp-quota-not-flaky'],
  ])
})

it('records the input as checked below 20% with no classify call and no entry', async () => {
  const f = await launch({ classify, percent: 10 })
  await f.run("I'm going to sleep now")
  expect(await f.asks()).toEqual([])
  const entries = await f.entries()
  expect(entries.find((entry) => entry.kind === 'recall.memories')).toBeUndefined()
  const input = entries.find((entry) => entry.kind === 'pi.user')!
  expect(await f.state()).toEqual({ last: input.id })
})

it('writes no recall entry without a classify provider', async () => {
  const f = await launch({ percent: 40 })
  await f.run("I'm going to sleep now")
  expect(await f.asks()).toEqual([])
  const entries = await f.entries()
  expect(entries.find((entry) => entry.kind === 'recall.memories')).toBeUndefined()
  expect(f.requests.length).toBeGreaterThan(0)
  expect(contentOf(f.requests[0].at(-1)!)).not.toContain('Recalled from')
})
