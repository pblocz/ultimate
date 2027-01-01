import { subscribeToBranchInput } from '@ultimate/ext/supercoordinator/user-input.ts'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import {
  eventHost,
  temp,
  removeTemp,
  until,
  fauxServer,
  linkDependencies,
} from '@ultimate/test/helpers.ts'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { awaitWithContext } from '@earendil-works/chord/context'
import { fauxAssistantMessage, fauxText, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { compile, obj } from '@earendil-works/pi-schema'
import {
  configure,
  defineExtension,
  defineTask,
  defineTool,
  LiveDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { ConversationId, Task, TaskId, Tx } from '@earendil-works/pi-durable'
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { afterEach, expect, it, vi } from 'vitest'
import { context, prepareHarness } from '@ultimate/server/harness.ts'
import type { OpenHost } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { emit } from '@ultimate/server/events.ts'
import messagesExtension, { actions } from '../server.ts'
import type { FilesService } from '@ultimate/ext/files/api.ts'
import { inspectFile, registerInto } from '@ultimate/ext/files/registry.ts'
import { Handles } from '@ultimate/ext/files/server.ts'
import { messagesWorkflow } from '@ultimate/ext/supercoordinator/server.ts'
import codemode from '@ultimate/ext/codemode/server.ts'
import { subscribeToBranchQuestions } from '@ultimate/ext/supercoordinator/questions.ts'
import { notice } from '@ultimate/ext/supercoordinator/notice.ts'
import { BranchQuestionAsked, BranchQuestionResolved } from '@ultimate/ext/lineage/api.ts'
import { posted } from '@ultimate/ext/lineage/posted.ts'
import { branchTool } from '@ultimate/ext/lineage/branch.ts'
import { concludeTool } from '@ultimate/ext/lineage/conclude.ts'
import pauseExtension, { actions as pauseActions } from '@ultimate/ext/pause/server.ts'
import { Messages, MessagesApi, MessageSent, Started } from '../api.ts'
import { askUserTool } from '../ask-user.ts'
import { checkQuestions } from '../questions.ts'
import { UserInputEvent } from '@ultimate/shared/events.ts'
import type { MessagesPostedService, MessagesService } from '../api.ts'
import { MessagesPosted, MessagesWorkflow } from '../api.ts'
import type { Question } from '../refs.ts'
import { BranchReceipts, forkBranch, startBranch } from '@ultimate/ext/lineage/server.ts'
import type { BranchInput } from '@ultimate/ext/lineage/server.ts'
import type { BranchStart } from '@ultimate/ext/lineage/api.ts'
import { Branch } from '@ultimate/ext/lineage/api.ts'
import { Standing, Subagents } from '@ultimate/ext/subagents/api.ts'
import { Workspaces } from '@ultimate/ext/workspaces/workspaces.ts'
import { concludedIn } from '@ultimate/ext/conversations/server.ts'

const homes: string[] = []
const hosts: OpenHost[] = []
afterEach(async () => {
  for (const host of hosts.splice(0)) await host.close()
  for (const home of homes.splice(0)) await removeTemp(home)
})
const anchor = defineTask<null, { phase: 'done' }, null>({
  name: 'messages-test.anchor',
  version: 1,
  initial: () => ({ phase: 'done' }),
  phases: {
    done: (_task, runtime, caller) =>
      runtime.commit(
        () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
        caller,
      ),
  },
  abort: (_task, runtime, caller) =>
    runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), caller),
})
function gate() {
  let release!: () => void
  return {
    promise: new Promise<void>((done) => {
      release = done
    }),
    release: () => release(),
  }
}
async function fixture(
  replyGate?: ReturnType<typeof gate>,
  sendGate?: {
    gate: ReturnType<typeof gate>
    afterMemo: boolean
    entered: boolean
    /** Wait at the message admission instead of at a tool's memo: the seam a branch's fork leaves before its message. */
    atDispatch?: boolean
    taskId?: TaskId
    /** Only this conversation's calls wait at the gate. */
    conversation?: () => number
  },
  workflow = true,
  subscriber = false,
  withCodemode = false,
) {
  /** Services other extensions implement here, by API name, such as pause's `messages.gate`. */
  const provided = new Map<string, unknown>()
  const home = await temp('ultimate-messages-')
  homes.push(home)
  await mkdir(join(home, 'agents'), { recursive: true })
  await writeFile(
    join(home, 'agents/coordinator.md'),
    await readFile(resolve('extensions/lineage/agents/coordinator.md'), 'utf8'),
  )
  const prepared = await prepareHarness({
    home,
    ultimateRoot: home,
    userHome: home,
    faux: fauxProvider(),
  })
  let opened: OpenHost
  let service!: MessagesService
  const hold = gate()
  let holding = false
  const openers: (() => Promise<void>)[] = []
  const closers: (() => Promise<void>)[] = []
  const events = eventHost(() => opened.harness, 'supercoordinator')
  openers.push(async () => {
    await events.start()
  })
  closers.push(async () => {
    await events.stop()
  })
  const resources = new Map<string, unknown>()
  /** The conversations `conclude` concluded, in call order. */
  const concluded: number[] = []
  const provider = ({ name }: { name: string }) =>
    provided.has(name)
      ? provided.get(name)
      : name === 'subagents'
        ? {
            residents: async () => [{ name: 'scout', description: 'Search' }],
            coordinator: async (ctx: Context, tx?: Tx) => ({
              name: 'ultimate',
              id: tx
                ? (await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate
                : (await opened.harness.snapshot(Standing, ROOT_CONVERSATION_ID, ctx))?.ultimate,
            }),
            // Like the real service: only resident names resolve.
            standing: async (agent: string) => {
              if (agent !== 'scout') throw new Error(`Unknown standing agent @${agent}`)
              return recipient.id
            },
          }
        : name === 'workspaces'
          ? { doc: Workspaces, git: async () => '', get: async () => undefined }
          : name === 'conversations'
            ? {
                concludedIn,
                conclude: async (ids: number[]) => {
                  concluded.push(...ids)
                },
              }
            : name === 'lineage'
              ? {
                  branch: (input: BranchInput, ctx: Context) => forkBranch(host, input, ctx),
                  start: (input: BranchStart, ctx: Context) => startBranch(host, input, ctx),
                }
              : undefined
  const host = {
    ...prepared,
    // The temporary clone has no extensions folder.
    agentFolders: () => [],
    metadata: Metadata,
    emit,
    react: events.react,
    harness: () => opened.harness,
    implement: (api: { name: string }, value: MessagesService) => {
      provided.set(api.name, value)
      if (api.name === 'messages') service = value
    },
    want: provider,
    need: provider,
    onOpen: (callback: () => Promise<void>) => openers.push(callback),
    onReady: () => {},
    onClose: (cleanup: () => Promise<void>) => closers.push(cleanup),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: () => {},
    notice: (message: string) => {
      throw new Error(message)
    },
    conversations: () => [],
    doc: (_kind: string) => undefined,
  } as unknown as ExtensionHost
  let backend = messagesExtension(host)
  // The facts about each posted message come from lineage in the app; a system card reaches nobody.
  provided.set(MessagesPosted.name, {
    posted: (...args: Parameters<MessagesPostedService['posted']>) => posted(host, ...args),
  })
  if (sendGate?.atDispatch) {
    const real = service
    // A branch's fork commits before its message: a pause here is the crash the replay tests of this file check.
    provided.set(MessagesApi.name, {
      ...real,
      dispatch: async (...args: Parameters<MessagesService['dispatch']>) => {
        sendGate.taskId = args[3]?.taskId
        sendGate.entered = true
        await awaitWithContext(sendGate.gate.promise, args[2])
        return real.dispatch(...args)
      },
    })
  }
  if (workflow) host.implement(MessagesWorkflow, messagesWorkflow(host))
  if (subscriber) {
    subscribeToBranchQuestions(host)
    prepared.registry.install(
      defineExtension({
        name: 'supercoordinator',
        tasks: [notice(host), subscribeToBranchInput(host)],
      }),
    )
  }
  const gateTools = (extension: typeof backend): typeof backend => {
    // The coding workflow provides no tool: the branch tools come from lineage.
    if (!sendGate || !extension.tools) return extension
    return {
      ...extension,
      tools: extension.tools.map((tool) => ({
        ...tool,
        execute: (...[input, api, ctx]: Parameters<typeof tool.execute>) =>
          tool.execute(
            input,
            {
              ...api,
              memo: async (name: string, value: JsonValue | Context, memoContext?: Context) => {
                if (memoContext === undefined) return api.memo(name, value as Context)
                if (sendGate.conversation && sendGate.conversation() !== api.conversationId)
                  return api.memo(name, value as JsonValue, memoContext)
                sendGate.taskId = api.taskId
                if (!sendGate.afterMemo) {
                  sendGate.entered = true
                  await awaitWithContext(sendGate.gate.promise, memoContext)
                }
                const result = await api.memo(name, value as JsonValue, memoContext)
                if (sendGate.afterMemo) {
                  sendGate.entered = true
                  await awaitWithContext(sendGate.gate.promise, memoContext)
                }
                return result
              },
            },
            ctx,
          ),
      })),
    }
  }
  backend = gateTools(backend)
  if (withCodemode) prepared.registry.install(codemode(host))
  // The two tools a branch needs come from lineage: `branch` starts one, `conclude` ends it. Its service is the stub
  // above, so these files check the messages beside a branch, not the branch start.
  prepared.registry.install(
    defineExtension({
      name: 'lineage',
      tools: [branchTool(host), concludeTool(host)],
    }),
  )
  prepared.registry.install(
    replyGate
      ? {
          ...backend,
          tasks: backend.tasks!.map((t) => {
            const task = t as unknown as Task<JsonValue, { phase: string }, JsonValue, object>
            return {
              definition: {
                ...task.definition,
                phases: {
                  ...task.definition.phases,
                  reply: async (...args: Parameters<typeof task.definition.phases.reply>) => {
                    await awaitWithContext(replyGate.promise, args[2])
                    await task.definition.phases.reply(...args)
                  },
                },
              },
            }
          }),
        }
      : backend,
  )
  prepared.registry.install(
    defineExtension({
      name: 'test-hold',
      tasks: [anchor],
      tools: [
        defineTool({
          name: 'hold',
          description: 'Hold the current run',
          parameters: obj({}),
          // Waiting has no side effects; replay simply waits on the same test gate.
          replay: 'safe',
          async execute(_input, _api, ctx) {
            holding = true
            await awaitWithContext(hold.promise, ctx)
            return { output: [{ type: 'text', text: 'released' }] }
          },
        }),
      ],
    }),
  )
  const observed: string[] = []
  const transcripts: string[] = []
  const route: FauxResponseFactory = (transcript) => {
    prepared.faux!.appendResponses([route])
    transcripts.push(JSON.stringify(transcript.messages))
    const last = transcript.messages.findLast((m) => m.role !== 'system')!
    const text =
      typeof last.content === 'string'
        ? last.content
        : last.content.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('')
    observed.push(text)
    const command = text.startsWith('Message from') ? text.split('\n')[1] : text
    if (last.role === 'user' && command.startsWith('BRANCH '))
      return fauxAssistantMessage([fauxToolCall('branch', JSON.parse(command.slice(7)))], {
        stopReason: 'toolUse',
      })
    if (last.role === 'user' && command.startsWith('CONCLUDE '))
      return fauxAssistantMessage([fauxToolCall('conclude', JSON.parse(command.slice(9)))], {
        stopReason: 'toolUse',
      })
    // `ask_user`: the call parks for the answer instead of ending the run. `PARKED 600 Which path?` asks for a
    // ten-minute wait; a bare `PARKED Which path?` takes the default.
    if (last.role === 'user' && command.startsWith('PARKED ')) {
      const rest = command.slice(7)
      const [, seconds, question] = /^(\d+) (.*)$/.exec(rest) ?? []
      return fauxAssistantMessage(
        [
          fauxToolCall('ask_user', {
            text: question ?? rest,
            questions: [{ text: question ?? rest, kind: 'text' }],
            ...(seconds === undefined ? {} : { timeout: Number(seconds) }),
          }),
        ],
        { stopReason: 'toolUse' },
      )
    }
    // `ask_user` with `wait: false`: the call returns at once and the answer arrives later as an input.
    if (last.role === 'user' && command.startsWith('NOWAIT ')) {
      const question = command.slice(7)
      return fauxAssistantMessage(
        [
          fauxToolCall('ask_user', {
            text: question,
            questions: [{ text: question, kind: 'text' }],
            wait: false,
          }),
        ],
        { stopReason: 'toolUse' },
      )
    }
    if (last.role === 'user' && command.startsWith('REPLIES ')) {
      return fauxAssistantMessage(
        JSON.parse(command.slice(8)).map((args: Parameters<typeof fauxToolCall>[1]) =>
          fauxToolCall('agent_message', args),
        ),
        { stopReason: 'toolUse' },
      )
    }
    if (last.role === 'user' && command.startsWith('SEND ')) {
      const { to, reply, questions, ...args } = JSON.parse(command.slice(5))
      const call =
        to !== 'user'
          ? fauxToolCall('agent_message', {
              to: String(to).replace(/^(?=\d)/, '#'),
              reply,
              ...args,
            })
          : reply === false
            ? fauxToolCall('report_user', args)
            : fauxToolCall('ask_user', {
                ...args,
                questions: questions ?? [{ text: args.text, kind: 'text' }],
              })
      return fauxAssistantMessage([call], { stopReason: 'toolUse' })
    }
    if (last.role === 'user' && (text === 'HOLD' || text.includes('\nHOLD')))
      return fauxAssistantMessage([fauxToolCall('hold', {})], { stopReason: 'toolUse' })
    if (last.role === 'user' && text.startsWith('Message from') && text.includes('NOANSWER'))
      return fauxAssistantMessage([])
    return fauxAssistantMessage([fauxText(last.role === 'toolResult' ? 'Done' : `Answer: ${text}`)])
  }
  prepared.faux!.setResponses([route])
  const open = async () => {
    opened = await prepared.open()
    const current = opened
    const close = current.close.bind(current)
    current.close = async () => {
      hosts.splice(hosts.indexOf(current), 1)
      for (const cleanup of closers) await cleanup()
      await close()
    }
    hosts.push(opened)
    for (const opener of openers) await opener()
    return opened
  }
  await open()
  const recipient = await opened!.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const agent = await opened!.root.agent(context)
  await opened!.harness.commit(
    (tx) => configure(tx, recipient.id, { model: agent.model, tools: agent.tools }),
    context,
  )
  await opened!.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = ROOT_CONVERSATION_ID
  }, context)
  const log = () => opened.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
  const action = () => ({ host, signal: new AbortController().signal }) as ActionContext
  const send = async (to: string, text = 'Hello', extra = {}) => {
    await (
      await opened.root.submit(
        { type: 'input', content: `SEND ${JSON.stringify({ to, text, ...extra })}` },
        context,
      )
    ).wait(context)
  }
  /**
   * Post a question card from `from` through the Messages service, as another extension does: no call waits on it, so
   * the user's answer is an input. The `ask_user` tool's own parking path is `PARKED` in the faux route.
   */
  const ask = async (
    from: number,
    text: string,
    extra: { reply?: boolean; images?: 'latest'; questions?: Question[] } = {},
  ) =>
    service.dispatch(
      from,
      {
        to: 'user',
        text,
        reply: extra.reply ?? true,
        ...(extra.reply === false
          ? {}
          : { questions: extra.questions ?? [{ text, kind: 'text' as const }] }),
        ...(extra.images === undefined ? {} : { images: extra.images }),
      },
      context,
    )
  return {
    host,
    faux: prepared.faux!,
    provided,
    concluded,
    events,
    get opened() {
      return opened
    },
    recipient,
    send,
    ask,
    log,
    action,
    service: () => service,
    open,
    hold,
    holding: () => holding,
    observed,
    transcripts,
  }
}
/** The `Files` service over the real registry functions, bound to the commit's transaction. */
function filesStub(roots: { userHome: string; projectRoot: string }): FilesService {
  return {
    async register() {
      throw new Error('register is not used by messages')
    },
    async registerIn(tx, path, options) {
      const prepared = await inspectFile(path, options.kind, roots)
      return registerInto(await tx.doc(Handles, ROOT_CONVERSATION_ID), prepared, options)
    },
    async open() {
      return undefined
    },
  }
}

