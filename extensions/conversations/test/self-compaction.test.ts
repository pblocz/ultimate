/**
 * Compaction owned by `conversations`: the manual-compaction wake-ups and the summary hook, while `lineage` is
 * disabled. A branch keeps its intent, @ultimate's summary ends with the project memory when `memory` is enabled, and
 * an automatic compaction or a stale summary wakes nothing.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { SimpleStreamOptions } from '@earendil-works/pi-ai'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import {
  CompactionTask,
  configure,
  LiveDoc,
  ProviderDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { Conversation, ConversationId } from '@earendil-works/pi-durable'
import { afterAll, expect, it } from 'vitest'
import { Memory } from '@ultimate/ext/memory/memory.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp, until } from '@ultimate/test/helpers.ts'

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

const WOKEN_TEXT =
  'Your context was just compacted. Read the summary above and your project memory, then check what is open: unanswered questions, running branches and to-dos. Tell the user in one or two lines that you are back and what is open.'
const WOKEN_NO_MEMORY_TEXT =
  'Your context was just compacted. Read the summary above, then check what is open: unanswered questions, running branches and to-dos. Tell the user in one or two lines that you are back and what is open.'
const WOKEN_OTHER_TEXT =
  'Your context was just compacted. Read the summary above, then continue where you left off.'

/** The branch document a project declares by kind while `lineage` is disabled on that project. */
const branchDocProbe = `import { defineDoc } from '@earendil-works/pi-durable'
export const Branch = defineDoc({
  kind: 'lineage.branch',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})
export const docs = [Branch]
export default { name: 'branch-doc-probe' }
`

/** A project of its own, with `lineage` and optionally `memory` disabled, and the route that records condensation. */
async function launch(options: { lineage?: boolean; memory?: boolean; branchDoc?: boolean } = {}) {
  const home = await temp('ultimate-self-compaction-')
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  const disabled = ['web']
  if (options.lineage === false) disabled.push('lineage')
  if (options.memory === false) disabled.push('memory')
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test', extensions: { disable: disabled } }),
  )
  if (options.branchDoc) {
    const folder = join(projectRoot, '.ultimate/extensions/branch-doc-probe')
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'server.ts'), branchDocProbe)
  }
  const state = {
    condensed: [] as {
      system: string
      input: string
      options: SimpleStreamOptions | undefined
    }[],
    gate: {} as { condense?: Promise<void> },
  }
  let faux: FauxProviderHandle | undefined
  const respond: FauxResponseFactory = async (transcript, streamOptions) => {
    faux!.appendResponses([respond])
    const [system, first] = transcript.messages
    if (textOf(system?.content).startsWith('You condense')) {
      state.condensed.push({
        system: textOf(system?.content),
        input: textOf(first?.content),
        options: streamOptions,
      })
      await state.gate.condense
      return fauxAssistantMessage('COMPACT SUMMARY of the conversation')
    }
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    return fauxAssistantMessage(`echo ${textOf(last.content)}`)
  }
  const server = await extensionHarness(
    { ultimateRoot: resolve('.'), projectRoot, userHome: home, home: join(home, 'state') },
    (prepared) => {
      faux = prepared.faux
      prepared.faux!.setResponses([respond])
    },
  )
  servers.push(server)
  return { server, ...state }
}

/** Appends `count` large inputs to `conversation`, enough for a compaction cut. */
async function fill(server: Server, conversation: Conversation, from = 0, count = 8) {
  await server.harness.commit(async (tx) => {
    for (let n = from; n < from + count; n++)
      await tx.appendEntry(conversation.id, {
        kind: 'pi.user',
        model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
      })
  }, context)
}

async function longConversation(server: Server) {
  const { model } = await server.root.agent(context)
  const created = await server.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  await server.harness.commit((tx) => configure(tx, created.id, { model }), context)
  await fill(server, created)
  return created
}

async function ultimateConversation(server: Server) {
  const conversation = await longConversation(server)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = conversation.id
  }, context)
  return conversation
}

const wakeTasks = (server: Server, id: ConversationId) =>
  server.harness.commit(
    async (tx) => (await tx.scanTasks({ conversationId: id, kind: 'lineage.woken' }, 10)).items,
    context,
  )

const kinds = async (conversation: Conversation) =>
  (await conversation.context(context)).entries.map((entry) => entry.kind)

/** The summary as the hook returned it, without Pi's summary wrapper. */
async function storedSummary(conversation: Conversation) {
  const view = await conversation.context(context)
  const entry = view.entries.find((candidate) => candidate.kind === 'pi.compaction')!
  const wrapped = textOf(entry.model?.[0]?.content)
  return /<summary>\n([\s\S]*)\n<\/summary>$/.exec(wrapped)?.[1] ?? wrapped
}

async function wakeText(conversation: Conversation) {
  await until(async () => (await kinds(conversation)).includes('lineage.woken'))
  await conversation.waitForIdle(context)
  const view = await conversation.context(context)
  const woken = view.entries.find((entry) => entry.kind === 'lineage.woken')!
  return textOf(woken.model?.[0]?.content)
}

it('wakes a non-coordinator conversation from a queued lineage.woken task after a manual compaction, with lineage disabled', async () => {
  const { server } = await launch({ lineage: false })
  const conversation = await longConversation(server)
  const compaction = await conversation.compact(undefined, context)
  const definition = server.host.registry.snapshot().task('lineage.woken')!
  await server.harness.commit(
    (tx) =>
      tx.createTask(
        definition as never,
        { id: conversation.id, compaction },
        { conversationId: conversation.id, ownership: { kind: 'conversation' }, background: true },
      ),
    context,
  )
  expect(await wakeText(conversation)).toBe(WOKEN_OTHER_TEXT)
})

