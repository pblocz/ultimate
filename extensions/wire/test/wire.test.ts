import { mkdir, mkdtemp, readdir, rm, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve as resolvePath } from 'node:path'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { UsageDoc } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { expect, it } from 'vitest'
import { diffBodies } from '../diff.ts'
import { actions } from '../server.ts'
import { list, load, PER_CONVERSATION, save } from '../store.ts'

it.each([
  { mode: 'on', failure: undefined, payload: true, captures: 1 },
  {
    mode: 'on with provider error',
    failure: '400 Synthetic provider error',
    payload: true,
    captures: 1,
  },
  {
    mode: 'on with no payload',
    failure: 'Synthetic failure before payload',
    payload: false,
    captures: 1,
  },
  { mode: 'off', failure: undefined, payload: false, captures: 0 },
  { mode: 'write fails', failure: undefined, payload: true, captures: 0 },
])(
  'observes an automatic summary with Wire $mode',
  async ({ mode, failure, payload, captures }) => {
    const home = await temp('ultimate-wire-summary-')
    const projectRoot = join(home, 'project')
    await mkdir(projectRoot)
    await mkdir(join(home, '.ultimate'))
    await writeFile(
      join(home, '.ultimate/settings.json'),
      JSON.stringify({
        summaryModel: 'faux/faux-summary',
        extensions: { enable: mode === 'off' ? [] : ['wire'], disable: ['web'] },
      }),
    )
    const state = join(home, 'state')
    const faux = fauxProvider({
      tokensPerSecond: 100000,
      models: [{ id: 'faux-1' }, { id: 'faux-summary' }],
    })
    const server = await extensionHarness({
      ultimateRoot: resolvePath('.'),
      projectRoot,
      home: state,
      userHome: home,
      faux,
    })
    try {
      const { id } = await server.harness.createConversation(
        {
          ownership: { kind: 'ownerless' },
          agent: { model: { provider: 'faux', modelId: 'faux-1' } },
        },
        context,
      )
      const conversation = (await server.harness.conversation(id, context))!
      await server.harness.commit(
        (tx) =>
          tx.appendEntry(id, {
            kind: 'pi.user',
            model: [{ role: 'user', content: 'Established context', timestamp: 1 }],
          }),
        context,
      )
      if (mode === 'write fails') await writeFile(join(state, 'wire'), 'Not a directory')
      const response = { activity: 'Done.', title: 'Test summary capture', summary: 'Done.' }
      let attempts = 0
      let observed = false
      const respond: FauxResponseFactory = async (_request, options, _state, model) => {
        faux.appendResponses([respond])
        if (model.id !== 'faux-summary') {
          await options?.onPayload?.({ prompt: 'Synthetic chat payload' }, model)
          return fauxAssistantMessage('Done.')
        }
        attempts++
        observed = typeof options?.onPayload === 'function'
        if (payload) await options?.onPayload?.({ prompt: 'Synthetic summary payload' }, model)
        return failure
          ? fauxAssistantMessage('', { stopReason: 'error', errorMessage: failure })
          : fauxAssistantMessage(JSON.stringify(response))
      }
      faux.setResponses([respond])
      const submission = await conversation.submit(
        { type: 'input', content: 'Test summary capture' },
        context,
      )
      expect((await submission.wait(context)).status).toBe('done')
      const read = () => server.harness.snapshot(Summaries, id, context)
      await until(async () => (await read())?.assessmentStatus === (failure ? 'error' : 'ready'))
      expect(attempts).toBe(1)
      expect(observed).toBe(mode !== 'off')
      expect((await read())?.activity).toBe(failure ? undefined : 'Done.')
      const usage = (await server.harness.snapshot(UsageDoc, id, context))?.models
      expect(usage?.['faux/faux-1']).toBeDefined()
      if (mode === 'write fails') return
      const summaries = async () =>
        (await list(state, id)).filter((call) => call.purpose === 'summary')
      await until(async () => (await summaries()).length === captures)
      const rows = await summaries()
      const records = await Promise.all(rows.map(({ n }) => load(state, id, n)))
      const expected = expect.objectContaining({
        conversationId: id,
        purpose: 'summary',
        request: payload ? '{"prompt":"Synthetic summary payload"}' : '',
        ...(failure && { failure }),
      })
      expect(records).toEqual(captures ? [expected] : [])
      const chats = (await list(state, id)).filter((call) => !call.purpose)
      const chatRecords = await Promise.all(chats.map(({ n }) => load(state, id, n)))
      const expectedChat = expect.objectContaining({
        request: '{"prompt":"Synthetic chat payload"}',
      })
      expect(chatRecords).toEqual(captures ? [expectedChat] : [])
      expect(await list(state, server.root.id)).toEqual([])
      const calls = server.extensions.trace.query()
      expect(calls.some((call) => call.name === 'conversations.summary-exchanges.record')).toBe(
        captures === 1,
      )
      expect(JSON.stringify(calls)).not.toContain('Synthetic summary payload')
      expect(JSON.stringify(calls)).not.toContain('Synthetic provider error')
    } finally {
      await server.close()
    }
  },
)