/** The `send` records committed for the messages' files, on conversation 1. */
const handlesOf = async (f: Awaited<ReturnType<typeof fixture>>) =>
  (await f.opened.harness.snapshot(Handles, ROOT_CONVERSATION_ID, context)) ?? {}

/** The last tool result entry of the root conversation and its tool result message. */
async function lastResult(f: Awaited<ReturnType<typeof fixture>>) {
  const entry = (await f.opened.root.context(context)).entries.findLast(
    (candidate) => candidate.kind === 'pi.tool-result',
  )!
  return {
    entry,
    model: entry.model?.[0] as {
      content: ({ type: 'text'; text: string } | { type: 'image' })[]
      details?: { files?: unknown }
      isError?: boolean
    },
  }
}

async function replies(f: Awaited<ReturnType<typeof fixture>>) {
  const view = await f.opened.root.context(context)
  const entries = view.entries.filter((e) => e.kind === 'board.reply')
  return entries
}
it('wakes an idle recipient, keeps its final answer local and delivers an explicit reply', async () => {
  const f = await fixture()
  await f.send(`#${f.recipient.id}`)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.recipient.waitForIdle(context)
  expect(f.observed).toContain(
    'Message from #1 (@ultimate):\nHello\n#1 (@ultimate) expects a reply to message 1. Answer with `agent_message {re: 1}`.',
  )
  expect(await replies(f)).toHaveLength(0)
  expect((await f.log())!.messages).toHaveLength(1)
  await (
    await f.recipient.submit(
      {
        type: 'input',
        content: 'SEND ' + JSON.stringify({ to: '#1', text: 'Here is my reply', re: 1 }),
      },
      context,
    )
  ).wait(context)
  await until(async () => (await f.log())!.messages[1]?.state === 'delivered')
  expect((await f.log())!.messages.map((m) => [m.from, m.to, m.state])).toEqual([
    [1, f.recipient.id, 'answered'],
    [f.recipient.id, 1, 'delivered'],
  ])
  await f.send(String(f.recipient.id), 'One way', { reply: false })
  await until(async () => (await f.log())!.messages.at(-1)?.state === 'delivered')
  await f.recipient.waitForIdle(context)
  expect(await replies(f)).toHaveLength(1)
  expect(f.observed.some((t) => t.includes('One way'))).toBe(true)
  // Each post is one event, without its text; the reply is no post. #1 is @ultimate, which steers by default.
  const sent = await eventHost(() => f.opened.harness, 'test').eventLog.recent({
    events: [MessageSent],
  })
  const [first, , oneWay] = (await f.log())!.messages
  expect(sent.map((event) => event.data)).toEqual([
    { message: oneWay.id, from: 1, to: f.recipient.id, reply: false, steer: true },
    { message: first.id, from: 1, to: f.recipient.id, reply: true, steer: true },
  ])
  expect(JSON.stringify(sent)).not.toContain('One way')
})
it('keeps a one-way input answer in the recipient', async () => {
  const f = await fixture()
  await f.send(String(f.recipient.id), 'One-way update', { reply: false })
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.recipient.waitForIdle(context)
  expect(f.observed).toContain('Message from #1 (@ultimate):\nOne-way update')
  const log = (await f.log())!
  expect(log.messages).toHaveLength(1)
  expect(log.messages[0]).toMatchObject({ state: 'delivered', reply: false })
  const view = await f.recipient.context(context)
  expect(view.entries.at(-1)?.kind).toBe('pi.assistant')
  expect(await replies(f)).toHaveLength(0)
})
/** Take `agent_message` from `@scout`, as a resident or persona whose `tools` list leaves it out. */
async function withoutMessageTool(f: Awaited<ReturnType<typeof fixture>>) {
  const agent = await f.opened.root.agent(context)
  await f.opened.harness.commit(async (tx) => {
    await configure(tx, f.recipient.id, {
      tools: agent.tools.filter((tool) => tool.name !== 'agent_message'),
    })
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).scout = f.recipient.id
  }, context)
  return `#${f.recipient.id} (@scout) cannot answer messages: it has no agent_message tool. Send with reply: false if you need no answer.`
}
it('refuses a message expecting a reply to a recipient without agent_message and logs nothing', async () => {
  const f = await fixture()
  const error = await withoutMessageTool(f)
  await expect(f.service().dispatch(1, { to: '@scout', text: 'Default' }, context)).rejects.toThrow(
    error,
  )
  await expect(
    f.service().dispatch(1, { to: `#${f.recipient.id}`, text: 'Explicit', reply: true }, context),
  ).rejects.toThrow(error)
  expect((await f.log())?.messages ?? []).toEqual([])
})
it('delivers a reply: false message to a recipient without agent_message', async () => {
  const f = await fixture()
  await withoutMessageTool(f)
  const id = await f.service().dispatch(1, { to: '@scout', text: 'FYI', reply: false }, context)
  await until(async () => (await f.log())!.messages.find((m) => m.id === id)?.state === 'delivered')
  await f.recipient.waitForIdle(context)
  expect((await f.log())!.messages).toMatchObject([{ id, reply: false, state: 'delivered' }])
  expect(f.observed).toContain('Message from #1 (@ultimate):\nFYI')
})
it('keeps reply: true the default for a recipient, branch and subagent that have agent_message', async () => {
  const f = await fixture()
  const plain = await f
    .service()
    .dispatch(1, { to: `#${f.recipient.id}`, text: 'NOANSWER' }, context)
  const b = await branched(f)
  const toBranch = await f.service().dispatch(1, { to: `#${b.id}`, text: 'NOANSWER' }, context)
  const child = await worker(f)
  const toChild = await f
    .service()
    .dispatch(1, { to: `#${child.id}`, text: 'NOANSWER', reply: true }, context)
  const sent = (await f.log())!.messages
  for (const id of [plain, toBranch, toChild])
    expect(sent.find((m) => m.id === id)).toMatchObject({ reply: true })
})
async function worker(f: Awaited<ReturnType<typeof fixture>>) {
  const agent = await f.opened.root.agent(context)
  const childId = await f.opened.harness.commit(async (tx) => {
    const owner = await tx.createTask(anchor, null, {
      ownership: { kind: 'conversation' },
      conversationId: ROOT_CONVERSATION_ID,
      background: true,
    })
    const { id } = await tx.createConversation({ ownership: { kind: 'task', taskId: owner } })
    await configure(tx, id, { model: agent.model, tools: agent.tools })
    ;(await tx.doc(Subagents, ROOT_CONVERSATION_ID)).agents[String(id)] = {
      conversationId: id,
      agent: 'worker',
      background: true,
      reported: [],
    }
    return id
  }, context)
  return (await f.opened.harness.conversation(childId, context))!
}
it('delivers numeric and named messages without a workflow or primary privilege', async () => {
  const f = await fixture(undefined, undefined, false)
  await f.send(`#${f.recipient.id}`)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.send('@scout', 'Named recipient', { reply: false })
  await until(async () => (await f.log())!.messages.at(-1)?.state === 'delivered')
  expect((await f.log())!.messages.at(-1)).toMatchObject({
    to: f.recipient.id,
    text: 'Named recipient',
  })
  const sent = await eventHost(() => f.opened.harness, 'test').eventLog.recent({
    events: [MessageSent],
  })
  expect(sent.every((event) => !event.data.steer)).toBe(true)
})
const userRule = 'Every conversation except a subagent can use ask_user and report_user.'
it.each([true, false])(
  'states who can reach the user in the messages section, with the standing coordinator: %s',
  async (workflow) => {
    const f = await fixture(undefined, undefined, workflow)
    await (await f.recipient.submit({ type: 'input', content: 'Hello' }, context)).wait(context)
    const view = await f.recipient.context(context)
    expect(JSON.stringify(view.entries)).toContain(userRule)
  },
)
/** `ask_user` from conversation `from`: the call parks, the answer resumes it, and the card is returned. */
async function parkedAsk(f: Awaited<ReturnType<typeof fixture>>, from: ConversationId) {
  const conversation = (await f.opened.harness.conversation(from, context))!
  const running = await conversation.submit(
    { type: 'input', content: 'PARKED Which path?' },
    context,
  )
  const card = async () =>
    (await f.log())!.messages.find((m) => m.from === from && m.parked !== undefined)
  await until(async () => (await card()) !== undefined)
  const question = (await card())!
  await f.service().answer(question.id, 'Fast path', context)
  expect((await running.wait(context)).status).toBe('done')
  return question
}
it('lets a conversation report to the user but not settle questions when the workflow is absent', async () => {
  const f = await fixture(undefined, undefined, false)
  await f.service().send(1, { to: 'user', text: 'Update', reply: false }, 'report', context)
  expect((await f.log())!.messages).toMatchObject([{ from: 1, to: 'user', text: 'Update' }])
  await expect(
    actions.settle(
      { messageId: 1, text: 'Not authorized' },
      {
        ...f.action(),
        conversationId: 1,
      },
    ),
  ).rejects.toThrow('The standing coordinator is not available')
  expect((await f.log())!.messages).toHaveLength(1)
})
it('keeps child messages restricted to their parent without a workflow', async () => {
  const f = await fixture(undefined, undefined, false)
  const child = await worker(f)
  await expect(
    f.service().send(
      child.id,
      {
        to: `#${f.recipient.id}`,
        text: 'Not my parent',
        reply: false,
      },
      'wrong-parent',
      context,
    ),
  ).rejects.toThrow('message only #1')
  expect((await f.log())?.messages ?? []).toEqual([])
  await f
    .service()
    .send(child.id, { to: '#1', text: 'Parent update', reply: false }, 'parent', context)
  await until(async () => (await f.log())?.messages.at(-1)?.state === 'delivered')
  const entries = (await f.opened.root.context(context)).entries
  expect(entries.find((entry) => entry.kind === 'board.message')?.data).toMatchObject({
    from: child.id,
    delivery: 'note',
  })
})
it('places an idle parent update as a note without starting a run', async () => {
  const f = await fixture()
  const child = await worker(f)
  await (
    await child.submit(
      { type: 'input', content: 'SEND {"to":"#1","text":"Progress","reply":false}' },
      context,
    )
  ).wait(context)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  const view = await f.opened.root.context(context)
  const note = view.entries.find((e) => e.kind === 'board.message')!
  expect(note.data).toMatchObject({ from: child.id, reply: false, delivery: 'note' })
  expect(note.input).not.toBe(true)
  expect(view.entries.filter((e) => e.id > note.id && e.kind === 'pi.assistant')).toHaveLength(0)
  const page = await f.host.scanSubmissions(
    { conversationId: ROOT_CONVERSATION_ID },
    100,
    undefined,
    context,
  )
  expect(page.items.find((s) => s.requestId === 'board:1')).toMatchObject({ type: 'write' })
  expect((await f.log())!.messages[0].answer).toBeUndefined()
})
it('places a busy parent note at its next boundary for the model to read', async () => {
  const f = await fixture()
  const child = await worker(f)
  await f.opened.root.submit({ type: 'input', content: 'HOLD' }, context)
  await until(f.holding)
  await (
    await child.submit(
      { type: 'input', content: 'SEND {"to":"#1","text":"Busy progress","reply":false}' },
      context,
    )
  ).wait(context)
  await until(async () => (await f.log())!.messages.length === 1)
  const page = await f.host.scanSubmissions(
    { conversationId: ROOT_CONVERSATION_ID },
    100,
    undefined,
    context,
  )
  expect(page.items.find((s) => s.requestId === 'board:1')).toMatchObject({
    type: 'write',
    status: 'queued',
  })
  f.hold.release()
  await f.opened.root.waitForIdle(context)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  expect(f.transcripts.some((t) => t.includes(`Note from #${child.id}:\\nBusy progress`))).toBe(
    true,
  )
})
it('still wakes a parent for a worker question and returns its typed reply', async () => {
  const f = await fixture()
  const child = await worker(f)
  await (
    await child.submit(
      { type: 'input', content: 'SEND {"to":"#1","text":"Question?","reply":true}' },
      context,
    )
  ).wait(context)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.send(`#${child.id}`, 'Yes', { re: 1 })
  await child.waitForIdle(context)
  const parentView = await f.opened.root.context(context)
  expect(parentView.entries.find((e) => e.kind === 'board.message')?.data).toMatchObject({
    reply: true,
    delivery: 'followUp',
  })
  await until(async () => {
    const current = await child.context(context)
    const replied = current.entries.some((e) => e.kind === 'board.reply')
    return replied
  })
  const view = await child.context(context)
  expect(view.entries.find((e) => e.kind === 'board.reply')?.data).toMatchObject({
    from: 1,
    re: 1,
  })
})
/** The recipient's tool results, as text. */
async function toolResults(f: Awaited<ReturnType<typeof fixture>>) {
  const view = await f.recipient.context(context)
  const results = view.entries
    .filter((e) => e.kind === 'pi.tool-result')
    .map((e) => JSON.stringify(e.model))
  return results
}
it('delivers an explicit answer with images and continues the turn', async () => {
  const f = await fixture()
  const command = 'SEND ' + JSON.stringify({ to: '#1', text: 'Ready', re: 1, images: 'latest' })
  await submitWithImages(
    f,
    'SEND ' + JSON.stringify({ to: '@scout', text: command, images: 'latest' }),
    2,
  )
  await until(async () => (await replies(f)).length === 1)
  await f.recipient.waitForIdle(context)
  await f.opened.root.waitForIdle(context)
  const [asked, answer] = (await f.log())!.messages
  expect((await f.log())!.messages).toHaveLength(2)
  expect(asked).toMatchObject({ from: 1, to: f.recipient.id, state: 'answered' })
  expect(answer).toMatchObject({
    from: f.recipient.id,
    to: 1,
    text: 'Ready',
    re: asked.id,
    reply: false,
    state: 'delivered',
    images: { count: 2 },
  })
  const [reply] = await replies(f)
  expect(reply.data).toMatchObject({ id: answer.id, re: asked.id, text: 'Ready', images: 2 })
  expect(imagesIn(reply)).toEqual([png(0), png(1)])
  expect((await toolResults(f)).at(-1)).toContain(`Sent as your answer to message ${asked.id}.`)
  const view = await f.recipient.context(context)
  expect(view.entries.at(-1)?.kind).toBe('pi.assistant')
  expect(f.observed.filter((t) => t.startsWith('Reply from'))).toHaveLength(1)
})
it("turns @ultimate's message to the user it owes an answer into that answer", async () => {
  const f = await fixture()
  const owe = (text: string) =>
    f.opened.harness.commit(async (tx) => {
      const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
      log.messages.push({
        id: log.next++,
        from: 'user',
        to: 1,
        text,
        at: 0,
        reply: true,
        state: 'delivered',
      })
    }, context)
  await owe('Q')
  await f.send('user', 'Report', { reply: false })
  const [first, report] = (await f.log())!.messages
  expect(first.state).toBe('answered')
  expect(report).toMatchObject({ to: 'user', re: first.id, text: 'Report', state: 'delivered' })
  const ended = await f.opened.root.context(context)
  expect(ended.entries.at(-1)?.kind).toBe('pi.tool-result')
  // With questions it is the answer too, and stays open itself.
  await owe('Q2')
  await f.service().dispatch(
    1,
    {
      to: 'user',
      text: 'Next',
      reply: true,
      questions: [{ text: 'Ready?', kind: 'confirm' }],
    },
    context,
  )
  const [, , second, next] = (await f.log())!.messages
  expect(second.state).toBe('answered')
  expect(next).toMatchObject({ to: 'user', re: second.id, reply: true, state: 'delivered' })
  expect(next.questions).toHaveLength(1)
  // Posting the question starts no run: the card stands open.
  const view = await f.opened.root.context(context)
  expect(view.entries.at(-1)?.kind).toBe('pi.tool-result')
  expect((await f.log())!.messages.at(-1)?.id).toBe(next.id)
})
// omarchy-config #42: the user's card reply was still queued behind the run, and the questions were refused.
it("never lets the user's queued reply block @ultimate's message to them", async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
    log.messages.push({
      id: log.next++,
      from: 'user',
      to: 1,
      text: '1a',
      at: 0,
      reply: true,
      state: 'sent',
    })
  }, context)
  await f.service().dispatch(
    1,
    {
      to: 'user',
      text: 'Assessment',
      reply: true,
      questions: [{ text: 'Go?', kind: 'confirm' }],
    },
    context,
  )
  const [queued, assessment] = (await f.log())!.messages
  expect(queued.state).toBe('sent')
  expect(assessment).toMatchObject({ to: 'user', reply: true, state: 'delivered' })
  expect(assessment.re).toBeUndefined()
  expect(assessment.questions).toHaveLength(1)
})
it.each([false, true])('replays an explicit answer once (afterMemo: %s)', async (afterMemo) => {
  const sendGate = { gate: gate(), afterMemo, entered: false, conversation: () => 0 }
  const f = await fixture(undefined, sendGate)
  sendGate.conversation = () => f.recipient.id
  await f.opened.root.submit(
    {
      type: 'input',
      content:
        'SEND ' + JSON.stringify({ to: '@scout', text: 'SEND {"to":"#1","text":"Ready","re":1}' }),
    },
    context,
  )
  await until(() => sendGate.entered)
  await f.opened.close()
  await f.open()
  sendGate.gate.release()
  await until(async () => (await replies(f)).length === 1)
  await (await f.opened.harness.conversation(f.recipient.id, context))!.waitForIdle(context)
  await f.opened.root.waitForIdle(context)
  expect((await f.log())!.messages).toMatchObject([
    { id: 1, state: 'answered' },
    { id: 2, re: 1, text: 'Ready', state: 'delivered' },
  ])
  expect((await f.log())!.next).toBe(3)
  expect(await replies(f)).toHaveLength(1)
})
it('sends a new question without re even when the recipient is owed a reply', async () => {
  const f = await fixture()
  await f.send('@scout', 'SEND {"to":"#1","text":"New question"}')
  await until(async () => (await f.log())!.messages[1]?.state === 'delivered')
  const messages = (await f.log())!.messages
  expect(messages).toMatchObject([
    { from: 1, to: f.recipient.id, state: 'delivered' },
    { from: f.recipient.id, to: 1, text: 'New question', reply: true, state: 'delivered' },
  ])
  expect(messages[1].re).toBeUndefined()
  expect(await replies(f)).toHaveLength(0)
})
it('lists only delivered agent messages still owed before the next input', async () => {
  const f = await fixture()
  const send = (text: string, reply = true) =>
    f.service().dispatch(f.recipient.id, { to: '#1', text, reply }, context)
  const answered = await send('Already answered')
  const open = await send('Still waiting?')
  await send('No reply requested', false)
  await until(async () => (await f.log())!.messages.every((m) => m.state === 'delivered'))
  await f.service().dispatch(1, { to: `#${f.recipient.id}`, re: answered, text: 'Done' }, context)
  await (
    await f.opened.root.submit({ type: 'input', content: 'New user input' }, context)
  ).wait(context)
  const entries = (await f.opened.root.context(context)).entries
  const input = entries.findLastIndex((e) => e.kind === 'pi.user')
  expect(entries[input - 1]).toMatchObject({
    kind: 'board.open',
    data: { ids: [open] },
    model: [
      { content: expect.stringContaining(`to: '#${f.recipient.id}', re: ${open}: Still waiting?`) },
    ],
  })
})
it('answers two agents in one run and continues after both calls', async () => {
  const f = await fixture()
  const child = await worker(f)
  await f.service().dispatch(f.recipient.id, { to: '#1', text: 'First question' }, context)
  await f.service().dispatch(child.id, { to: '#1', text: 'Second question' }, context)
  await until(async () => (await f.log())!.messages.every((m) => m.state === 'delivered'))
  await (
    await f.opened.root.submit(
      {
        type: 'input',
        content:
          'REPLIES ' +
          JSON.stringify([
            { to: `#${f.recipient.id}`, text: 'First answer', re: 1 },
            { to: `#${child.id}`, text: 'Second answer', re: 2 },
          ]),
      },
      context,
    )
  ).wait(context)
  await until(
    async () =>
      (await f.log())!.messages.filter((m) => m.re && m.state === 'delivered').length === 2,
  )
  expect((await f.log())!.messages.slice(0, 2).map((m) => m.state)).toEqual([
    'answered',
    'answered',
  ])
  for (const recipient of [f.recipient, child])
    expect(
      (await recipient.context(context)).entries.filter((e) => e.kind === 'board.reply' && e.input),
    ).toHaveLength(1)
  expect((await f.opened.root.context(context)).entries.at(-1)?.kind).toBe('pi.assistant')
})
it('rejects re unless it names an open message from the addressed conversation', async () => {
  const f = await fixture()
  await f.send('@scout', 'One way', { reply: false })
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await (
    await f.recipient.submit(
      { type: 'input', content: 'SEND {"to":"#1","text":"Oops","re":1}' },
      context,
    )
  ).wait(context)
  expect((await toolResults(f)).at(-1)).toContain(
    'Message 1 is not an open message from #1 (@ultimate) to you',
  )
  await expect(
    f.service().dispatch(1, { to: '@scout', text: 'Wrong direction', re: 1 }, context),
  ).rejects.toThrow('not an open message')
  expect((await f.log())!.messages).toHaveLength(1)
})
it('defaults a parent follow-up to one-way and keeps an explicit question open until the child replies', async () => {
  const f = await fixture()
  const child = await worker(f)
  await f.send(`#${child.id}`, 'Follow-up')
  await f.send(`#${child.id}`, 'Status?', { reply: true })
  await until(
    async () =>
      (await f.log())!.messages.length === 2 &&
      (await f.log())!.messages.every((m) => m.state === 'delivered'),
  )
  await child.waitForIdle(context)
  expect((await f.log())!.messages.map((m) => [m.reply, m.state])).toEqual([
    [false, 'delivered'],
    [true, 'delivered'],
  ])
  await (
    await child.submit(
      { type: 'input', content: 'SEND {"to":"#1","text":"Ready","re":2}' },
      context,
    )
  ).wait(context)
  await until(async () => (await replies(f)).length === 1)
  expect((await f.log())!.messages[1].state).toBe('answered')
})
it('allows one-way updates to the sender while answering', async () => {
  const f = await fixture()
  await f.send('@scout', 'SEND ' + JSON.stringify({ to: '#1', text: 'Progress', reply: false }))
  await until(async () => (await f.log())!.messages[1]?.state === 'delivered')
  expect((await f.log())!.messages).toMatchObject([
    { from: 1, to: f.recipient.id, state: 'delivered' },
    { from: f.recipient.id, to: 1, text: 'Progress', reply: false, state: 'delivered' },
  ])
})
it('lets an ordinary chat report to the user', async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Metadata, f.recipient.id)).label = 'chat'
  }, context)
  const content = 'SEND ' + JSON.stringify({ to: 'user', text: 'Update', reply: false })
  await (await f.recipient.submit({ type: 'input', content }, context)).wait(context)
  expect((await f.log())!.messages).toMatchObject([
    { from: f.recipient.id, to: 'user', text: 'Update', reply: false, state: 'delivered' },
  ])
})
it('keeps a reply expected after the recipient ends without an answer', async () => {
  const f = await fixture()
  await f.send('@scout', 'NOANSWER')
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.recipient.waitForIdle(context)
  expect((await f.log())!.messages).toMatchObject([{ to: f.recipient.id, state: 'delivered' }])
  expect(await replies(f)).toHaveLength(0)
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).scout = f.recipient.id
  }, context)
  expect(await actions.addresses({}, f.action())).toMatchObject({
    agents: [{ name: 'scout', description: 'Search', id: f.recipient.id }],
  })
})
it('does not send a reply when the recipient run is stopped', async () => {
  const f = await fixture()
  await f.send(`#${f.recipient.id}`, 'HOLD')
  await until(f.holding)
  const run = (await f.opened.harness.snapshot(LiveDoc, f.recipient.id, context))!.run!.taskId
  await f.opened.harness.abortTask(run, context)
  await f.recipient.waitForIdle(context)
  expect((await f.log())!.messages).toHaveLength(1)
  expect(await replies(f)).toHaveLength(0)
})
it('delivers to a retired standing agent by id without refreshing it', async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).retired = f.recipient.id
  }, context)
  await f.send(`#${f.recipient.id}`, 'Still there?', { reply: false })
  await until(async () => (await f.log())!.messages.at(-1)?.state !== 'sent')
  expect((await f.log())!.messages.at(-1)).toMatchObject({
    to: f.recipient.id,
    state: 'delivered',
  })
})
it('answers questions to the user through answer cards or input in the sender conversation', async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = f.recipient.id
  }, context)
  const ask = async (text: string, reply = true) => {
    await f.ask(f.recipient.id, text, { reply })
    return (await f.log())!.messages.at(-1)!
  }
  const state = async (id: number) => (await f.log())!.messages.find((m) => m.id === id)?.state

  // Asking typed into the recipient leaves that question open: only later input answers it.
  const replied = await ask('Which option?')
  expect(replied).toMatchObject({ to: 'user', reply: true, state: 'delivered' })
  await f.service().answer(replied.id, 'Option 1', context)
  await f.opened.harness.waitForIdle(context)
  expect(await state(replied.id)).toBe('answered')

  const report = await ask('Landed', false)
  expect(await state(report.id)).toBe('delivered')

  // Two open questions: answering one leaves the other open, and typing anywhere answers neither.
  const first = await ask('Which command?')
  const second = await ask('Approve the preview?')
  await f.service().answer(first.id, 'Q: Which command?\nA: Both', context, {
    device: 'phone safari',
  })
  await f.opened.harness.waitForIdle(context)
  expect(await state(first.id)).toBe('answered')
  expect(await state(second.id)).toBe('delivered')
  // With two cards open the answer reads as the answer to its own: the asker never has to guess which.
  await until(async () =>
    f.observed.some((t) =>
      t.includes(`Answer to message ${first.id}:\nQ: Which command?\nA: Both`),
    ),
  )
  expect(f.observed.filter((t) => t.includes(`Answer to message ${second.id}`))).toEqual([])
  // Each answer is the user's input to the asker, recorded once with its reply's message and never its text.
  const inputs = await eventHost(() => f.opened.harness, 'test').eventLog.recent({
    events: [UserInputEvent],
  })
  const answer = (await f.log())!.messages.find((m) => m.from === 'user' && m.re === first.id)!
  expect(inputs.map((event) => event.data)).toEqual([
    {
      conversation: f.recipient.id,
      kind: 'answer',
      message: answer.id,
      length: 'Q: Which command?\nA: Both'.length,
      device: 'phone safari',
    },
    {
      conversation: f.recipient.id,
      kind: 'answer',
      message: expect.any(Number),
      length: 'Option 1'.length,
    },
  ])
  expect(JSON.stringify(inputs)).not.toContain('Which command')
  await (await f.recipient.submit({ type: 'input', content: 'Yes' }, context)).wait(context)
  await (await f.opened.root.submit({ type: 'input', content: 'Elsewhere' }, context)).wait(context)
  await f.opened.close()
  await f.open()
  expect(await state(second.id)).toBe('delivered')
})
it('atomically admits only one answer-card reply through the Messages service', async () => {
  const f = await fixture()
  await f.ask(1, 'Keep it running?')
  const id = (await f.log())!.messages.at(-1)!.id
  const results = await Promise.allSettled([
    f.service().answer(id, 'Q: Keep it running?\nA: Yes', context),
    f.service().answer(id, 'Q: Keep it running?\nA: No', context),
  ])
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  expect(
    String(
      (results.find((result) => result.status === 'rejected') as PromiseRejectedResult).reason,
    ),
  ).toContain('These questions are no longer open')
  expect(
    (await f.log())!.messages.filter((message) => message.re === id && message.from === 'user'),
  ).toHaveLength(1)
  expect((await f.log())!.messages.find((message) => message.id === id)?.state).toBe('answered')
})

