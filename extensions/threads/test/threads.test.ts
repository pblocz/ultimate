import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { ModelInputLimits } from '@earendil-works/pi-ai'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { JsonValue } from '@earendil-works/chord/json'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { defineExtension, defineTask } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { Subagents } from '@ultimate/ext/subagents/api.ts'
import { post, temp, until } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'

const beforeInputProbe = `import { defineExtension, GenerationTask, hook } from '@earendil-works/pi-durable'
export default function beforeInputProbe() {
  return defineExtension({
    name: 'before-input-probe',
    hooks: [
      hook(GenerationTask, {
        beforeInput: async () => ({
          entries: [{ kind: 'before-input-probe.note', data: {} }],
        }),
      }),
    ],
  })
}
`

async function start(home: string, inputLimits?: ModelInputLimits) {
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot: join(home, 'project'),
    home: join(home, 'state'),
    userHome: home,
    ...(inputLimits === undefined
      ? {}
      : { faux: fauxProvider({ models: [{ id: 'faux-1', inputLimits }] }) }),
  })
  return { ...server, url: await server.web() }
}
const servers: Awaited<ReturnType<typeof start>>[] = []
// Each test's servers close when it ends: closing every test's servers at once overruns the hook timeout under load.
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})
const textOf = (content: unknown): string =>
  typeof content === 'string'
    ? content
    : Array.isArray(content) && content[0]?.type === 'text'
      ? content[0].text
      : JSON.stringify(content)

async function fixture(
  options: { inputLimits?: ModelInputLimits; beforeInputProbe?: boolean } = {},
) {
  const home = await temp('ultimate-threads-')
  await mkdir(join(home, 'project/.ultimate'), { recursive: true })
  if (options.beforeInputProbe) {
    await mkdir(join(home, 'project/.ultimate/extensions/before-input-probe'), {
      recursive: true,
    })
    await writeFile(
      join(home, 'project/.ultimate/extensions/before-input-probe/server.ts'),
      beforeInputProbe,
    )
  }
  await mkdir(join(home, '.ultimate'), { recursive: true })
  // No summary model: a thread keeps the title it was forked with, so the test names it by its label.
  await writeFile(
    join(home, 'project/.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test' }),
  )
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web'] } }),
  )
  const server = await start(home, options.inputLimits)
  servers.push(server)
  const standing = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  expect(standing.status).toBe(200)
  const source = standing.data.result as ConversationId
  let askAfterTool: string | undefined
  const route: FauxResponseFactory = async (transcript) => {
    server.host.faux!.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text = textOf(last.content)
    if (last.role === 'toolResult') {
      if (askAfterTool !== undefined) {
        const question = askAfterTool
        askAfterTool = undefined
        return fauxAssistantMessage(
          [
            fauxToolCall('ask_user', {
              text: question,
              questions: [{ text: question, kind: 'text' }],
            }),
          ],
          { stopReason: 'toolUse' },
        )
      }
      return fauxAssistantMessage(`Tool result: ${text}`)
    }
    if (text.startsWith('CALL ')) {
      const { name, args, ask } = JSON.parse(text.slice(5))
      if (typeof ask === 'string') askAfterTool = ask
      return fauxAssistantMessage([fauxToolCall(name, args)], { stopReason: 'toolUse' })
    }
    return fauxAssistantMessage(`echo ${text}`)
  }
  server.host.faux!.setResponses([route])
  const ask = async (id: number, text: string) =>
    (
      await (await server.harness.conversation(id as ConversationId, context))!.submit(
        { type: 'input', content: text },
        context,
      )
    ).wait(context)
  const action = (args: unknown, conversationId: number = source) =>
    post(server, '/api/extensions/threads/actions/start', { args, conversationId })
  /** Starts a thread through the extension manager, with resolved images, as the action route does. */
  const invoke = (
    args: unknown,
    images: { data: string; mimeType: string }[],
    conversationId: number = source,
  ) =>
    server.extensions.invoke(
      'threads',
      'start',
      args as JsonValue,
      new AbortController().signal,
      conversationId,
      'ui',
      undefined,
      images,
    ) as Promise<{ id: number }>
  const conversationCount = () =>
    server.harness
      .commit((tx) => tx.scanConversations({}, 1000), context)
      .then((page) => page.items.length)
  const firstUserContent = async (id: number) => {
    const own = (await entries(id)).filter((entry) => entry.conversationId === id)
    return own.find((entry) => entry.kind === 'pi.user')?.model?.[0]?.content
  }
  const promptTasks = (id: number) =>
    server.harness
      .commit(
        (tx) => tx.scanTasks({ conversationId: id as ConversationId, kind: 'threads.start' }, 20),
        context,
      )
      .then((page) => page.items)
  const tiny = (n: number) => ({
    data: Buffer.from([n + 1]).toString('base64'),
    mimeType: 'image/png',
  })
  /** Starts a thread and fails the test with the action's error, if it has one. */
  const open = async (args: unknown, conversationId?: number) => {
    const result = await action(args, conversationId)
    expect([result.status, result.data.error]).toEqual([200, undefined])
    const id = result.data.result.id as ConversationId
    await until(
      () => server.conversations().find((conversation) => conversation.id === id) !== undefined,
    )
    return id
  }
  const entries = async (id: number) =>
    server.harness.commit(
      async (tx) =>
        (await tx.scanEntries({ conversationId: id as ConversationId, order: 'ascending' }, 1000))
          .items,
      context,
    )
  const summary = (id: number) =>
    server.conversations().find((conversation) => conversation.id === id)
  const parkedCard = async (id: number) =>
    (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages.findLast(
      (message) => message.from === id && message.to === 'user' && message.parked !== undefined,
    )
  /** Starts a turn that calls a tool, gets its result, then parks a real `ask_user` card on its question. */
  const park = async (id: number, question: string) => {
    const running = await (await server.harness.conversation(
      id as ConversationId,
      context,
    ))!.submit(
      {
        type: 'input',
        content: `CALL ${JSON.stringify({
          name: 'note',
          args: { to: 1, text: 'A note' },
          ask: question,
        })}`,
      },
      context,
    )
    await until(async () => {
      const last = (await entries(id)).at(-1)
      return (
        last?.kind === 'pi.assistant' &&
        JSON.stringify(last.model).includes('"name":"ask_user"') &&
        (await parkedCard(id)) !== undefined
      )
    })
    return running
  }
  return {
    server,
    source,
    ask,
    action,
    invoke,
    conversationCount,
    firstUserContent,
    promptTasks,
    tiny,
    open,
    entries,
    summary,
    parkedCard,
    park,
  }
}

