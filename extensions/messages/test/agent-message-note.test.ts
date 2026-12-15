/**
 * Notes through `agent_message {wake: false}`: the tool surface that owns notes, the note it leaves without waking the
 * target, and the options a note refuses. Over the real extension harness.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Message } from '@earendil-works/pi-ai'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import {
  defineExtension,
  defineTask,
  LiveDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterAll, expect, it } from 'vitest'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { Messages } from '../api.ts'

type Server = Awaited<ReturnType<typeof extensionHarness>>
const servers: Server[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/** A harness fixture whose model calls `agent_message` on a `CALL {json}` input and echoes anything else. */
async function launch() {
  const home = await temp('ultimate-agent-message-note-')
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({
      summaryModel: 'unavailable/test',
      extensions: { disable: ['web', 'update'] },
    }),
  )
  const requests: Message[][] = []
  let faux: FauxProviderHandle | undefined
  const respond: FauxResponseFactory = (transcript) => {
    faux!.appendResponses([respond])
    requests.push([...transcript.messages])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text = textOf(last.content)
    if (last.role === 'toolResult') return fauxAssistantMessage('Done')
    if (text.startsWith('CALL '))
      return fauxAssistantMessage([fauxToolCall('agent_message', JSON.parse(text.slice(5)))], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage(`echo ${text}`)
  }
  const server = await extensionHarness(
    { ultimateRoot: resolve('.'), projectRoot, userHome: home, home: join(home, 'state') },
    (prepared) => {
      faux = prepared.faux
      prepared.faux!.setResponses([respond])
    },
  )
  servers.push(server)
  return { server, requests }
}

/** A new top-level conversation of the project's model. */
async function topLevel(server: Server) {
  const { model } = await server.root.agent(context)
  return server.harness.createConversation(
    { ownership: { kind: 'ownerless' }, agent: { model } },
    context,
  )
}

const ask = async (server: Server, id: ConversationId, content: string) =>
  (
    await (await server.harness.conversation(id, context))!.submit(
      { type: 'input', content },
      context,
    )
  ).wait(context)

/** The `agent_message` tool as a run of `conversation` calls it, with a live task for its receipts. */
async function messageTool(server: Server, conversation: ConversationId, callId: string) {
  const release = Promise.withResolvers<void>()
  const hold = defineTask<null, { phase: 'wait' }, null>({
    name: 'agent-message-note.hold',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async (_task, runtime, caller) => {
        await release.promise
        return runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          caller,
        )
      },
    },
    abort: (_task, runtime, caller) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), caller),
  })
  server.host.registry.install(defineExtension({ name: 'agent-message-note.hold', tasks: [hold] }))
  const task = await server.harness.commit(
    (tx) =>
      tx.createTask(hold, null, {
        conversationId: conversation,
        ownership: { kind: 'conversation' },
        background: true,
      }),
    context,
  )
  const memos = new Map<string, unknown>()
  const tool = server.host.registry
    .snapshot()
    .extension('messages')!
    .tools!.find((candidate) => candidate.name === 'agent_message')!
  const api = {
    conversationId: conversation,
    taskId: task,
    callId,
    now: () => Date.now(),
    memo: async (key: string, value?: unknown, caller?: unknown) =>
      caller === undefined ? memos.get(key) : (memos.set(key, value), value),
    commit: (change: Parameters<typeof server.harness.commit>[0]) =>
      server.harness.commit(change, context),
  } as unknown as Parameters<typeof tool.execute>[1]
  return {
    tool,
    api,
    run: (input: unknown) => tool.execute(input, api, context),
    release: () => release.resolve(),
  }
}

it('offers agent_message with wake on messages, compact on conversations, and no note, notify or compact on lineage', async () => {
  const { server } = await launch()
  const snapshot = server.host.registry.snapshot()
  const names = (extension: string) =>
    snapshot.extension(extension)?.tools?.map((tool) => tool.name) ?? []
  expect(names('messages')).toContain('agent_message')
  expect(names('conversations')).toContain('compact')
  expect(names('lineage')).not.toContain('note')
  expect(names('lineage')).not.toContain('notify')
  expect(names('lineage')).not.toContain('compact')
  // The wake parameter is on the tool the model is offered.
  const agent = await server.root.agent(context)
  const offered = [...agent.tools, ...agent.deferred]
  const message = offered.find((tool) => tool.name === 'agent_message')
  expect(message).toBeDefined()
  expect(JSON.stringify(message!.parameters)).toContain('wake')
  expect(offered.map((tool) => tool.name)).toContain('compact')
  expect(offered.map((tool) => tool.name)).not.toContain('note')
  expect(offered.map((tool) => tool.name)).not.toContain('notify')
})

it('leaves a lineage.note in the target with wake: false, starts no run, answers Left a note, and the target reads it with its next input', async () => {
  const { server, requests } = await launch()
  const source = await topLevel(server)
  const target = await topLevel(server)
  await ask(
    server,
    source.id,
    `CALL ${JSON.stringify({ to: `#${target.id}`, text: 'Remember the plan', wake: false })}`,
  )
  const sourceView = await source.context(context)
  const result = sourceView.entries.findLast((entry) => entry.kind === 'pi.tool-result')!
  expect(textOf(result.model?.[0]?.content)).toContain(`Left a note in #${target.id}.`)
  const targetView = await target.context(context)
  const notes = targetView.entries.filter((entry) => entry.kind === 'lineage.note')
  expect(notes).toHaveLength(1)
  expect(notes[0].data).toEqual({ from: source.id, text: 'Remember the plan' })
  expect(notes[0].model?.[0]).toMatchObject({
    role: 'user',
    content: `Note from #${source.id}: Remember the plan`,
  })
  // A note is a write: it starts no run in the target.
  expect((await server.harness.snapshot(LiveDoc, target.id, context))?.run).toBeUndefined()
  // The target's model reads the note with its next input.
  await ask(server, target.id, 'Next step')
  const read = requests.at(-1)!
  expect(read.map((message) => textOf(message.content))).toContain(
    `Note from #${source.id}: Remember the plan`,
  )
  expect(read.map((message) => textOf(message.content))).toContain('Next step')
})

it('refuses reply, steer, re, images and to: user with wake: false and writes nothing', async () => {
  const { server } = await launch()
  const source = await topLevel(server)
  const target = await topLevel(server)
  const targetBefore = (await target.context(context)).entries.length
  const logBefore = JSON.stringify(
    await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context),
  )
  const cases: [string, Record<string, unknown>, RegExp][] = [
    ['reply', { reply: true }, /reply/],
    ['steer', { steer: true }, /steer/],
    ['re', { re: 1 }, /\bre\b/],
    ['images', { images: 'latest' }, /images/],
    ['user', { to: 'user' }, /user/],
  ]
  for (const [name, extra, error] of cases) {
    const call = await messageTool(server, source.id, `call-${name}`)
    try {
      const input = {
        to: `#${target.id}`,
        text: 'A note that should not be written',
        wake: false,
        ...extra,
      }
      await expect(call.run(input)).rejects.toThrow(error)
    } finally {
      call.release()
    }
  }
  expect((await target.context(context)).entries).toHaveLength(targetBefore)
  expect(
    JSON.stringify(await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)),
  ).toBe(logBefore)
})