it('parks ask_user until the answer arrives as its result in the same run', async () => {
  const f = await fixture()
  const text = 'Both paths are available.'
  const questions: Question[] = [
    {
      text: 'Which path?',
      kind: 'choice',
      options: [
        {
          key: 'a',
          label: 'Fast path',
          detail: 'Lower latency',
          recommended: true,
          preview: '`fast()`',
        },
        { key: 'b', label: 'Safe path' },
      ],
    },
  ]
  const running = await f.opened.root.submit(
    { type: 'input', content: `SEND ${JSON.stringify({ to: 'user', text, questions })}` },
    context,
  )
  await until(async () => (await f.log())!.messages.some((m) => m.parked !== undefined))
  const question = (await f.log())!.messages.find((m) => m.parked !== undefined)!
  // The card commits with its park marker, and the run waits instead of asking the model again.
  expect(question).toMatchObject({ from: 1, to: 'user', state: 'delivered', reply: true, text })
  expect(question.questions).toEqual(questions)
  expect(question.parked!.signalKey).toBe(String(question.id))
  expect(question.parked!.deadline).toBeGreaterThan(question.at)
  expect(f.observed).toHaveLength(1)
  await f.service().answer(question.id, 'a. Which path?: Fast path', context)
  const settled = await running.wait(context)
  expect(settled.status).toBe('done')
  // The answer reached the model as the call's result, without a second input and without a second card.
  expect(f.observed).toHaveLength(2)
  expect(f.observed[1]).toContain('The user answered message ')
  expect(f.observed[1]).toContain('Fast path')
  const log = (await f.log())!
  expect(log.messages.filter((m) => m.parked !== undefined)).toHaveLength(1)
  expect(log.messages.find((m) => m.id === question.id)?.state).toBe('answered')
  const answer = log.messages.find((m) => m.from === 'user' && m.re === question.id)!
  expect(answer).toMatchObject({ state: 'delivered', reply: false })
  expect(answer.entry).toBeUndefined()
  const view = await f.opened.root.context(context)
  expect(view.entries.filter((entry) => entry.kind === 'pi.user')).toHaveLength(1)
  expect(JSON.stringify(view.entries)).toContain('Fast path')
})
it('returns at once for a wait: false ask, whose answer arrives as a later input', async () => {
  const f = await fixture()
  const running = await f.opened.root.submit(
    { type: 'input', content: 'NOWAIT Which path?' },
    context,
  )
  // Nothing holds the run open: its turn ends without the answer.
  expect((await running.wait(context)).status).toBe('done')
  const log = (await f.log())!
  const question = log.messages.find((m) => m.to === 'user')!
  expect(question).toMatchObject({ from: 1, to: 'user', reply: true, state: 'delivered' })
  // The card carries no park marker, so its answer takes the input path instead of resuming a call.
  expect(question.parked).toBeUndefined()
  expect(log.messages.filter((m) => m.to === 'user')).toHaveLength(1)
  // The model continued on the call's result, which names the card and says no answer is no approval.
  expect(f.observed).toHaveLength(2)
  expect(f.observed[1]).toContain(`Asked the user as message ${question.id}, without waiting`)
  expect(f.observed[1]).toContain('an unanswered card is not approval')
  await f.service().answer(question.id, 'Fast path', context)
  await until(() => f.observed.some((text) => text.includes('Answer to message')))
  // The answer reaches the asker as an input naming its card, and posts no second card.
  expect(f.observed.at(-1)).toContain(`Answer to message ${question.id}:`)
  expect(f.observed.at(-1)).toContain('Fast path')
  expect((await f.log())!.messages.filter((m) => m.to === 'user')).toHaveLength(1)
  expect((await f.log())!.messages.find((m) => m.id === question.id)?.state).toBe('answered')
})
it('parks for the timeout the call asked for, marking the card and resuming with the answer', async () => {
  const f = await fixture()
  const running = await f.opened.root.submit(
    { type: 'input', content: 'PARKED 600 Which path?' },
    context,
  )
  await until(async () => (await f.log())!.messages.some((m) => m.parked !== undefined))
  const question = (await f.log())!.messages.find((m) => m.parked !== undefined)!
  // The marker carries the chosen ten minutes, not the default day.
  const waited = question.parked!.deadline - question.at
  expect(waited).toBeGreaterThan(599_000)
  expect(waited).toBeLessThanOrEqual(600_000)
  await f.service().answer(question.id, 'Fast path', context)
  expect((await running.wait(context)).status).toBe('done')
  expect(f.observed).toHaveLength(2)
  expect(f.observed[1]).toContain('Fast path')
})
it("resumes a parked question with its dismissal as the call's result", async () => {
  const f = await fixture()
  const running = await f.opened.root.submit({ type: 'input', content: 'PARKED Scope?' }, context)
  await until(async () => (await f.log())!.messages.some((m) => m.parked !== undefined))
  const question = (await f.log())!.messages.find((m) => m.parked !== undefined)!
  await f.service().dismiss(question.id, context)
  expect((await running.wait(context)).status).toBe('done')
  expect(f.observed).toHaveLength(2)
  expect(f.observed[1]).toContain('dismissed your question')
  const log = (await f.log())!
  expect(log.messages.find((m) => m.id === question.id)?.state).toBe('dismissed')
  // The note reaches the call itself, so no input carries it and none starts a run.
  const note = log.messages.find((m) => m.from === 'user' && m.re === question.id)!
  expect(note.reply).toBe(false)
  expect(note.entry).toBeUndefined()
})
it('falls back to an input for a question whose parked call is gone', async () => {
  const f = await fixture()
  const id = await f.opened.harness.commit(async (tx) => {
    const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
    const message = {
      id: log.next++,
      from: 1,
      to: 'user' as const,
      text: 'Which path?',
      at: Date.now(),
      reply: true,
      state: 'delivered' as const,
      questions: [{ text: 'Which path?', kind: 'text' as const }],
      parked: { task: 999_999 as TaskId, signalKey: '1', deadline: Date.now() + 60_000 },
    }
    log.messages.push(message)
    return message.id
  }, context)
  await f.service().answer(id, 'Fast path', context)
  await until(
    async () =>
      (await f.log())!.messages.find((m) => m.from === 'user' && m.re === id)?.entry !== undefined,
  )
  const log = (await f.log())!
  expect(log.messages.find((m) => m.id === id)?.state).toBe('answered')
  // The call took nothing, so the answer went the way every unmarked question's does: as an input.
  expect(log.messages.find((m) => m.from === 'user' && m.re === id)).toMatchObject({
    reply: true,
  })
})
it('lets a subagent message only the conversation that started it', async () => {
  const f = await fixture()
  const agent = await f.opened.root.agent(context)
  const child = (subagent: boolean) =>
    f.opened.harness.commit(async (tx) => {
      const owner = await tx.createTask(anchor, null, {
        ownership: { kind: 'conversation' },
        conversationId: ROOT_CONVERSATION_ID,
        background: true,
      })
      const { id } = await tx.createConversation({ ownership: { kind: 'task', taskId: owner } })
      await configure(tx, id, { model: agent.model, tools: agent.tools })
      if (subagent)
        (await tx.doc(Subagents, ROOT_CONVERSATION_ID)).agents[String(id)] = {
          conversationId: id,
          agent: 'worker',
          background: true,
          reported: [],
        }
      return id
    }, context)
  const send = async (from: ConversationId, to: string, reply = false) => {
    const conversation = await f.opened.harness.conversation(from, context)
    await (
      await conversation!.submit(
        {
          type: 'input',
          content: 'SEND ' + JSON.stringify({ to, text: `To ${to}`, reply }),
        },
        context,
      )
    ).wait(context)
  }

  const workerId = await child(true)
  const refusal = 'Subagents can message only #1. Your final answer reaches it anyway.'
  // `report_user`, then `ask_user`: each fails with the subagent error and writes nothing to the user.
  await send(workerId, 'user')
  expect(f.observed.at(-1)).toContain(refusal)
  await send(workerId, 'user', true)
  expect(f.observed.at(-1)).toContain(refusal)
  expect((await f.log())?.messages ?? []).toEqual([])
  await send(workerId, `#${f.recipient.id}`)
  await send(workerId, '#1')
  expect(f.observed.filter((text) => text.includes('message only #1'))).toHaveLength(3)
  expect((await f.log())!.messages.map((m) => [m.from, m.to])).toEqual([[workerId, 1]])
  const view = await (await f.opened.harness.conversation(workerId, context))!.context(context)
  expect(JSON.stringify(view.entries)).toContain('Use agent_message only to contact your parent')
  expect(JSON.stringify(view.entries)).not.toContain(userRule)

  // An automation run is owned by a task but is no subagent: it asks the user and waits like any conversation.
  const run = await child(false)
  expect(await parkedAsk(f, run)).toMatchObject({ from: run, to: 'user', reply: true })
})
it('lets a branch with no starter record ask the user', async () => {
  const f = await fixture()
  const b = await branched(f)
  await f.opened.harness.commit(async (tx) => {
    delete (await tx.doc(Started, b.id as ConversationId)).by
  }, context)
  expect(await parkedAsk(f, b.id as ConversationId)).toMatchObject({
    from: b.id,
    to: 'user',
    reply: true,
  })
})
/** A branch the root started, then with no starter record: the lineage `Branch` document alone marks it. */
async function lone(f: Awaited<ReturnType<typeof fixture>>) {
  const b = await branched(f)
  await f.opened.harness.commit(async (tx) => {
    delete (await tx.doc(Started, b.id as ConversationId)).by
  }, context)
  return b
}
it('concludes a branch with no starter, also with text, and tells nobody', async () => {
  const f = await fixture()
  const b = await lone(f)
  const messages = (await f.log())!.messages
  for (const args of [{}, { text: 'The result', wake: true }, { text: 'A note' }])
    await b.later('CONCLUDE ' + JSON.stringify(args))
  const results = (await b.branch.context(context)).entries
    .filter((entry) => entry.kind === 'pi.tool-result')
    .map((entry) => JSON.stringify(entry.model))
  expect(results.filter((result) => result.includes('Branch concluded.'))).toHaveLength(3)
  expect(f.concluded).toEqual([b.id, b.id, b.id])
  // No message and no note: the text has nobody to go to.
  expect((await f.log())!.messages).toEqual(messages)
  const root = JSON.stringify((await f.opened.root.context(context)).entries)
  expect(root).not.toContain('The result')
  expect(root).not.toContain('A note')
})
it('puts a question pointer in @ultimate for a branch with no starter', async () => {
  const f = await fixture(undefined, undefined, true, true)
  const b = await lone(f)
  await f.ask(b.id, 'Which path?')
  const question = (await b.from()).find((message) => message.to === 'user')!
  await until(
    async () =>
      (await f.opened.root.context(context)).entries.filter((e) => e.kind === 'board.asked')
        .length === 1,
  )
  const [asked] = (await f.opened.root.context(context)).entries.filter(
    (e) => e.kind === 'board.asked',
  )
  expect(asked.data).toMatchObject({ message: question.id, from: b.id })
})
it('puts no question pointer in @ultimate for an ordinary chat', async () => {
  const f = await fixture(undefined, undefined, true, true)
  await f.ask(f.recipient.id, 'Ordinary question')
  await until(f.events.settled)
  expect((await f.log())!.messages).toMatchObject([{ from: f.recipient.id, to: 'user' }])
  expect(await f.events.eventLog.recent({ events: [BranchQuestionAsked] })).toEqual([])
  expect((await f.opened.root.context(context)).entries.map((entry) => entry.kind)).not.toContain(
    'board.asked',
  )
})
it('shows a question in the notice to @ultimate without its Markdown marks', async () => {
  const f = await fixture(undefined, undefined, true, true)
  const b = await lone(f)
  await f.ask(b.id, 'Decide this', {
    questions: [
      { ref: '1', text: 'Use the **smaller** change?\n\n- first\n- second', kind: 'confirm' },
    ],
  })
  const notices = async () =>
    (await f.opened.root.context(context)).entries.filter((e) => e.kind === 'board.asked')
  await until(async () => (await notices()).length === 1)
  const [asked] = await notices()
  expect(asked.data).toMatchObject({
    summary: 'asks you 1 question · Use the smaller change? first second',
  })
  expect(JSON.stringify(asked.model)).toContain('questions 1. Use the smaller change? first second')
  expect(JSON.stringify(asked)).not.toContain('**')
})
it('names the starter in the messages section of a branch with one, and nobody without one', async () => {
  const f = await fixture()
  const b = await branched(f)
  const section = async () =>
    JSON.stringify(
      (await b.branch.context(context)).entries.findLast((entry) => entry.kind === 'pi.system'),
    )
  const shared = [
    'Only the user decides: ask the user each decision with ask_user in this conversation.',
    'If the user talks to you here, keep the conversation with the user here.',
  ]
  const finish = 'If you finish without a landing, use conclude to end the branch.'
  await b.later('With a starter')
  const started = await section()
  for (const line of [
    ...shared,
    '#1 started you.',
    "A message from #1 is not the user's decision.",
    'A landing wakes #1 with its card.',
    'use conclude {text, wake: true} to send your result and end the branch.',
  ])
    expect(started).toContain(line)
  expect(started).not.toContain(finish)

  await f.opened.harness.commit(async (tx) => {
    delete (await tx.doc(Started, b.id as ConversationId)).by
  }, context)
  await b.later('Without a starter')
  const alone = await section()
  for (const line of [
    ...shared,
    `${finish} Concluding stops your other work. A later message resumes you.`,
  ])
    expect(alone).toContain(line)
  expect(alone).not.toContain('started you')
  expect(alone).not.toContain('A landing wakes')
})
it('refuses self, unknown ids and unknown names with valid names', async () => {
  const f = await fixture()
  await f.send('999')
  await f.send('@missing')
  expect(f.observed.join('\n')).toContain('Unknown conversation')
  expect(f.observed.join('\n')).toContain('@scout')
  await f.send('#1')
  const view = await f.opened.root.context(context)
  expect(JSON.stringify(view.entries)).toContain('cannot message yourself')
})
it('loads existing version-1 logs with the unused read mark', async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    Object.assign(await tx.doc(Messages, ROOT_CONVERSATION_ID), { readUpTo: 7 })
  }, context)
  await f.opened.close()
  await f.open()
  await f.send('user', 'Still loadable', { reply: false })
  expect((await f.log())!.messages).toMatchObject([{ text: 'Still loadable' }])
})
it('bounds the log and exposes no user posting action', async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
    for (let id = 1; id <= 300; id++)
      log.messages.push({
        id,
        from: 1,
        to: 2,
        text: String(id),
        at: id,
        reply: false,
        state: 'delivered',
      })
    log.next = 301
  }, context)
  await f.send('user', 'The newest', { reply: false })
  expect((await f.log())!.messages).toHaveLength(300)
  expect((await f.log())!.messages[0].id).toBe(2)
  expect((await f.log())!.messages.at(-1)).toMatchObject({ id: 301, text: 'The newest' })
  expect(actions).not.toHaveProperty('post')
  expect(actions).not.toHaveProperty('read')
})
it('queues a busy recipient as follow-up, or steers its current run; @ultimate steers by default', async () => {
  // The fixture's sender, #1, is @ultimate unless the case hands that role to another conversation.
  const cases = [
    { extra: { steer: false }, ultimate: true, steer: false },
    { extra: { steer: true }, ultimate: false, steer: true },
    { extra: {}, ultimate: true, steer: true },
    { extra: {}, ultimate: false, steer: false },
  ]
  for (const { extra, ultimate, steer } of cases) {
    const f = await fixture()
    if (!ultimate)
      await f.opened.harness.commit(async (tx) => {
        ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = 999 as ConversationId
      }, context)
    await f.recipient.submit({ type: 'input', content: 'HOLD' }, context)
    await until(f.holding)
    await f.send(String(f.recipient.id), 'Busy message', extra)
    const page = await f.host.scanSubmissions(
      { conversationId: f.recipient.id },
      100,
      undefined,
      context,
    )
    expect(page.items.find((s) => s.requestId === 'board:1')).toMatchObject({ status: 'queued' })
    expect(f.observed.some((t) => t.startsWith('Message from') && t.includes('Busy message'))).toBe(
      false,
    )
    f.hold.release()
    await until(async () =>
      f.observed.some((t) => t.startsWith('Message from') && t.includes('Busy message')),
    )
    expect(await replies(f)).toHaveLength(0)
    expect(f.observed.some((t) => t.startsWith('Message from') && t.includes('Busy message'))).toBe(
      true,
    )
    const view = await f.recipient.context(context)
    expect(view.entries.find((e) => e.kind === 'board.message')?.data).toMatchObject({
      delivery: steer ? 'steer' : 'followUp',
    })
    const delivered = f.observed.findIndex(
      (t) => t.startsWith('Message from') && t.includes('Busy message'),
    )
    const released = f.observed.indexOf('released')
    expect(steer ? released === -1 : released < delivered).toBe(true)
  }
})
async function codemodeFixture() {
  const home = await temp('ultimate-messages-actions-')
  homes.push(home)
  await mkdir(join(home, 'extensions/messages'), { recursive: true })
  await mkdir(join(home, 'extensions/coding-workflow'), { recursive: true })
  await mkdir(join(home, 'extensions/codemode'), { recursive: true })
  await mkdir(join(home, 'web'))
  await linkDependencies(home)
  await writeFile(
    join(home, 'extensions/messages/server.ts'),
    `export { default, actions, docs, userActions } from ${JSON.stringify(resolve('extensions/messages/server.ts'))}`,
  )
  await writeFile(
    join(home, 'extensions/coding-workflow/server.ts'),
    `export { default } from ${JSON.stringify(resolve('extensions/coding-workflow/server.ts'))}`,
  )
  await writeFile(
    join(home, 'extensions/codemode/server.ts'),
    `export { default, docs } from ${JSON.stringify(resolve('extensions/codemode/server.ts'))}`,
  )
  // Messages needs the core's subagents and workspaces; stand-ins with no standing agents and no worktrees.
  await mkdir(join(home, 'extensions/core-stand-ins'), { recursive: true })
  await writeFile(
    join(home, 'extensions/core-stand-ins/server.ts'),
    `import { ConversationsApi } from ${JSON.stringify(resolve('extensions/conversations/api.ts'))}
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { Standing, SubagentsApi } from ${JSON.stringify(resolve('extensions/subagents/api.ts'))}
import { WorkspacesApi } from ${JSON.stringify(resolve('extensions/workspaces/api.ts'))}
import { Workspaces } from ${JSON.stringify(resolve('extensions/workspaces/workspaces.ts'))}
export default (host) => {
  host.implement(SubagentsApi, {
    residents: async () => [],
    coordinator: async (ctx, tx) => ({
      name: 'ultimate',
      id: tx
        ? (await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate
        : (await host.harness().snapshot(Standing, ROOT_CONVERSATION_ID, ctx))?.ultimate,
    }),
  })
  host.implement(WorkspacesApi, { doc: Workspaces, get: async () => undefined })
  host.implement(ConversationsApi, { concludedIn: async () => new Set() })
  return { name: 'core-stand-ins' }
}
`,
  )
  await writeFile(
    join(home, 'vite.config.ts'),
    "import { defineConfig } from 'vite-plus'; export default defineConfig({ root: 'web', optimizeDeps: { noDiscovery: true } })",
  )
  await writeFile(join(home, 'web/index.html'), '<html>Messages actions</html>')
  return fauxServer({
    home: join(home, 'state'),
    ultimateRoot: home,
    projectRoot: home,
    userHome: home,
    faux: fauxProvider(),
    port: 0,
  })
}
it('has no posting action at the installed codemode boundary', async () => {
  const server = await codemodeFixture()
  try {
    for (const action of ['post']) {
      server.host.faux!.setResponses([
        fauxAssistantMessage(
          [
            fauxToolCall('codemode', {
              code: `return await ultimate.action('messages', '${action}', {to:'user',text:'fake'});`,
            }),
          ],
          { stopReason: 'toolUse' },
        ),
        fauxAssistantMessage('Complete'),
      ])
      await (
        await server.root.submit({ type: 'input', content: 'Try action' }, context)
      ).wait(context)
      const view = await server.root.context(context)
      const result = view.entries.findLast((e) => e.kind === 'pi.tool-result')!
      expect(JSON.stringify(result)).toContain(`Unknown extension action: messages/${action}`)
    }
  } finally {
    await server.vite.watcher.close()
    await server.close()
  }
})
async function codemodeHarness() {
  const f = await fixture(undefined, undefined, true, false, true)
  return { ...f.opened, faux: f.faux }
}
it('refuses ask_user inside a real codemode script before any card is sent', async () => {
  // `ask-user.ts` reads the `/` in Codemode's nested call id: this fails if Codemode changes that id form.
  const server = await codemodeHarness()
  try {
    await server.harness.commit(async (tx) => {
      ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = server.root.id
    }, context)
    server.faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall('codemode', {
            code: `try { await tools.ask_user({text: 'Which?', questions: [{text: 'Which?', kind: 'text'}]}); return 'asked' } catch (error) { return String(error) }`,
          }),
        ],
        { stopReason: 'toolUse' },
      ),
      fauxAssistantMessage('Complete'),
    ])
    await (
      await server.root.submit({ type: 'input', content: 'Ask from a script' }, context)
    ).wait(context)
    const view = await server.root.context(context)
    const result = view.entries.findLast((e) => e.kind === 'pi.tool-result')!
    expect(JSON.stringify(result)).toContain('a Codemode script cannot wait')
    // The refusal names the one flag that works in a script.
    expect(JSON.stringify(result)).toContain('Ask with wait: false')
    const log = await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
    expect(log?.messages ?? []).toHaveLength(0)
  } finally {
    await server.close()
  }
})
it('lets a Codemode script ask with wait: false and continue with its result', async () => {
  const server = await codemodeHarness()
  try {
    await server.harness.commit(async (tx) => {
      ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = server.root.id
    }, context)
    server.faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall('codemode', {
            code: `return await tools.ask_user({text: 'Which?', questions: [{text: 'Which?', kind: 'text'}], wait: false})`,
          }),
        ],
        { stopReason: 'toolUse' },
      ),
      fauxAssistantMessage('Complete'),
    ])
    await (
      await server.root.submit({ type: 'input', content: 'Ask from a script' }, context)
    ).wait(context)
    const log = await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
    const question = log!.messages.find((m) => m.to === 'user')!
    // The card is posted and waits on no call, so the script continued with the result.
    expect(question.parked).toBeUndefined()
    const result = (await server.root.context(context)).entries.findLast(
      (e) => e.kind === 'pi.tool-result',
    )!
    expect(JSON.stringify(result)).toContain(`Asked the user as message ${question.id}`)
  } finally {
    await server.close()
  }
})
it('refuses conclude inside a real Codemode script', async () => {
  const server = await codemodeHarness()
  try {
    const conclude = (await server.root.agent(context)).deferred.find(
      (tool) => tool.name === 'conclude',
    )!
    await server.root.configure({ modelTools: { add: [conclude] } }, context)
    server.faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall('codemode', {
            code: `try { await tools.conclude({text: 'Never sent'}); return 'concluded' } catch (error) { return String(error) }`,
          }),
        ],
        { stopReason: 'toolUse' },
      ),
      fauxAssistantMessage('Complete'),
    ])
    await (
      await server.root.submit({ type: 'input', content: 'Conclude from a script' }, context)
    ).wait(context)
    const result = (await server.root.context(context)).entries.findLast(
      (e) => e.kind === 'pi.tool-result',
    )!
    expect(JSON.stringify(result)).toContain('a Codemode script cannot end the turn')
    expect(
      (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages ?? [],
    ).toHaveLength(0)
  } finally {
    await server.close()
  }
})
it('keeps sequential and parallel message calls distinct within one codemode script', async () => {
  const server = await codemodeHarness()
  try {
    await server.harness.commit(async (tx) => {
      ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = server.root.id
    }, context)
    server.faux.setResponses([
      fauxAssistantMessage(
        [
          fauxToolCall(
            'codemode',
            {
              code: `
          if (Object.hasOwn(tools, 'message')) throw new Error('Unexpected message tool');
          await tools.report_user({text: 'Sequential 1'});
          await tools.report_user({text: 'Sequential 2'});
          await Promise.all([
            tools.report_user({text: 'Parallel 1'}),
            tools.report_user({text: 'Parallel 2'})
          ]);
        `,
            },
            { id: 'script' },
          ),
        ],
        { stopReason: 'toolUse' },
      ),
      fauxAssistantMessage([fauxToolCall('report_user', { text: 'Direct' }, { id: 'm' })], {
        stopReason: 'toolUse',
      }),
      fauxAssistantMessage('Complete'),
    ])
    await (
      await server.root.submit({ type: 'input', content: 'Send four messages' }, context)
    ).wait(context)
    const log = await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
    expect(log?.messages.map((m) => m.text).toSorted()).toEqual([
      'Direct',
      'Parallel 1',
      'Parallel 2',
      'Sequential 1',
      'Sequential 2',
    ])
    expect(new Set(log?.messages.map((m) => m.id)).size).toBe(5)
    // Each message records the call that sent it: the script's nested call, or the direct call's own id.
    expect(log?.messages.slice(0, 2).map((m) => [m.text, m.call])).toEqual([
      ['Sequential 1', 'script/1'],
      ['Sequential 2', 'script/2'],
    ])
    expect(
      log?.messages
        .slice(2, 4)
        .map((m) => m.call)
        .toSorted(),
    ).toEqual(['script/3', 'script/4'])
    expect(log?.messages.at(-1)).toMatchObject({ text: 'Direct', call: 'm', reply: false })
    expect((await server.root.agent(context)).tools.map((tool) => tool.name)).not.toContain(
      'message',
    )
    expect(log?.messages.every((message) => !message.reply)).toBe(true)
    // The script's nested messages could not end the run; the direct message did, before 'Complete'.
    const view = await server.root.context(context)
    expect(view.entries.at(-1)?.kind).toBe('pi.tool-result')
  } finally {
    await server.close()
  }
})
it('replays interrupted sends once, both before and after memoizing the message id', async () => {
  for (const afterMemo of [false, true]) {
    const sendGate = { gate: gate(), afterMemo, entered: false }
    const f = await fixture(undefined, sendGate)
    await f.opened.root.submit(
      { type: 'input', content: 'SEND {"to":"user","text":"One item","reply":false}' },
      context,
    )
    await until(() => sendGate.entered)
    expect((await f.log())!.messages).toHaveLength(1)
    await f.opened.close()
    await f.open()
    sendGate.gate.release()
    await f.opened.root.waitForIdle(context)
    expect((await f.log())!.messages).toMatchObject([{ id: 1, to: 'user', text: 'One item' }])
    expect((await f.log())!.next).toBe(2)
    const view = await f.opened.root.context(context)
    const result = view.entries.findLast((e) => e.kind === 'pi.tool-result')!
    expect(JSON.stringify(result)).toContain('Message 1 sent.')
  }
})
it('sends a report_user with files: refs in the message, a send record for each in its commit, details, and the count in the answer', async () => {
  const f = await fixture()
  const first = join(f.host.projectRoot, 'report.pdf')
  const second = join(f.host.projectRoot, 'logs.zip')
  const firstBytes = '%PDF-1.4\n'
  const secondBytes = 'PK\x03\x04logs'
  await writeFile(first, firstBytes)
  await writeFile(second, secondBytes)
  f.provided.set('files', filesStub({ userHome: f.host.userHome, projectRoot: f.host.projectRoot }))

  await f.send('user', 'Here are the two files', { reply: false, files: [first, second] })

  const [message] = (await f.log())!.messages
  const files = [
    {
      handle: expect.stringMatching(/^[0-9a-f]{32}$/),
      name: 'report.pdf',
      size: Buffer.byteLength(firstBytes),
      mimeType: 'application/pdf',
    },
    {
      handle: expect.stringMatching(/^[0-9a-f]{32}$/),
      name: 'logs.zip',
      size: Buffer.byteLength(secondBytes),
      mimeType: 'application/zip',
    },
  ]
  expect(message).toMatchObject({ to: 'user', reply: false, text: 'Here are the two files', files })
  const handles = await handlesOf(f)
  expect(Object.keys(handles)).toHaveLength(2)
  for (const [index, file] of message.files!.entries()) {
    expect(handles[file.handle]).toMatchObject({
      path: await realpath(index === 0 ? first : second),
      name: file.name,
      size: file.size,
      mimeType: file.mimeType,
      conversation: ROOT_CONVERSATION_ID,
      kind: 'send',
    })
  }
  const result = await lastResult(f)
  expect(result.model.details).toEqual({ files: message.files })
  expect(result.model.content.map((part) => ('text' in part ? part.text : '')).join('')).toContain(
    'Message 1 sent with 2 files.',
  )
})
it('sends one message and one send record for a repeated request id with files', async () => {
  const f = await fixture()
  const path = join(f.host.projectRoot, 'request.txt')
  await writeFile(path, 'once')
  f.provided.set('files', filesStub({ userHome: f.host.userHome, projectRoot: f.host.projectRoot }))
  const input = { to: 'user', text: 'Asked once', reply: false, files: [path] }
  const first = await f.service().dispatch(1, input, context, { requestId: 'request-1' })
  const second = await f.service().dispatch(1, input, context, { requestId: 'request-1' })
  expect(second).toBe(first)
  const log = (await f.log())!.messages
  expect(log).toHaveLength(1)
  expect(log[0]).toMatchObject({ id: first, to: 'user', text: 'Asked once', reply: false })
  expect(log[0].files).toHaveLength(1)
  expect(Object.values(await handlesOf(f))).toMatchObject([
    { conversation: ROOT_CONVERSATION_ID, kind: 'send' },
  ])
  const oneWay = { to: 'user', text: 'One way', reply: false as const }
  const oneWayFirst = await f.service().send(1, oneWay, 'one-way-1', context)
  const oneWaySecond = await f.service().send(1, oneWay, 'one-way-1', context)
  expect(oneWaySecond).toBe(oneWayFirst)
  const withoutTask = await f
    .service()
    .dispatch(1, { to: 'user', text: 'No task' }, context, { callId: 'only-a-call' })
  expect(withoutTask).toBeGreaterThan(oneWayFirst)
  expect((await f.log())!.messages).toHaveLength(3)
})
it('refuses files outside a message from an agent to the user', async () => {
  const f = await fixture()
  const path = join(f.host.projectRoot, 'wrong.txt')
  await writeFile(path, 'x')
  const error = 'files go only in a message from an agent to the user'
  await expect(
    f
      .service()
      .dispatch(
        1,
        { to: `#${f.recipient.id}`, text: 'Not the user', reply: false, files: [path] },
        context,
      ),
  ).rejects.toThrow(error)
  await expect(
    f
      .service()
      .dispatch(
        'user',
        { to: '#1', text: 'Not from an agent', reply: false, files: [path] },
        context,
      ),
  ).rejects.toThrow(error)
  await expect(
    f
      .service()
      .dispatch('user', { to: 'user', text: 'Not either', reply: false, files: [path] }, context),
  ).rejects.toThrow(error)
  expect((await f.log())?.messages ?? []).toEqual([])
})
it("resolves a relative files path against the conversation's folder, not the project root", async () => {
  const f = await fixture()
  const folder = join(f.host.projectRoot, 'worktree')
  const elsewhere = join(f.host.projectRoot, 'elsewhere')
  await mkdir(join(folder, 'out'), { recursive: true })
  await mkdir(elsewhere, { recursive: true })
  const path = join(folder, 'out/demo.txt')
  await writeFile(path, 'demo')
  f.host.conversations = () => [
    { id: 99, cwd: elsewhere, busy: false },
    { id: 1, cwd: folder, busy: false },
  ]
  f.provided.set('files', filesStub({ userHome: f.host.userHome, projectRoot: f.host.projectRoot }))
  await f.send('user', 'Relative file', { reply: false, files: ['out/demo.txt'] })
  const [message] = (await f.log())!.messages
  expect(message.files).toEqual([
    {
      handle: expect.stringMatching(/^[0-9a-f]{32}$/),
      name: 'demo.txt',
      size: 4,
      mimeType: 'text/plain',
    },
  ])
  const [record] = Object.values(await handlesOf(f))
  expect(record.path).toBe(await realpath(path))
})
it('sends a message with an empty files list without registering files', async () => {
  const f = await fixture()
  await f.send('user', 'No files', { reply: false, files: [] })
  const [message] = (await f.log())!.messages
  expect(message).toMatchObject({ to: 'user', text: 'No files', reply: false })
  expect(message.files).toBeUndefined()
  expect(await handlesOf(f)).toEqual({})
})
it('sends an ask_user with a file, keeps its ref in the question, and returns the refs in its details with wait: false and after the answer wakes a parked call', async () => {
  const f = await fixture()
  const first = join(f.host.projectRoot, 'question.txt')
  const second = join(f.host.projectRoot, 'second.txt')
  await writeFile(first, 'which one?')
  await writeFile(second, 'this one')
  f.provided.set('files', filesStub({ userHome: f.host.userHome, projectRoot: f.host.projectRoot }))

  await f.send('user', 'First question', { files: [first], wait: false })
  const waited = (await f.log())!.messages.at(-1)!
  expect(waited).toMatchObject({
    to: 'user',
    text: 'First question',
    files: [
      {
        handle: expect.stringMatching(/^[0-9a-f]{32}$/),
        name: 'question.txt',
        size: Buffer.byteLength('which one?'),
        mimeType: 'text/plain',
      },
    ],
  })
  expect(waited.parked).toBeUndefined()
  expect((await lastResult(f)).model.details).toEqual({ files: waited.files })

  const running = await f.opened.root.submit(
    {
      type: 'input',
      content: 'SEND ' + JSON.stringify({ to: 'user', text: 'Second question', files: [second] }),
    },
    context,
  )
  await until(async () =>
    (await f.log())!.messages.some(
      (message) => message.text === 'Second question' && message.parked !== undefined,
    ),
  )
  const question = (await f.log())!.messages.find((message) => message.text === 'Second question')!
  expect(question.files).toEqual([
    {
      handle: expect.stringMatching(/^[0-9a-f]{32}$/),
      name: 'second.txt',
      size: Buffer.byteLength('this one'),
      mimeType: 'text/plain',
    },
  ])
  await f.service().answer(question.id, 'Yes', context)
  expect((await running.wait(context)).status).toBe('done')
  const resumed = await lastResult(f)
  expect(resumed.model.details).toEqual({ files: question.files })
  expect(resumed.model.content.map((part) => ('text' in part ? part.text : '')).join('')).toContain(
    `The user answered message ${question.id}`,
  )
})
it('fails a report_user whose second file is missing or protected, names the file, and leaves no message or record of the first', async () => {
  const f = await fixture()
  const valid = join(f.host.projectRoot, 'valid.txt')
  const missing = join(f.host.projectRoot, 'missing.txt')
  const guarded = join(f.host.projectRoot, '.env')
  await writeFile(valid, 'ok')
  await writeFile(guarded, 'SECRET=1\n')
  f.provided.set('files', filesStub({ userHome: f.host.userHome, projectRoot: f.host.projectRoot }))

  await f.send('user', 'Missing', { reply: false, files: [valid, missing] })
  const missingResult = await lastResult(f)
  expect(missingResult.model.isError).toBe(true)
  expect(
    missingResult.model.content.map((part) => ('text' in part ? part.text : '')).join(''),
  ).toContain(`files: File not found: ${missing}`)
  expect((await f.log())!.messages).toEqual([])
  expect(await handlesOf(f)).toEqual({})

  await f.send('user', 'Protected', { reply: false, files: [valid, guarded] })
  const guardedResult = await lastResult(f)
  expect(guardedResult.model.isError).toBe(true)
  expect(
    guardedResult.model.content.map((part) => ('text' in part ? part.text : '')).join(''),
  ).toContain(`files: This file is protected: ${guarded}`)
  expect((await f.log())!.messages).toEqual([])
  expect(await handlesOf(f)).toEqual({})
})
it('replays a report_user with files after a crash: one message, one record per file, and the same details', async () => {
  const sendGate = { gate: gate(), afterMemo: false, entered: false }
  const f = await fixture(undefined, sendGate)
  const first = join(f.host.projectRoot, 'one.txt')
  const second = join(f.host.projectRoot, 'two.txt')
  await writeFile(first, 'one')
  await writeFile(second, 'two')
  f.provided.set('files', filesStub({ userHome: f.host.userHome, projectRoot: f.host.projectRoot }))

  await f.opened.root.submit(
    {
      type: 'input',
      content:
        'SEND ' +
        JSON.stringify({ to: 'user', text: 'Both files', reply: false, files: [first, second] }),
    },
    context,
  )
  await until(() => sendGate.entered)
  const before = (await f.log())!.messages
  expect(before).toHaveLength(1)
  const files = before[0].files!
  expect(files).toHaveLength(2)
  expect(Object.keys(await handlesOf(f))).toHaveLength(2)

  await f.opened.close()
  await f.open()
  sendGate.gate.release()
  await f.opened.root.waitForIdle(context)

  expect((await f.log())!.messages).toMatchObject([
    { id: 1, to: 'user', text: 'Both files', files },
  ])
  expect((await f.log())!.next).toBe(2)
  expect(Object.keys(await handlesOf(f))).toHaveLength(2)
  const result = await lastResult(f)
  expect(result.model.details).toEqual({ files })
  expect(result.model.content.map((part) => ('text' in part ? part.text : '')).join('')).toContain(
    'Message 1 sent with 2 files.',
  )
})
it('replays a branch interrupted between its fork and its first message', async () => {
  const pause = {
    gate: gate(),
    afterMemo: false,
    entered: false,
    atDispatch: true,
    taskId: undefined as TaskId | undefined,
  }
  const f = await fixture(undefined, pause)
  const tool = (await f.opened.root.agent(context)).deferred.find(
    (candidate) => candidate.name === 'branch',
  )!
  await f.opened.harness.commit(async (tx) => {
    await configure(tx, f.opened.root.id, { modelTools: { add: [tool] } })
  }, context)
  await f.opened.root.submit(
    {
      type: 'input',
      content: 'BRANCH ' + JSON.stringify({ prompt: 'Explore durably', isolated: false }),
    },
    context,
  )
  await until(() => pause.entered || f.observed.length > 1)
  expect(f.observed).toEqual([expect.stringContaining('BRANCH ')])
  expect(pause.entered).toBe(true)
  const branches = async () => {
    const conversations = await f.opened.harness.commit(
      (tx) => tx.scanConversations({}, 100),
      context,
    )
    const ids = []
    for (const conversation of conversations.items) {
      if (
        (await f.opened.harness.snapshot(Branch, conversation.id, context))?.branch?.intent ===
        'Explore durably'
      )
        ids.push(conversation.id)
    }
    return ids
  }
  const created = await branches()
  expect(created).toHaveLength(1)
  expect(pause.taskId).toBeDefined()
  const receipt = await f.opened.harness.snapshot(BranchReceipts, pause.taskId!, context)
  expect(Object.values(receipt!.branches)).toEqual(created)
  expect((await f.log())?.messages ?? []).toHaveLength(0)
  await f.opened.close()
  await f.open()
  pause.gate.release()
  await placed(f, created[0], 1)
  expect(await branches()).toEqual(created)
  await f.opened.root.waitForIdle(context)
  expect(await f.opened.harness.snapshot(BranchReceipts, pause.taskId!, context)).toBeUndefined()
  expect((await f.log())!.messages.filter((message) => message.to === created[0])).toMatchObject([
    { from: 1, text: 'Explore durably' },
  ])
  expect(
    (await f.log())!.messages.filter(
      (message) => message.from === created[0] && message.re !== undefined,
    ),
  ).toHaveLength(0)
})
const png = (n: number) => ({
  type: 'image' as const,
  mimeType: 'image/png',
  data: `iVBORw0KGgo${n}AAAA`,
})
async function submitWithImages(
  f: Awaited<ReturnType<typeof fixture>>,
  text: string,
  count: number,
) {
  const submission = await f.opened.root.submit(
    {
      type: 'input',
      content: [{ type: 'text', text }, ...Array.from({ length: count }, (_, i) => png(i))],
    },
    context,
  )
  await submission.wait(context)
  return (await submission.status(context)).entry!
}
async function placed(f: Awaited<ReturnType<typeof fixture>>, id: number, message: number) {
  const view = await (await f.opened.harness.conversation(id as ConversationId, context))!.context(
    context,
  )
  const entry = view.entries.find(
    (e) => e.kind === 'board.message' && (e.data as { id: number }).id === message,
  )
  return entry
}
const imagesIn = (entry: { model?: readonly { content: unknown }[] } | undefined) => {
  const content = entry?.model?.[0]?.content
  return Array.isArray(content) ? content.filter((p) => p.type === 'image') : []
}
it('forwards images from the sender to a message recipient, by latest in this turn or entry id', async () => {
  const f = await fixture()
  const to = `#${f.recipient.id}`
  await submitWithImages(f, `SEND ${JSON.stringify({ to, text: 'See this', images: 'latest' })}`, 2)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  const first = (await f.log())!.messages[0]
  expect(first.images).toMatchObject({ count: 2 })
  const entry = await placed(f, f.recipient.id, first.id)
  expect(entry?.data).toMatchObject({ images: 2 })
  expect(imagesIn(entry)).toEqual([png(0), png(1)])
  // A later input without images (a branch for an unrelated request once carried an old screenshot this way):
  // `latest` is refused, and only an id forwards the older images.
  await f.send(to, 'Again', { images: 'latest' })
  expect(f.observed.join('\n')).toContain('found no images in this turn')
  await f.send(to, 'By id', { images: first.images!.entry })
  await until(async () => (await f.log())!.messages.filter((m) => m.images).length === 2)
  const messages = (await f.log())!.messages
  expect(messages.map((m) => m.text)).not.toContain('Again')
  const byId = messages.find((m) => m.text === 'By id')!
  await until(async () => (await placed(f, f.recipient.id, byId.id)) !== undefined)
  expect(imagesIn(await placed(f, f.recipient.id, byId.id))).toEqual([png(0), png(1)])
})
it('refuses image references that do not resolve or exceed the limits', async () => {
  const f = await fixture()
  const to = `#${f.recipient.id}`
  await f.send(to, 'None yet', { images: 'latest' })
  expect(f.observed.join('\n')).toContain('found no images in this turn')
  await f.send(to, 'Missing', { images: 99999 })
  expect(f.observed.join('\n')).toContain('entry 99999 is not in this conversation')
  const plain = await submitWithImages(f, 'plain', 0)
  await f.send(to, 'Plain', { images: plain })
  expect(f.observed.join('\n')).toContain(`entry ${plain} has no images`)
  await submitWithImages(
    f,
    `SEND ${JSON.stringify({ to, text: 'Too many', images: 'latest' })}`,
    21,
  )
  expect(f.observed.join('\n')).toContain('has 21 images; at most 20 go along')
  expect((await f.log())?.messages ?? []).toHaveLength(0)
})
it('forwards 20 images and refuses 21 with the shared limit', async () => {
  const f = await fixture()
  const to = `#${f.recipient.id}`
  await submitWithImages(f, `SEND ${JSON.stringify({ to, text: 'Album', images: 'latest' })}`, 20)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.recipient.waitForIdle(context)
  const first = (await f.log())!.messages[0]
  expect(first.images).toMatchObject({ count: 20 })
  const entry = await placed(f, f.recipient.id, first.id)
  expect(entry?.data).toMatchObject({ images: 20 })
  expect(imagesIn(entry)).toEqual(Array.from({ length: 20 }, (_, index) => png(index)))
  const tooMany = await submitWithImages(
    f,
    `SEND ${JSON.stringify({ to, text: 'Again', images: 'latest' })}`,
    21,
  )
  expect(f.observed.join('\n')).toContain(
    `images: entry ${tooMany} has 21 images; at most 20 go along`,
  )
  expect((await f.log())?.messages ?? []).toHaveLength(1)
})
it('sends 20 images with ask_user and refuses 21 at the shared limit', async () => {
  const f = await fixture()
  const command = `SEND ${JSON.stringify({ to: 'user', text: 'Look', images: 'latest', wait: false })}`
  await submitWithImages(f, command, 20)
  await until(async () => (await f.log())?.messages.length === 1)
  expect((await f.log())!.messages[0]).toMatchObject({
    from: 1,
    to: 'user',
    text: 'Look',
    images: { count: 20 },
  })
  const tooMany = await submitWithImages(f, command, 21)
  expect(f.observed.join('\n')).toContain(
    `images: entry ${tooMany} has 21 images; at most 20 go along`,
  )
  expect((await f.log())!.messages).toHaveLength(1)
})
it("lets @ultimate's message to the user carry its images", async () => {
  const f = await fixture()
  const shot = await submitWithImages(
    f,
    `SEND ${JSON.stringify({ to: 'user', text: 'Look', images: 'latest', reply: false })}`,
    1,
  )
  expect((await f.log())!.messages).toMatchObject([
    { from: 1, to: 'user', text: 'Look', images: { entry: shot, count: 1 } },
  ])
})
const result = (images: object[]) => [
  {
    role: 'toolResult',
    toolCallId: 'shot',
    toolName: 'screenshot',
    content: [{ type: 'text', text: 'PNG' }, ...images],
    isError: false,
    timestamp: Date.now(),
  },
]
it("forwards tool-result images by id, not an earlier turn's as latest, and checks every image", async () => {
  const f = await fixture()
  const to = `#${f.recipient.id}`
  const write = (model: object[]) =>
    f.opened.harness.commit(
      async (tx) =>
        (await tx.appendEntry(ROOT_CONVERSATION_ID, { kind: 'test.entry', model } as never)).id,
      context,
    )
  const shot = await write(result([png(7)]))
  // The screenshot came before this input, in an earlier turn: latest refuses it, its id forwards it.
  await f.send(to, 'Stale', { images: 'latest' })
  expect(f.observed.join('\n')).toContain('found no images in this turn')
  await f.send(to, 'Screenshot', { images: shot })
  await until(async () => (await f.log())?.messages[0]?.state === 'delivered')
  const message = (await f.log())!.messages[0]
  expect(message.images).toEqual({ entry: shot, count: 1 })
  expect(imagesIn(await placed(f, f.recipient.id, message.id))).toEqual([png(7)])
  const big = 'A'.repeat(Math.ceil(((2 * 1024 * 1024 + 3) / 3) * 4))
  const oversized = await write(result([{ type: 'image', mimeType: 'image/png', data: big }]))
  await f.send(to, 'Big', { images: oversized })
  const svg = await write(result([{ type: 'image', mimeType: 'image/svg+xml', data: 'AAAA' }]))
  await f.send(to, 'Svg', { images: svg })
  expect(f.observed.join('\n')).toContain(
    `entry ${oversized} has an unsupported image or one over 2 MiB`,
  )
  expect(f.observed.join('\n')).toContain(`entry ${svg} has an unsupported image or one over 2 MiB`)
  // Another conversation's entry is not this sender's to forward.
  const elsewhere = await f.opened.harness.commit(
    async (tx) =>
      (
        await tx.appendEntry(f.recipient.id, {
          kind: 'test.entry',
          model: result([png(1)]),
        } as never)
      ).id,
    context,
  )
  await f.send(to, 'Elsewhere', { images: elsewhere })
  expect(f.observed.join('\n')).toContain(`entry ${elsewhere} is not in this conversation`)
  expect((await f.log())!.messages.filter((m) => m.from === 1)).toHaveLength(1)
})
async function branched(f: Awaited<ReturnType<typeof fixture>>, prompt = 'Explore') {
  const tool = (await f.opened.root.agent(context)).deferred.find(
    (candidate) => candidate.name === 'branch',
  )
  await f.opened.harness.commit(async (tx) => {
    if (tool) await configure(tx, f.opened.root.id, { modelTools: { add: [tool] } })
  }, context)
  const before = (await f.log())?.messages.length ?? 0
  await f.opened.root.submit(
    { type: 'input', content: 'BRANCH ' + JSON.stringify({ prompt, isolated: false }) },
    context,
  )
  await until(
    async () =>
      (await f.log())!.messages.length > before &&
      (await f.log())!.messages[before].state === 'delivered',
  )
  await f.opened.root.waitForIdle(context)
  const id = (await f.log())!.messages.findLast((m) => m.from === 1 && m.text === prompt)!
    .to as number
  const branch = (await f.opened.harness.conversation(id as ConversationId, context))!
  await branch.waitForIdle(context)
  const from = async () => (await f.log())!.messages.filter((m) => m.from === id)
  // Idle waits skip background placement and notice tasks.
  const settled = async () => {
    await f.opened.harness.waitForIdle(context)
    await until(async () =>
      (await f.opened.harness.inspect(context)).tasks.every(
        ({ record }) =>
          !['board.route', 'board.notice'].includes(record.kind) &&
          !(
            record.kind === 'board.delivery' &&
            (record.state as { checkpoint?: { phase?: string } }).checkpoint?.phase !== 'open'
          ),
      ),
    )
  }
  const later = async (content: string) => {
    await (await branch.submit({ type: 'input', content }, context)).wait(context)
    await settled()
  }
  await settled()
  return { id, branch, from, later, settled }
}
it('lets a branch ask the user directly and leaves passive question and answer notes for @ultimate', async () => {
  const f = await fixture(undefined, undefined, true, true)
  const b = await branched(f)
  const entries = async (kind: string) => {
    const view = await f.opened.root.context(context)
    const found = view.entries.filter((entry) => entry.kind === kind)
    return found
  }
  const before = await f.opened.root.context(context)
  const generations = before.entries.filter((entry) => entry.kind === 'pi.assistant').length
  await f.ask(b.id, 'Choose the implementation', {
    questions: [{ text: 'Use the smaller change?', kind: 'confirm' }],
  })
  const question = (await f.log())!.messages.find((m) => m.from === b.id && m.to === 'user')!
  expect(question).toMatchObject({
    reply: true,
    state: 'delivered',
    questions: [{ kind: 'confirm' }],
  })
  await until(async () => (await entries('board.asked')).length === 1)
  const [asked] = await entries('board.asked')
  expect(asked.data).toMatchObject({ message: question.id, from: b.id })
  expect(asked.input).not.toBe(true)
  expect(JSON.stringify(asked.model)).toContain('Use the smaller change?')
  expect(
    (await f.opened.harness.snapshot(LiveDoc, ROOT_CONVERSATION_ID, context))?.run,
  ).toBeUndefined()
  const after = await f.opened.root.context(context)
  expect(after.entries.filter((entry) => entry.kind === 'pi.assistant')).toHaveLength(generations)

  const text = 'Q: Use the smaller change?\nA: Yes'
  await f.service().answer(question.id, text, context)
  await until(async () => (await entries('board.answered')).length === 1)
  await b.settled()
  const [answered] = await entries('board.answered')
  expect(answered.data).toMatchObject({ message: question.id, from: b.id })
  expect(answered.input).not.toBe(true)
  expect(JSON.stringify(answered.model)).toContain('A: Yes')
  const reply = (await f.log())!.messages.find((m) => m.from === 'user' && m.re === question.id)!
  expect(reply).toMatchObject({ to: b.id, text, state: 'delivered', entry: expect.any(Number) })
  expect(f.observed).toContainEqual(
    expect.stringContaining(`Message from user:\nAnswer to message ${question.id}:\n${text}`),
  )
  expect(JSON.stringify((await b.branch.context(context)).entries.at(-1)?.model)).toContain(
    'A: Yes',
  )
  expect((await b.from()).some((m) => m.to === ROOT_CONVERSATION_ID)).toBe(false)
  expect(await entries('board.asked')).toHaveLength(1)
  expect(await entries('board.answered')).toHaveLength(1)
})
it('delivers answers to the branch when the question notice subscriber is absent', async () => {
  const f = await fixture()
  const b = await branched(f)
  await f.ask(b.id, 'Proceed?')
  const question = (await b.from()).find((message) => message.to === 'user')!
  const response = await f.service().answer(question.id, 'Proceed', context)
  await until(async () => !!(await placed(f, b.id, response)))
  await b.branch.waitForIdle(context)
  await b.settled()
  expect(JSON.stringify((await b.branch.context(context)).entries.at(-1)?.model)).toContain(
    'Proceed',
  )
  expect((await f.opened.root.context(context)).entries.map((entry) => entry.kind)).not.toContain(
    'board.asked',
  )
  expect(await f.events.eventLog.recent({ events: [BranchQuestionAsked], limit: 1 })).toMatchObject(
    [{ data: { branch: b.id, question: question.id } }],
  )
})