it('ignores a response for a conversation whose request Wire did not see', async () => {
  const home = await temp('ultimate-wire-orphan-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  await mkdir(join(home, '.ultimate'))
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { enable: ['wire'], disable: ['web'] } }),
  )
  const state = join(home, 'state')
  const server = await extensionHarness({
    ultimateRoot: resolvePath('.'),
    projectRoot,
    home: state,
    userHome: home,
    faux: fauxProvider({ models: [{ id: 'faux-1' }] }),
  })
  try {
    const { id } = await server.harness.createConversation(
      {
        ownership: { kind: 'ownerless' },
        agent: { model: { provider: 'faux', modelId: 'faux-1' } },
      },
      context,
    )
    const wire = server.host.registry.snapshot().extension('wire')!
    const handlers = (wire.hooks?.[0]?.handlers ?? {}) as unknown as {
      afterResponse?: (
        message: ReturnType<typeof fauxAssistantMessage>,
        api: { conversationId: number },
      ) => void
    }
    const afterResponse = handlers.afterResponse
    if (!afterResponse) throw new Error('wire registers no afterResponse hook')
    expect(afterResponse).toBeTypeOf('function')
    expect(() =>
      afterResponse(fauxAssistantMessage('No request'), { conversationId: id }),
    ).not.toThrow()
    expect(await list(state, id)).toEqual([])
  } finally {
    await server.close()
  }
})

it('points at the first change in cache order, not JSON order', () => {
  // Anthropic caches tools, system, then messages; the body lists messages first.
  const previous = {
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
    system: [{ type: 'text', text: 'You are helpful.' }],
    tools: [{ name: 'read' }],
    max_tokens: 100,
  }
  const appended = {
    ...previous,
    messages: [
      ...previous.messages,
      { role: 'assistant', content: [{ type: 'text', text: 'hello' }] },
    ],
  }
  const append = diffBodies(previous, appended, 1)
  expect(append.firstChange).toBeUndefined()
  expect(append.added.map((segment) => segment.path)).toEqual([
    'messages[1]',
    'messages[1].content[0]',
  ])

  const changed = diffBodies(
    appended,
    { ...appended, system: [{ type: 'text', text: 'You are terse.' }] },
    2,
  )
  expect(changed.same).toBe(1)
  expect(changed.firstChange).toMatchObject({
    path: 'system[0]',
    before: expect.stringMatching(/^helpful/),
  })
})

it('compares two chat payloads with a summary between them', async () => {
  const queue = { tail: Promise.resolve() as Promise<unknown> }
  const home = await temp('ultimate-wire-diff-')
  const chat = {
    conversationId: 7,
    source: 'payload' as const,
    provider: 'test',
    model: 'test',
    api: 'test-api',
    startedAt: 1,
    endedAt: 2,
  }
  const first = await save(queue, home, { ...chat, request: '{"messages":["first"]}' })
  const summary = await save(queue, home, {
    ...chat,
    purpose: 'summary',
    request: '{"messages":["summary"]}',
  })
  const last = await save(queue, home, { ...chat, request: '{"messages":["first","next"]}' })
  const ctx = { host: { home }, conversationId: chat.conversationId } as Parameters<
    typeof actions.diff
  >[1]
  expect(await actions.diff({ n: last }, ctx)).toMatchObject({ previous: first, same: 1 })
  expect(await actions.diff({ n: summary }, ctx)).toBeNull()
})

it('keeps the newest calls of a conversation', async () => {
  const queue = { tail: Promise.resolve() as Promise<unknown> }
  const home = await mkdtemp(join(tmpdir(), 'wire-'))
  try {
    const call = {
      conversationId: 7,
      source: 'payload' as const,
      provider: 'p',
      model: 'm',
      startedAt: 0,
      endedAt: 1,
      request: '{}',
    }
    for (let i = 0; i < PER_CONVERSATION + 2; i++) await save(queue, home, call)
    const kept = await list(home, 7)
    expect(kept.map((summary) => summary.n)).toEqual(
      Array.from({ length: PER_CONVERSATION }, (_, i) => i + 3),
    )
    expect((await load(home, 7, 3))?.request).toBe('{}')
    expect(await readdir(join(home, 'wire', '7'))).toHaveLength(PER_CONVERSATION * 2)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

it('keeps calls under the 300 MiB wire folder limit and drops the oldest past it', async () => {
  const check = async (bytes: number, kept: boolean) => {
    const home = await mkdtemp(join(tmpdir(), 'wire-'))
    try {
      const dir = join(home, 'wire', '7')
      await mkdir(dir, { recursive: true })
      const file = join(dir, '00000001.json.gz')
      await writeFile(file, '')
      await truncate(file, bytes)
      await writeFile(join(dir, '00000001.summary.json'), '{}')
      const queue = { tail: Promise.resolve() as Promise<unknown> }
      await save(queue, home, {
        conversationId: 8,
        source: 'payload' as const,
        provider: 'p',
        model: 'm',
        startedAt: 0,
        endedAt: 1,
        request: '{}',
      })
      expect((await readdir(dir)).includes('00000001.json.gz')).toBe(kept)
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  }
  await check(300 * 1024 * 1024 - 1024 * 1024, true)
  await check(300 * 1024 * 1024 + 1024 * 1024, false)
})