it('keeps a branch intent as focus and carries the provider session and isolation options, with lineage disabled', async () => {
  const { server, condensed } = await launch({ lineage: false, branchDoc: true })
  const conversation = await longConversation(server)
  const branchDoc = server.extensions.doc('lineage.branch')!
  await server.harness.commit(async (tx) => {
    const branch = await tx.doc(branchDoc, conversation.id)
    branch.branch = { from: 1, at: 1, intent: 'Polish the sidebar' }
    ;(await tx.doc(ProviderDoc, conversation.id)).sessionId = 'session-123'
  }, context)
  await server.harness.waitForTask(await conversation.compact(undefined, context), context)
  expect(condensed).toHaveLength(1)
  expect(condensed[0].input).toContain('This is a branch started for: Polish the sidebar.')
  expect(condensed[0].options?.sessionId).toBe('session-123')
  expect(condensed[0].options?.disableContinuation).toBe(true)
  expect(condensed[0].options?.cacheRetention).toBe('none')
  expect(await storedSummary(conversation)).toContain('COMPACT SUMMARY of the conversation')
})

it('wakes @ultimate with the memory wake-up and the memory brief, with lineage disabled and memory enabled', async () => {
  const { server, condensed } = await launch({ lineage: false })
  // Without memories: no memory block, and the wake-up still names the project memory.
  const empty = await ultimateConversation(server)
  await server.harness.waitForTask(await empty.compact(undefined, context), context)
  expect(await wakeText(empty)).toBe(WOKEN_TEXT)
  expect(condensed.at(-1)!.input).not.toContain('leave out what it already states')
  expect(await storedSummary(empty)).not.toContain('<project_memory>')

  // With a seeded memory: the prompt leaves it out, and the stored summary ends with the memory block.
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Memory, ROOT_CONVERSATION_ID)).memories['kept-fact'] = {
      kind: 'fact',
      line: 'The project keeps this fact',
      body: 'Kept in full.',
      source: '#2/3',
      updated: Date.UTC(2026, 0, 2),
    }
  }, context)
  const seeded = await ultimateConversation(server)
  await server.harness.waitForTask(await seeded.compact(undefined, context), context)
  expect(await wakeText(seeded)).toBe(WOKEN_TEXT)
  expect(condensed.at(-1)!.input).toContain('leave out what it already states')
  const summary = await storedSummary(seeded)
  expect(summary).toContain('<project_memory>\nkept-fact [fact] — The project keeps this fact')
  expect(
    summary.endsWith(
      '</project_memory>\nThe project memory is kept in #1 and read with `memory`; `ultimate.entries(id)` and `ultimate.search(text)` read any conversation; `git log` has the commits.',
    ),
  ).toBe(true)
})

it('leaves memory out of @ultimate compaction and wakes it with the no-memory text, with lineage and memory disabled', async () => {
  const { server, condensed } = await launch({ lineage: false, memory: false })
  const conversation = await ultimateConversation(server)
  await server.harness.waitForTask(await conversation.compact(undefined, context), context)
  expect(await wakeText(conversation)).toBe(WOKEN_NO_MEMORY_TEXT)
  expect(condensed[0].input).not.toContain('leave out what it already states')
  expect(condensed[0].input).not.toContain('project_memory')
  const summary = await storedSummary(conversation)
  expect(summary).not.toContain('project_memory')
  expect(summary).not.toContain('leave out')
})

it('wakes the conversation not at all after an automatic compaction or a summary that goes stale', async () => {
  const { server, gate, condensed } = await launch()
  const conversation = await ultimateConversation(server)
  // An automatic compaction continues the run it interrupted, so it wakes nothing.
  for (const reason of ['threshold', 'overflow'] as const) {
    const automatic = await server.harness.commit(
      (tx) =>
        tx.createTask(
          CompactionTask,
          { reason },
          {
            ownership: { kind: 'conversation' },
            conversationId: conversation.id,
            background: true,
          },
        ),
      context,
    )
    await server.harness.waitForTask(automatic, context)
    expect((await kinds(conversation))[0]).toBe('pi.compaction')
    await fill(server, conversation, 10)
  }
  expect(await wakeTasks(server, conversation.id)).toEqual([])
  expect(await kinds(conversation)).not.toContain('lineage.woken')
  expect((await server.harness.snapshot(LiveDoc, conversation.id, context))?.run).toBeUndefined()

  // A summary that goes stale, because a reset replaced its context while it was written, wakes nothing.
  await fill(server, conversation, 20)
  const release = Promise.withResolvers<void>()
  gate.condense = release.promise
  const asked = condensed.length
  const stale = await conversation.compact(undefined, context)
  await until(() => condensed.length > asked)
  await conversation.reset(undefined, context)
  release.resolve()
  await server.harness.waitForTask(stale, context)
  await until(async () =>
    (await wakeTasks(server, conversation.id)).every((task) => task.state.status === 'terminal'),
  )
  expect(await kinds(conversation)).toEqual(['pi.reset'])
  expect(await kinds(conversation)).not.toContain('lineage.woken')
  expect((await server.harness.snapshot(LiveDoc, conversation.id, context))?.run).toBeUndefined()
})