it('resumes passive notices after restart, including a pruned dismissal and duplicate facts', async () => {
  const f = await fixture(undefined, undefined, true, true)
  const b = await branched(f)
  await f.events.stop()
  await f.ask(b.id, 'Text that will be pruned')
  const question = (await b.from()).find((message) => message.to === 'user')!
  const response = await f.service().dismiss(question.id, context)
  await b.settled()
  await f.opened.harness.commit(async (tx) => {
    const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
    log.messages = log.messages.filter(
      (message) => message.id !== question.id && message.id !== response,
    )
    await emit(tx, BranchQuestionResolved, {
      branch: b.id,
      question: question.id,
      response,
      outcome: 'dismissed',
    })
  }, context)
  await f.opened.close()
  const reopened = await f.open()
  const notices = async () =>
    (await reopened.root.context(context)).entries.filter(
      (entry) => entry.kind === 'board.asked' || entry.kind === 'board.answered',
    )
  await until(f.events.settled)
  await b.settled()
  expect(await notices()).toHaveLength(2)
  expect(await notices()).toMatchObject([
    {
      kind: 'board.asked',
      data: { message: question.id, from: b.id, summary: `asked you · message ${question.id}` },
    },
    { kind: 'board.answered', data: { message: question.id, from: b.id, dismissed: true } },
  ])
  expect(JSON.stringify(await notices())).not.toContain('Text that will be pruned')
})