describe('threads', () => {
  it('forks at a message, labels the fork `thread` and records the message as its fork origin', async () => {
    const f = await fixture()
    await f.ask(f.source, 'Where is the parser?')
    const answer = (await f.entries(f.source)).at(-1)!
    expect(answer.kind).toBe('pi.assistant')

    const thread = await f.open({ at: answer.id })
    expect(f.summary(thread)?.label).toBe('thread')
    expect(f.summary(thread)?.branchOf).toEqual({ conversationId: f.source, at: answer.id })
    // Its title comes from the summary pipeline once it has an answer; until then it is a thread.
    expect(f.summary(thread)?.title).toBe('Thread')

    // A message that calls tools forks after the results that close it, so the thread inherits none unanswered.
    await f.ask(
      f.source,
      `CALL ${JSON.stringify({ name: 'note', args: { to: 1, text: 'A note' } })}`,
    )
    const called = (await f.entries(f.source)).findLast(
      (entry) => entry.kind === 'pi.assistant' && JSON.stringify(entry.model).includes('toolCall'),
    )!
    const result = (await f.entries(f.source)).find(
      (entry) => entry.id > called.id && entry.kind === 'pi.tool-result',
    )!
    const after = await f.open({ at: called.id })
    expect(f.summary(after)?.branchOf).toEqual({ conversationId: f.source, at: result.id })
  })

  it('starts a thread from the standing agent, an ordinary chat, a branch and a subagent, and refuses a thread', async () => {
    const f = await fixture()
    const Owner = defineTask<null, { phase: 'done' }, null>({
      name: 'threads-test.owner',
      version: 1,
      initial: () => ({ phase: 'done' }),
      phases: {
        done: (_task, runtime, ctx) =>
          runtime.commit(
            () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
            ctx,
          ),
      },
      abort: (_task, runtime, ctx) =>
        runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
    })
    f.server.host.registry.install(defineExtension({ name: 'threads-test-owner', tasks: [Owner] }))
    const messageIn = async (id: number) =>
      (
        await f.server.harness.commit(
          (tx) =>
            tx.appendEntry(id as ConversationId, {
              kind: 'pi.user',
              model: [{ role: 'user', content: 'A message', timestamp: Date.now() }],
            }),
          context,
        )
      ).id
    // An ordinary chat, a branch of it, and a subagent of the standing agent.
    const chat = (
      await f.server.harness.commit(
        (tx) => tx.createConversation({ ownership: { kind: 'ownerless' } }),
        context,
      )
    ).id
    const at = await messageIn(chat)
    const branch = (
      await f.server.harness.commit(
        (tx) => tx.forkConversation(chat, at, { ownership: { kind: 'ownerless' } }),
        context,
      )
    ).id
    const child = await f.server.harness.commit(async (tx) => {
      const taskId = await tx.createTask(Owner, null, {
        conversationId: f.source,
        ownership: { kind: 'conversation' },
        background: true,
      })
      const created = await tx.createConversation({ ownership: { kind: 'task', taskId } })
      ;(await tx.doc(Subagents, f.source)).agents[String(created.id)] = {
        conversationId: created.id,
        agent: 'worker',
        background: true,
        reported: [],
      }
      return created.id
    }, context)

    const threads: number[] = []
    for (const source of [f.source, chat, branch, child]) {
      const message = await messageIn(source)
      const thread = await f.open({ at: message }, source)
      expect(f.summary(thread)?.branchOf).toEqual({ conversationId: source, at: message })
      threads.push(thread)
    }
    expect(new Set(threads).size).toBe(4)

    // A thread of a thread would nest without end, and its line would stop naming one thread.
    const message = await messageIn(threads[0])
    expect((await f.action({ at: message }, threads[0])).data.error).toMatch(
      /thread cannot start another thread/,
    )
  })

  it('forks at the last finished answer and posts a send as the thread’s first input', async () => {
    const f = await fixture()
    await f.ask(f.source, 'First question')
    await f.ask(f.source, 'Second question')
    const answer = (await f.entries(f.source)).findLast((entry) => entry.kind === 'pi.assistant')!

    const thread = await f.open({ text: 'A tangent' })
    expect(f.summary(thread)?.branchOf).toEqual({ conversationId: f.source, at: answer.id })
    await (await f.server.harness.conversation(thread, context))!.waitForIdle(context)

    const own = (await f.entries(thread)).filter((entry) => entry.conversationId === thread)
    const first = own.find((entry) => entry.kind === 'pi.user')
    expect(textOf(first?.model?.[0]?.content)).toBe('A tangent')
    expect(first?.model?.[0]?.content).toBe('A tangent')
    // The thread knows where it is before the user's words.
    const reminder = own.findIndex((entry) => entry.kind === 'conversations.identity')
    expect(textOf(own[reminder]?.model?.[0]?.content)).toContain(`You are in a thread (#${thread})`)
    expect(own.findIndex((entry) => entry.kind === 'pi.user')).toBeGreaterThan(reminder)
    // The input is admitted once, under its own request id, so a retry never posts it twice.
    const admitted = await f.server.harness.commit(
      (tx) => tx.submissionByRequest(thread, `threads:start:${thread}`),
      context,
    )
    expect(admitted).toMatchObject({ type: 'input', status: 'done' })
    // It inherits the source's history up to the fork point and starts its own from there.
    expect(own.some((entry) => entry.id === answer.id)).toBe(false)
  })

  it('forks at the newest complete message before a parked question when there is no finished answer', async () => {
    const f = await fixture()
    const running = await f.park(f.source, 'Which path?')
    const before = await f.entries(f.source)
    const parked = before.at(-1)!
    expect(parked.kind).toBe('pi.assistant')
    expect(JSON.stringify(parked.model)).toContain('"name":"ask_user"')
    const called = before.findLast(
      (entry) =>
        entry.id < parked.id &&
        entry.kind === 'pi.assistant' &&
        JSON.stringify(entry.model).includes('"type":"toolCall"'),
    )!
    const result = before.find((entry) => entry.id > called.id && entry.kind === 'pi.tool-result')!

    const started = await f.action({ text: 'A tangent' })
    expect(started.data.error).toBeUndefined()
    const thread = started.data.result.id as ConversationId
    expect(f.summary(thread)?.branchOf).toEqual({ conversationId: f.source, at: result.id })
    await (await f.server.harness.conversation(thread, context))!.waitForIdle(context)
    const own = (await f.entries(thread)).filter((entry) => entry.conversationId === thread)
    expect(textOf(own.find((entry) => entry.kind === 'pi.user')?.model?.[0]?.content)).toBe(
      'A tangent',
    )
    // The source keeps its whole transcript, with the parked call still last and the card still open.
    const after = await f.entries(f.source)
    expect(after.map((entry) => entry.id)).toEqual(before.map((entry) => entry.id))
    expect(after.at(-1)?.id).toBe(parked.id)
    expect((await f.parkedCard(f.source))?.state).toBe('delivered')
    await (await f.server.harness.conversation(f.source, context))!.abort(context)
    await running.wait(context)
  })

  it('keeps forking at the newest finished answer when a complete message and a parked card follow it', async () => {
    const f = await fixture()
    await f.ask(f.source, 'First question')
    const answer = (await f.entries(f.source)).findLast((entry) => entry.kind === 'pi.assistant')!
    const running = await f.park(f.source, 'Which path?')

    const thread = await f.open({ text: 'A tangent' })
    expect(f.summary(thread)?.branchOf).toEqual({ conversationId: f.source, at: answer.id })
    await (await f.server.harness.conversation(thread, context))!.waitForIdle(context)
    await (await f.server.harness.conversation(f.source, context))!.abort(context)
    await running.wait(context)
  })

  it('finds a complete message in an older scan page when there is no finished answer', async () => {
    const f = await fixture()
    const chat = (
      await f.server.harness.commit(
        (tx) => tx.createConversation({ ownership: { kind: 'ownerless' } }),
        context,
      )
    ).id
    const at = await f.server.harness.commit(async (tx) => {
      const message = await tx.appendEntry(chat, {
        kind: 'pi.user',
        model: [{ role: 'user', content: 'Start here', timestamp: Date.now() }],
      })
      for (let index = 0; index < 105; index++)
        await tx.appendEntry(chat, { kind: 'threads-test.filler' })
      return message.id
    }, context)

    const thread = await f.open({ text: 'A tangent' }, chat)
    expect(f.summary(thread)?.branchOf).toEqual({ conversationId: chat, at })
    await (await f.server.harness.conversation(thread, context))!.waitForIdle(context)
  })

  it('refuses a branch with only inherited messages as having no finished turn', async () => {
    const f = await fixture()
    const parent = (
      await f.server.harness.commit(
        (tx) => tx.createConversation({ ownership: { kind: 'ownerless' } }),
        context,
      )
    ).id
    const at = (
      await f.server.harness.commit(
        (tx) =>
          tx.appendEntry(parent, {
            kind: 'pi.user',
            model: [{ role: 'user', content: 'Parent message', timestamp: Date.now() }],
          }),
        context,
      )
    ).id
    const branch = (
      await f.server.harness.commit(
        (tx) => tx.forkConversation(parent, at, { ownership: { kind: 'ownerless' } }),
        context,
      )
    ).id

    expect((await f.action({ text: 'A tangent' }, branch)).data.error).toMatch(/no finished turn/)
  })

  it('refuses a start with nothing to fork at, and an entry that is not a message', async () => {
    const f = await fixture()
    // A conversation with no finished turn has nothing to fork at.
    expect((await f.action({ text: 'A tangent' })).data.error).toMatch(/no finished turn/)

    // A reset is no message: a thread of it would have no line and no action to lead back to it.
    const reset = await f.server.harness.commit(
      (tx) =>
        tx.appendEntry(f.source, {
          kind: 'pi.reset',
          model: [{ role: 'user', content: '/reset', timestamp: Date.now() }],
        }),
      context,
    )
    expect((await f.action({ at: reset.id })).data.error).toMatch(/is not a message/)
    expect((await f.action({ at: 'seven' })).data.error).toMatch(/at to be a message/)
    // An entry of another conversation is no message of this one.
    const elsewhere = (
      await f.server.harness.commit(
        (tx) => tx.createConversation({ ownership: { kind: 'ownerless' } }),
        context,
      )
    ).id
    expect((await f.action({ at: reset.id }, elsewhere)).data.error).toMatch(/is not a message/)
  })

  it('stores resolved images with the text as the thread’s first input', async () => {
    const f = await fixture({ beforeInputProbe: true })
    await f.ask(f.source, 'Where is the parser?')
    const image = f.tiny(0)
    const { id } = await f.invoke({ text: 'Look here' }, [image])
    await (await f.server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
    expect(await f.firstUserContent(id)).toEqual([
      { type: 'text', text: 'Look here' },
      { type: 'image', ...image },
    ])
    const own = (await f.entries(id)).filter((entry) => entry.conversationId === id)
    const probe = own.findIndex((entry) => entry.kind === 'before-input-probe.note')
    expect(probe).toBeGreaterThanOrEqual(0)
    expect(probe).toBeLessThan(own.findIndex((entry) => entry.kind === 'pi.user'))
  })

  it('starts an image-only thread whose first input holds the image blocks and no text block', async () => {
    const f = await fixture()
    await f.ask(f.source, 'Where is the parser?')
    const image = f.tiny(1)
    const { id } = await f.invoke({ text: '' }, [image])
    await (await f.server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
    const content = await f.firstUserContent(id)
    expect(content).toEqual([{ type: 'image', ...image }])
    expect((content as { type: string }[]).some((block) => block.type === 'text')).toBe(false)
  })

  it('starts a thread with resolved images when the fork model is not loaded for limits', async () => {
    const f = await fixture()
    const chat = (
      await f.server.harness.createConversation(
        {
          ownership: { kind: 'ownerless' },
          agent: { model: { provider: 'missing', modelId: 'none' } },
        },
        context,
      )
    ).id as number
    const message = await f.server.harness.commit(
      (tx) =>
        tx.appendEntry(chat as ConversationId, {
          kind: 'pi.user',
          model: [{ role: 'user', content: 'A question', timestamp: Date.now() }],
        }),
      context,
    )
    const image = f.tiny(0)
    const { id } = await f.invoke({ at: message.id, text: 'Look here' }, [image], chat)
    await (await f.server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
    expect(await f.firstUserContent(id)).toEqual([
      { type: 'text', text: 'Look here' },
      { type: 'image', ...image },
    ])
  })

  it('creates no prompt task for a thread started at a message without text or images', async () => {
    const f = await fixture()
    await f.ask(f.source, 'Where is the parser?')
    const answer = (await f.entries(f.source)).findLast((entry) => entry.kind === 'pi.assistant')!
    const thread = await f.open({ at: answer.id })
    expect(await f.promptTasks(thread)).toHaveLength(0)
  })
})

const limits: { name: string; inputLimits: ModelInputLimits; error: string }[] = [
  {
    name: 'maxPerMessage',
    inputLimits: { images: { maxPerMessage: 2 } },
    error: 'faux/faux-1 accepts at most 2 images per message (maxPerMessage)',
  },
  {
    name: 'maxPerRequest',
    inputLimits: { images: { maxPerRequest: 2 } },
    error: 'faux/faux-1 accepts at most 2 images in one request (maxPerRequest)',
  },
  {
    name: 'maxRequestBytes',
    inputLimits: { maxRequestBytes: 100 },
    error: 'faux/faux-1 accepts images up to 100 bytes (maxRequestBytes)',
  },
]
for (const { name, inputLimits, error } of limits)
  it(`refuses a thread start with images over the conversation model ${name} and creates no thread`, async () => {
    const f = await fixture({ inputLimits })
    await f.ask(f.source, 'Where is the parser?')
    const before = await f.conversationCount()
    const images = [f.tiny(0), f.tiny(1), f.tiny(2)]
    await expect(f.invoke({ text: 'Look here' }, images)).rejects.toThrow(error)
    expect(await f.conversationCount()).toBe(before)
  })