it('skips notices without a bound coordinator and ignores answers to ordinary chats', async () => {
  const f = await fixture(undefined, undefined, true, true)
  const b = await branched(f)
  await f.opened.harness.commit(async (tx) => {
    delete (await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate
  }, context)
  await f.ask(b.id, 'Can you check?')
  await until(f.events.settled)
  expect(await f.opened.harness.snapshot(Standing, ROOT_CONVERSATION_ID, context)).toEqual({})
  expect((await f.opened.root.context(context)).entries.map((entry) => entry.kind)).not.toContain(
    'board.asked',
  )

  const question = await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = ROOT_CONVERSATION_ID
    return f.service().append(tx, {
      from: f.recipient.id,
      to: 'user',
      text: 'Ordinary question',
      reply: true,
      state: 'delivered',
    })
  }, context)
  await f.service().answer(question.id, 'Ordinary answer', context)
  await until(f.events.settled)
  expect(await f.events.eventLog.recent({ events: [BranchQuestionResolved] })).toEqual([])
})

it("leaves @ultimate no note when the user answers or dismisses a branch's system card", async () => {
  const f = await fixture(undefined, undefined, true, true)
  const b = await branched(f)
  // Two cards like the watchdog's stale check; the parked task is gone, so neither waits on an agent's call.
  const card = () =>
    f.opened.harness.commit(async (tx) => {
      const message = await f.service().append(tx, {
        from: b.id,
        to: 'user',
        text: `Conclude #${b.id} Untitled?`,
        reply: true,
        state: 'delivered',
        questions: [{ kind: 'confirm', ref: '1', text: `Conclude #${b.id} Untitled?` }],
      })
      const stored = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
        (m) => m.id === message.id,
      )!
      stored.parked = {
        task: 999_999 as TaskId,
        signalKey: String(message.id),
        deadline: Number.MAX_SAFE_INTEGER,
        system: true,
      }
      return message.id
    }, context)
  const yes = await card()
  const no = await card()
  await f.service().answer(yes, 'Yes', context)
  await f.service().dismiss(no, context)
  await until(f.events.settled)
  await b.settled()
  const log = (await f.log())!
  expect(log.messages.find((m) => m.id === yes)?.state).toBe('answered')
  expect(log.messages.find((m) => m.id === no)?.state).toBe('dismissed')
  expect(await f.events.eventLog.recent({ events: [BranchQuestionResolved] })).toEqual([])
  const root = JSON.stringify((await f.opened.root.context(context)).entries)
  expect(root).not.toContain('board.answered')
  expect(root).not.toContain(`Conclude #${b.id}`)
})

it('forwards images into a new branch with its prompt', async () => {
  const f = await fixture()
  const tool = (await f.opened.root.agent(context)).deferred.find((t) => t.name === 'branch')!
  await f.opened.harness.commit(async (tx) => {
    await configure(tx, f.opened.root.id, { modelTools: { add: [tool] } })
  }, context)
  await submitWithImages(
    f,
    'BRANCH ' + JSON.stringify({ prompt: 'Fix this card', isolated: false, images: 'latest' }),
    1,
  )
  await until(async () => !!(await f.log())?.messages[0])
  const message = (await f.log())!.messages[0]
  expect(message.images?.count).toBe(1)
  const entry = await placed(f, message.to as number, message.id)
  expect(imagesIn(entry)).toEqual([png(0)])
})
it('forwards 20 images to a branch prompt and refuses 21 at the shared limit', async () => {
  const f = await fixture()
  const tool = (await f.opened.root.agent(context)).deferred.find((t) => t.name === 'branch')!
  await f.opened.harness.commit(async (tx) => {
    await configure(tx, f.opened.root.id, { modelTools: { add: [tool] } })
  }, context)
  const command =
    'BRANCH ' + JSON.stringify({ prompt: 'Fix this card', isolated: false, images: 'latest' })
  await submitWithImages(f, command, 20)
  await until(async () => !!(await f.log())?.messages[0])
  const message = (await f.log())!.messages[0]
  expect(message.images?.count).toBe(20)
  const entry = await placed(f, message.to as number, message.id)
  expect(entry?.data).toMatchObject({ images: 20 })
  expect(imagesIn(entry)).toEqual(Array.from({ length: 20 }, (_, index) => png(index)))
  const tooMany = await submitWithImages(f, command, 21)
  expect(f.observed.join('\n')).toContain(
    `images: entry ${tooMany} has 21 images; at most 20 go along`,
  )
  expect((await f.log())!.messages).toHaveLength(1)
})
it("keeps a branch's final answer to a user input in the branch", async () => {
  const f = await fixture()
  const b = await branched(f)
  const before = (await f.log())!.messages
  const starter = await f.opened.root.context(context)
  await b.later('Finished the research')
  const answer = (await b.branch.context(context)).entries.at(-1)
  expect(answer?.kind).toBe('pi.assistant')
  expect(answer?.model?.[0].content).toEqual([
    { type: 'text', text: 'Answer: Finished the research' },
  ])
  expect((await f.log())!.messages).toEqual(before)
  expect((await f.opened.root.context(context)).entries).toEqual(starter.entries)
})
it('adds the ask_user line only to a new message from a branch to its starter', async () => {
  const f = await fixture()
  const b = await branched(f)
  const hint = 'If this asks for a decision, ask the user with ask_user instead.'
  const seen = async (conversation: typeof b.branch) =>
    JSON.stringify(
      (await conversation.context(context)).entries.findLast((e) => e.kind === 'pi.tool-result')
        ?.model,
    )
  await b.later('SEND ' + JSON.stringify({ to: '#1', text: 'Which option?\nNOANSWER' }))
  expect(await seen(b.branch)).toContain(hint)
  await b.later('SEND ' + JSON.stringify({ to: `#${f.recipient.id}`, text: 'FYI', reply: false }))
  expect(await seen(b.branch)).toContain('sent.')
  expect(await seen(b.branch)).not.toContain(hint)
  const asked = await f.service().dispatch(1, { to: `#${b.id}`, text: 'NOANSWER' }, context)
  await b.settled()
  await b.later('SEND ' + JSON.stringify({ to: '#1', text: 'Answer', re: asked }))
  expect(await seen(b.branch)).toContain(`Sent as your answer to message ${asked}.`)
  expect(await seen(b.branch)).not.toContain(hint)
  await f.send(`#${f.recipient.id}`, 'From the root', { reply: false })
  expect(await seen(f.opened.root)).not.toContain(hint)
})
it("wakes the starter on a branch's one-way message", async () => {
  const f = await fixture()
  const b = await branched(f)
  await b.later(
    'SEND ' + JSON.stringify({ to: '#1', text: 'Progress: scouts running', reply: false }),
  )
  const sent = (await b.from()).find((m) => m.text === 'Progress: scouts running')!
  const view = await f.opened.root.context(context)
  const input = view.entries.find(
    (e) => e.kind === 'board.message' && (e.data as { id?: number })?.id === sent.id,
  )
  expect(input?.data).toMatchObject({ delivery: 'followUp', reply: false })
  expect(input?.input).toBe(true)
  expect(view.entries.at(-1)?.model?.[0].content).toEqual([
    { type: 'text', text: expect.stringContaining('Progress: scouts running') },
  ])
})
it('keeps a final answer to a shared branch and user run local until an explicit reply wakes the branch', async () => {
  const f = await fixture()
  const b = await branched(f)
  const question = await f.service().dispatch(b.id, { to: '#1', text: 'Approve?\nHOLD' }, context)
  await until(f.holding)
  const user = await f.opened.root.submit(
    { type: 'input', whenBusy: 'steer', content: 'User request' },
    context,
  )
  f.hold.release()
  const settled = await user.wait(context)
  expect(settled).toMatchObject({ status: 'done' })
  expect(
    f.transcripts.some(
      (transcript) => transcript.includes('Approve?') && transcript.includes('User request'),
    ),
  ).toBe(true)
  const final = (await f.opened.root.context(context)).entries.at(-1)
  expect(final?.kind).toBe('pi.assistant')
  expect(JSON.stringify(final?.model)).toContain('User request')
  await until(
    async () => (await f.log())!.messages.find((m) => m.id === question)?.state === 'delivered',
  )
  expect(await replies(f)).toHaveLength(0)
  expect((await f.log())!.messages).toMatchObject([
    { to: b.id },
    { id: question, state: 'delivered' },
  ])
  await f.send(`#${b.id}`, 'Approved', { re: question })
  await until(async () =>
    (await b.branch.context(context)).entries.some((e) => e.kind === 'board.reply' && e.input),
  )
  expect((await f.log())!.messages.find((m) => m.id === question)?.state).toBe('answered')
})
it('recovers the open wait after restart and ends it when the record has no reply', async () => {
  const f = await fixture()
  await f.send(String(f.recipient.id), 'HOLD')
  await until(f.holding)
  const delivery = async () =>
    (await f.opened.harness.inspect(context)).tasks.find(
      ({ record }) => record.kind === 'board.delivery',
    )
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  const id = (await delivery())!.record.id
  await f.opened.close()
  await f.open()
  f.hold.release()
  await (await f.opened.harness.conversation(f.recipient.id, context))!.waitForIdle(context)
  expect((await delivery())?.record.id).toBe(id)
  expect((await f.log())!.messages[0].state).toBe('delivered')
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages[0].state = 'unanswered'
  }, context)
  await until(async () => !(await delivery()))
  expect(await replies(f)).toHaveLength(0)
})
it('recovers once after the answer is recorded but before reply submission', async () => {
  const g = gate()
  const f = await fixture(g)
  await f.send(String(f.recipient.id), 'SEND {"to":"#1","text":"Ready","re":1}')
  await until(async () => (await f.log())!.messages.length === 2)
  expect(await replies(f)).toHaveLength(0)
  await f.opened.close()
  await f.open()
  g.release()
  await until(async () => (await replies(f)).length === 1)
  expect((await f.log())!.messages.filter((m) => m.re === 1)).toHaveLength(1)
})

/** The pause extension's actions over the fixture's harness. */
function pauser(f: Awaited<ReturnType<typeof fixture>>) {
  const resources = new Map<string, unknown>()
  const host = {
    harness: () => f.opened.harness,
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onOpen: () => {},
    onClose: () => {},
    onRelease: () => {},
    implement: () => {},
    conversations: () => [],
  } as unknown as ExtensionHost
  pauseExtension(host)
  return (name: 'pause' | 'play' | 'state') =>
    pauseActions[name](null, { host } as unknown as ActionContext)
}
it('reaches Paused · safe while a delivery waits for its held recipient to answer', async () => {
  const f = await fixture()
  const pause = pauser(f)
  // The delivery is open while the recipient runs a held tool call.
  await f.send(`#${f.recipient.id}`, 'HOLD')
  await until(f.holding)
  const pausing = await pause('pause')
  expect(pausing.running.map((task) => task.what)).toEqual(['hold'])
  f.hold.release()
  // The tool ends; the open reply does not block pause.
  await until(async () => (await pause('state')).running.length === 0)
  const delivery = (await f.opened.harness.inspect(context)).tasks.find(
    ({ record }) => record.kind === 'board.delivery',
  )
  expect(delivery?.state.kind).toBe('running')
  expect((await f.log())!.messages[0].state).toBe('delivered')
  await pause('play')
  await f.recipient.waitForIdle(context)
  await (
    await f.recipient.submit(
      { type: 'input', content: 'SEND ' + JSON.stringify({ to: '#1', text: 'Ready', re: 1 }) },
      context,
    )
  ).wait(context)
  await until(async () =>
    (await f.opened.harness.inspect(context)).tasks.every(
      ({ record }) => record.kind !== 'board.delivery',
    ),
  )
})
/** A fixture whose @ultimate is conversation 1. */
async function primaryFixture() {
  const f = await fixture()
  f.provided.set('subagents', {
    residents: async () => [{ name: 'ultimate', description: 'Ultimate' }],
    coordinator: async () => ({ name: 'ultimate', id: ROOT_CONVERSATION_ID }),
    standing: async () => ROOT_CONVERSATION_ID,
  })
  return f
}
it('does not reply automatically to a stored message from another Ultimate', async () => {
  const f = await primaryFixture()
  const network = vi.spyOn(globalThis, 'fetch')
  const remote = { project: 'old-project', machine: 'old-machine', key: 'old-key' }
  await f.opened.harness.commit(async (tx) => {
    const message = await f.service().append(tx, {
      from: 'remote',
      to: ROOT_CONVERSATION_ID,
      text: 'Did the landing work?',
      reply: true,
      state: 'sent',
      remote,
    })
    await f.service().deliver(tx, {
      message,
      steer: true,
      note: false,
      fromLabel: '@ultimate@old-project',
      toLabel: '@ultimate',
    })
  }, context)
  await until(async () => (await f.log())!.messages[0]?.state === 'delivered')
  await f.opened.root.waitForIdle(context)
  expect((await f.log())!.messages).toMatchObject([{ from: 'remote', state: 'delivered' }])
  expect(network).not.toHaveBeenCalled()
  network.mockRestore()
  expect(actions).not.toHaveProperty('remote')
  expect(actions).not.toHaveProperty('remoteReply')
})
it('publishes a closed question schema with option fields on options only', () => {
  const { parameters } = askUserTool({} as ExtensionHost)
  const question = (
    parameters as unknown as {
      properties: {
        questions: {
          items: {
            additionalProperties: boolean
            properties: {
              text: { description?: string }
              options: { items: { properties: Record<string, { description?: string }> } }
            }
          }
        }
      }
    }
  ).properties.questions.items
  expect(question.additionalProperties).toBe(false)
  expect(Object.keys(question.properties).toSorted()).toEqual([
    'kind',
    'options',
    'placeholder',
    'ref',
    'scale',
    'text',
  ])
  expect(Object.keys(question.properties.options.items.properties).toSorted()).toEqual([
    'detail',
    'key',
    'label',
    'preview',
    'recommended',
  ])
  // The card renders these four fields as Markdown; every other field is plain text.
  expect(question.properties.text.description).toContain('Markdown')
  for (const field of ['label', 'detail', 'preview'])
    expect(question.properties.options.items.properties[field]?.description).toContain('Markdown')
})

it('describes each level of ask_user arguments and gives a valid choice example', () => {
  const { parameters, description } = askUserTool({} as ExtensionHost)
  expect(description).toContain('The top-level text gives the context for the card.')
  expect(description).toContain('A question has text and kind.')
  expect(description).toContain(
    'An option has a label and can have key, detail, recommended, and preview.',
  )
  expect(description).toContain('message-decisions')
  const example = JSON.parse(description.match(/^Example:\n(.+)$/m)?.[1] ?? '')
  expect(compile(parameters).validate(example)).toEqual({ ok: true, value: example })
  expect(example.questions).toMatchObject([
    { kind: 'choice', options: [{ key: 'a' }, { key: 'b' }] },
  ])
})

it.each([
  ['key', 'a', undefined],
  ['detail', 'Reason for the option', '4'],
  ['recommended', false, undefined],
  ['preview', '`fast()`', undefined],
])('guides a misplaced %s before ask_user sends a card', async (field, value, ref) => {
  const f = await fixture()
  await f.send('user', 'Both paths are available.', {
    questions: [
      {
        text: 'Which path?',
        kind: 'choice',
        ref,
        [field]: value,
        options: [{ label: 'Fast' }, { label: 'Safe' }],
      },
    ],
  })
  expect(f.observed[1]).toContain(
    `question ${ref ?? 1}: '${field}' belongs on options, not on the question. Put it inside each entry of "options"`,
  )
  expect((await f.log())?.messages ?? []).toEqual([])
})

it.each([
  [
    'questions.0.extra: unknown field',
    { questions: [{ text: 'Proceed?', kind: 'confirm', extra: true }] },
  ],
  ['text: missing', { text: undefined, questions: [{ text: 'Proceed?', kind: 'confirm' }] }],
  ['questions.0.text: missing', { questions: [{ kind: 'confirm' }] }],
  ['questions.0.kind: missing', { questions: [{ text: 'Proceed?' }] }],
])('rejects %s with standard validation before ask_user sends a card', async (error, args) => {
  const f = await fixture()
  await f.send('user', 'The check is complete.', args)
  expect(f.observed[1]).toContain('Validation failed for tool "ask_user":')
  expect(f.observed[1]).toContain(`- ${error}`)
  expect((await f.log())?.messages ?? []).toEqual([])
})

it('normalizes valid questions and rejects duplicate keys and refs', () => {
  expect(
    checkQuestions([
      {
        ref: '1',
        text: ' Which path? ',
        kind: 'choice',
        options: [
          {
            key: 'a',
            label: ' Fast path ',
            detail: ' Lower latency ',
            recommended: true,
            preview: '```ts\nfast()\n```',
          },
          {
            key: 'b',
            label: ' Safe path ',
            detail: '   ',
            recommended: false,
            preview: '   ',
          },
        ],
      },
      {
        ref: '2',
        text: 'Which checks?',
        kind: 'multi',
        options: [
          { key: 'a', label: 'Unit', detail: 'Fast suite' },
          { key: 'b', label: 'E2E', recommended: true },
        ],
      },
      {
        ref: '3',
        text: 'Ship now?',
        kind: 'confirm',
        options: [{ label: 'ignored' }, { label: 'also ignored' }],
        placeholder: 'ignored',
      },
      {
        ref: '4',
        text: 'Commit title',
        kind: 'text',
        placeholder: ' e.g. Fix ask_user validation ',
      },
      {
        ref: '5',
        text: 'Confidence',
        kind: 'scale',
        scale: { min: 1, max: 5, low: ' low ', high: ' high ' },
      },
    ]),
  ).toEqual([
    {
      ref: '1',
      text: 'Which path?',
      kind: 'choice',
      options: [
        {
          key: 'a',
          label: 'Fast path',
          detail: 'Lower latency',
          recommended: true,
          preview: '```ts\nfast()\n```',
        },
        {
          key: 'b',
          label: 'Safe path',
        },
      ],
    },
    {
      ref: '2',
      text: 'Which checks?',
      kind: 'multi',
      options: [
        { key: 'a', label: 'Unit', detail: 'Fast suite' },
        { key: 'b', label: 'E2E', recommended: true },
      ],
    },
    {
      ref: '3',
      text: 'Ship now?',
      kind: 'confirm',
    },
    {
      ref: '4',
      text: 'Commit title',
      kind: 'text',
      placeholder: 'e.g. Fix ask_user validation',
    },
    {
      ref: '5',
      text: 'Confidence',
      kind: 'scale',
      scale: { min: 1, max: 5, low: 'low', high: 'high' },
    },
  ])

  expect(() =>
    checkQuestions([
      {
        ref: '1',
        text: 'Duplicate key?',
        kind: 'choice',
        options: [
          { key: 'a', label: 'First' },
          { key: 'a', label: 'Second' },
        ],
      },
    ]),
  ).toThrow('question 1 repeats an option key')

  expect(() =>
    checkQuestions([
      { ref: '2', text: 'First question?', kind: 'confirm' },
      { ref: '2', text: 'Second question?', kind: 'confirm' },
    ]),
  ).toThrow("question 2 repeats another question's ref")
})

it('notes user input in a branch once per run without waking its starter', async () => {
  const f = await fixture(undefined, undefined, true, true)
  const { branch, id } = await branched(f)
  const root = f.opened.root
  const countAnswers = async () =>
    (await root.context(context)).entries.filter((entry) => entry.kind === 'pi.assistant').length
  const notes = async () =>
    (await root.context(context)).entries.filter((entry) => entry.kind === 'board.user-input')
  const answers = await countAnswers()
  const userInput = async (content: string, whenBusy?: 'steer' | 'followUp') => {
    const submission = await branch.submit(
      { type: 'input', content, ...(whenBusy ? { whenBusy } : {}) },
      context,
    )
    const { entry } = await submission.status(context)
    await f.opened.harness.commit(
      (tx) =>
        emit(tx, UserInputEvent, {
          conversation: id,
          kind: !whenBusy ? 'prompt' : whenBusy === 'steer' ? 'steer' : 'follow-up',
          ...(entry === undefined ? { submission: submission.id } : { entry }),
          length: content.length,
        }),
      context,
    )
    return submission
  }
  await userInput('HOLD')
  await until(f.holding)
  await until(async () => (await notes()).length === 1)
  const first = await userInput('First follow-up', 'followUp')
  const second = await userInput('Second follow-up', 'followUp')
  f.hold.release()
  const firstResult = await first.wait(context)
  const secondResult = await second.wait(context)
  expect(firstResult).toMatchObject({ status: 'done', answer: secondResult.answer })
  await until(f.events.settled)
  await until(async () => (await notes()).length === 2)
  expect((await notes()).map((entry) => entry.data)).toEqual([
    { from: id, text: `The user wrote in #${id}.` },
    { from: id, text: `The user wrote in #${id}.` },
  ])
  expect(await countAnswers()).toBe(answers)
})
