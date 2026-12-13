import { LiveDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { compareLinks, leaveNote } from '../server.ts'
import { applyMemoryOps } from '../memory.ts'
import { Branch, Branched } from '../api.ts'
import { SubmissionLanded } from '@ultimate/ext/workspaces/api.ts'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { Compacted } from '@ultimate/ext/conversations/refs.ts'
import { Started as AgentStarted } from '@ultimate/ext/subagents/api.ts'
import { defineExtension, defineTask } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { emit, EventLog } from '@ultimate/server/events.ts'
import { eventHost, seedHead, until } from '@ultimate/test/helpers.ts'
import {
  branchFrom,
  echoFixture,
  said,
  section,
  servers,
  settled,
  textOf,
} from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

it.concurrent("lists the project's newest landings, notes and branches, and compacts a conversation", async () => {
  const { server } = await echoFixture()
  const call = (name: string, args: unknown) => server.call('lineage', name, args)
  const plain = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await seedHead(server.harness)
  // Enough older context that a compaction has something to summarize besides the recent entries it keeps.
  await server.harness.commit(async (tx) => {
    for (let n = 0; n < 12; n++)
      await tx.appendEntry(1 as ConversationId, {
        kind: 'test.history',
        model: [{ role: 'user', content: 'Older work. '.repeat(1500), timestamp: n }],
      })
  }, context)
  const branch = await branchFrom(server, { from: 1, prompt: 'Polish the sidebar' })
  await settled(server, branch)
  await leaveNote({ harness: () => server.harness }, 1, 'Keep it quiet.', { from: branch })
  await leaveNote({ harness: () => server.harness }, 1, 'Landed abc1234', {
    from: branch,
    source: 'lander',
    data: {
      sha: 'abc1234def',
      base: '0123456789',
      feature: 'Sidebar',
      title: 'Project bar',
      // The lander conversation that landed it: its own row lists what it landed.
      lander: plain,
      commits: [
        { sha: 'abc1234', subject: 'Merge def5678 from #2 into main' },
        { sha: 'def5678', subject: 'feat(lineage): give the project its own bar' },
      ],
      more: 3,
    },
  })
  const landing = {
    type: 'landed',
    sha: 'abc1234def',
    base: '0123456789',
    commits: 5,
    feature: 'Sidebar',
    title: 'Project bar',
    from: branch,
    lander: plain,
  }
  // The fixture's project has no GitHub origin: landings carry no compare link.
  const recent = (await call('recent', {})).result as { type: string; compare?: string }[]
  expect(recent).toMatchObject([
    landing,
    { type: 'note', from: branch, text: 'Keep it quiet.' },
    { type: 'branched', branch, intent: 'Polish the sidebar' },
  ])
  expect(recent[0].compare).toBeUndefined()
  expect((await call('recent', { limit: 1 })).result).toHaveLength(1)
  expect((await call('recent', { types: ['landed'] })).result).toMatchObject([landing])
  expect((await call('recent', { types: 'landed' })).error).toBe(
    'types must be a list of event types',
  )

  await server.root.compact(undefined, context)
  await until(
    async () =>
      ((await call('recent', { limit: 1 })).result as { type: string }[])[0]?.type === 'compacted',
  )

  // The branch started as an agent, and the compaction was announced once, after Pi's commit.
  const log = eventHost(() => server.harness, 'test').eventLog
  expect((await log.recent({ events: [AgentStarted] })).map((event) => event.data)).toEqual([
    {
      id: branch,
      agent: 'branch',
      kind: 'branch',
      parent: 1,
      model: 'faux/faux-1',
    },
  ])
  // Long fixture paths can push the branch over its own automatic compaction threshold; count only conversation 1's.
  const compacted = async () =>
    (await log.recent({ events: [Compacted] })).filter(({ data }) => data.conversation === 1)
  await until(async () => (await compacted()).length === 1)
  const [first] = await compacted()
  expect(first.data).toEqual({ conversation: 1, entry: expect.any(Number), reason: 'manual' })
  await server.harness.waitForIdle(context)
  expect(await compacted()).toHaveLength(1)
})

const landed = (entry: number, sha: string, base?: string) =>
  ({ entry, type: 'landed', sha, commits: 1, ...(base ? { base } : {}) }) as const

it('links each landing to its DiffsHub compare range, from its base or the landing before it', () => {
  const links = compareLinks(
    'github.com/hazat/ultimate',
    [
      landed(9, 'ccc', 'bbb'),
      { entry: 8, type: 'compacted' },
      landed(7, 'bbb'),
      landed(5, 'aaa'),
      landed(3, 'zzz'),
    ],
    undefined,
  ).map((event) => (event.type === 'landed' ? event.compare : event.type))
  expect(links).toEqual([
    'https://diffshub.com/hazat/ultimate/compare/bbb...ccc',
    'compacted',
    'https://diffshub.com/hazat/ultimate/compare/aaa...bbb',
    'https://diffshub.com/hazat/ultimate/compare/zzz...aaa',
    // The oldest listed landing without a base and no older one known: a count without a link.
    undefined,
  ])
  expect(
    compareLinks('github.com/hazat/ultimate', [landed(3, 'zzz')], 'yyy').map(
      (event) => event.type === 'landed' && event.compare,
    ),
  ).toEqual(['https://diffshub.com/hazat/ultimate/compare/yyy...zzz'])
})

it.concurrent('a late branched reaction leaves the title a branch chose since', async () => {
  const { server } = await echoFixture()
  const id = await branchFrom(server, { from: 1, prompt: 'Polish the sidebar' })
  await settled(server, id)
  await server.harness.commit(async (tx) => {
    delete (await tx.doc(Summaries, id)).generatedTitle
    ;(await tx.doc(Metadata, id)).title = 'Renamed sidebar'
  }, context)
  // As if the reaction came late: lineage's naming runs now, after the rename.
  const at = (await server.harness.snapshot(Branch, id, context))!.branch!.at
  const late = await server.harness.commit(
    (tx) => emit(tx, Branched, { id, from: 1, at, intent: 'Polish the sidebar' }),
    context,
  )
  await until(
    async () =>
      (await server.harness.snapshot(EventLog, ROOT_CONVERSATION_ID, context))!.cursors[
        'lineage/named'
      ] >= late.id,
  )
  expect((await server.harness.snapshot(Summaries, id, context))?.generatedTitle).toBeUndefined()
  expect((await server.harness.snapshot(Metadata, id, context))?.title).toBe('Renamed sidebar')
})

it.concurrent('keeps the whole prompt in the branch and one intent line in its marker', async () => {
  const { server, requests } = await echoFixture()
  const prompt =
    `Rework the sidebar\n\n${'Every detail of the plan goes here. '.repeat(200)}`.trim()
  const id = await branchFrom(server, { from: 1, prompt })
  await settled(server, id)
  const marker = (await server.root.context(context)).entries.findLast(
    (entry) => entry.kind === 'lineage.branched',
  )!
  const { intent } = marker.data as { intent: string }
  expect(intent).toBe(`${prompt.replace(/\s+/g, ' ').slice(0, 79)}…`)
  // The marker is for the reader: its model never sees it.
  expect(marker.model).toBeUndefined()
  // The whole prompt is the branch's own first input, and its branch doc keeps it.
  const asked = requests.map((messages) =>
    textOf(messages.findLast((message) => message.role === 'user')?.content),
  )
  expect(asked).toContain(prompt)
  expect((await server.harness.snapshot(Branch, id, context))?.branch?.intent).toBe(prompt)
})

it.concurrent('a given title names the branch and its marker until a summary renames it', async () => {
  const { server } = await echoFixture()
  const prompt =
    `Size: small, clear change.\n\n${'Every detail of the plan goes here. '.repeat(20)}`.trim()
  const id = await branchFrom(server, { from: 1, prompt, title: '  Branch\n titles  ' })
  await settled(server, id)
  // The title, on one line, names the branch and its marker; the prompt stays the branch's intent.
  const marker = (await server.root.context(context)).entries.findLast(
    (entry) => entry.kind === 'lineage.branched',
  )!
  const { at } = marker.data as { at: number }
  expect(marker.data).toEqual({ branch: id, at, intent: 'Branch titles' })
  expect((await server.harness.snapshot(Branch, id, context))?.branch?.intent).toBe(prompt)
  expect((await server.harness.snapshot(Metadata, id, context))?.title).toBe('Branch titles')
  // The given title counts as generated, which is what lets the summary replace it later (summary.ts).
  await until(
    async () =>
      (await server.harness.snapshot(Summaries, id, context))?.generatedTitle === 'Branch titles',
  )
  // A long title is cut like an intent line, at 60 characters.
  const long = await branchFrom(server, { from: 1, prompt: 'Work', title: 'x'.repeat(70) })
  expect((await server.harness.snapshot(Metadata, long, context))?.title).toBe(`${'x'.repeat(59)}…`)
})

it.concurrent('marks only the source of a branch of a branch, whose context starts at its prompt', async () => {
  const { server, requests } = await echoFixture()
  const first = await branchFrom(server, { from: 1, prompt: 'First line' })
  await settled(server, first)
  const answer = (
    await (await server.harness.conversation(first, context))!.context(context)
  ).entries.at(-1)!
  const nested = await branchFrom(server, { from: first, prompt: 'Go deeper' })
  await settled(server, nested)

  // The source keeps one display-only marker; conversation 1 keeps only its own branch's marker.
  const source = await (await server.harness.conversation(first, context))!.context(context)
  const marker = source.entries.at(-1)!
  expect(marker.kind).toBe('lineage.branched')
  expect(marker.model).toBeUndefined()
  expect(marker.data).toEqual({ branch: nested, at: answer.id, intent: 'Go deeper' })
  expect(
    (await server.root.context(context)).entries.flatMap((entry) =>
      entry.kind === 'lineage.branched' && entry.model === undefined
        ? [(entry.data as { branch: number }).branch]
        : [],
    ),
  ).toEqual([first])
  // The nested branch starts from its own prompt: nothing it forked reaches its model.
  const request = requests.find(
    (messages) =>
      textOf(messages.findLast((message) => message.role === 'user')?.content) === 'Go deeper',
  )!
  expect(said(request).map(([, text]) => text)).toEqual([
    `You are conversation #${nested}.`,
    'Go deeper',
  ])
})

it.concurrent('runs turns in conversation 1 and keeps notes as writes', async () => {
  const { server } = await echoFixture()
  const first = await branchFrom(server, { from: 1, prompt: 'Start' })
  await settled(server, first)
  // Conversation 1 is an ordinary conversation now: it accepts input and starts a run there.
  const input = await server.root.submit({ type: 'input', content: 'Run here' }, context)
  expect(input.id).toBeGreaterThan(0)
  await server.harness.waitForIdle(context)
  const view = await server.root.context(context)
  const own = view.entries.filter((entry) => entry.conversationId === ROOT_CONVERSATION_ID)
  expect(own.at(-1)!.model?.[0]).toMatchObject({ role: 'assistant' })
  // A note is a write, placed without a run of its own.
  const note = server.host.registry.snapshot().extension('lineage')!.tools![0]
  await note.execute(
    { to: 1, text: 'Landed something.' },
    { conversationId: first } as Parameters<typeof note.execute>[1],
    context,
  )
  const after = await server.root.context(context)
  expect(after.entries.at(-1)!.kind).toBe('lineage.note')
  expect(
    (await server.harness.snapshot(LiveDoc, ROOT_CONVERSATION_ID, context))?.run,
  ).toBeUndefined()
})

it.concurrent('delivers a branch’s prompt once when the process stops before it is submitted', async () => {
  const { server, home } = await echoFixture()
  // Without the prompt task's definition the task waits, as if the process went down right after creating the branch.
  const lineage = server.host.registry.snapshot().extension('lineage')!
  server.host.registry.install(
    defineExtension({
      ...lineage,
      tasks: lineage.tasks!.filter((task) => task.definition.name !== 'lineage.prompt'),
    }),
  )
  const id = await branchFrom(server, { from: 1, prompt: 'Survive a crash' })
  const prompts = (target: Server) =>
    target.harness.commit(
      async (tx) => (await tx.scanTasks({ conversationId: id, kind: 'lineage.prompt' }, 10)).items,
      context,
    )
  expect((await prompts(server)).map((task) => [task.input, task.state.status])).toEqual([
    [{ id, prompt: 'Survive a crash' }, 'pending'],
  ])
  expect(
    (await (await server.harness.conversation(id, context))!.context(context)).entries.filter(
      (entry) => entry.conversationId === id,
    ),
  ).toMatchObject([{ kind: 'pi.reset' }])
  await server.close()
  servers.splice(servers.indexOf(server), 1)

  const { server: reopened } = await echoFixture({ home })
  await until(async () => (await prompts(reopened))[0].state.status === 'terminal')
  const conversation = await settled(reopened, id)
  // A rerun of the delivery finds the submitted input by its request id.
  await conversation.submit(
    { type: 'input', content: 'Survive a crash', requestId: 'lineage:prompt' },
    context,
  )
  await conversation.waitForIdle(context)
  expect(said((await conversation.context(context)).messages)).toEqual([
    ['user', `You are conversation #${id}.`],
    ['user', 'Survive a crash'],
    ['assistant', 'echo Survive a crash'],
  ])
})

it.concurrent('defaults a branch to its source’s configuration', async () => {
  const { server } = await echoFixture()
  const model = { provider: 'faux', modelId: 'faux-1' }
  const other = await server.harness.createConversation(
    { ownership: { kind: 'ownerless' }, agent: { model, thinkingLevel: 'high' } },
    context,
  )
  await seedHead(server.harness, other.id)
  // Without a choice, the branch keeps its source's configuration while its model has a login here.
  const agentOf = async (id: ConversationId) =>
    (await server.harness.conversation(id, context))!.agent(context)
  const followed = await branchFrom(server, { from: other.id, prompt: 'Follow B' })
  expect(await agentOf(followed)).toMatchObject({ model, thinkingLevel: 'high' })
  await settled(server, followed)
})

it.concurrent('starts a branch from its prompt alone, with the memory read by tool', async () => {
  const { server, requests } = await echoFixture()
  // A project with a memory: a branch used to start from a brief of it.
  await server.harness.commit(
    (tx) =>
      applyMemoryOps(tx, [
        { op: 'add', slug: 'pnpm-only', kind: 'decision', line: 'Use pnpm', body: 'Never npm.' },
      ]),
    context,
  )
  const id = await branchFrom(server, { from: 1, prompt: 'Read the memory' })
  await settled(server, id)
  const request = requests.find(
    (messages) =>
      textOf(messages.findLast((message) => message.role === 'user')?.content) ===
      'Read the memory',
  )!
  // Its context is its prompt and its instructions: no inherited entry, no memory brief.
  expect(said(request).map(([role]) => role)).toEqual(['user', 'user'])
  expect(said(request)[0][1]).toBe(`You are conversation #${id}.`)
  expect(JSON.stringify(request)).not.toContain('project_memory')
  // The prompt section names the source, points at `memory`, and holds no tally text.
  const prompt = (await section(server, id))!
  expect(prompt).toContain('Branched from #1 at entry')
  expect(prompt).toContain('`memory {read: slug}`')
  expect(prompt).not.toContain('tally')
  expect(prompt).not.toContain('abstract')
})

it.concurrent('does not inherit an old tally into a branch of a project without memories', async () => {
  const { server, requests } = await echoFixture()
  const tallyDoc = server.host.doc('lineage.tally')
  expect(tallyDoc).toBeDefined()
  // The old tally, populated as the project had it: a branch node and an abstract it would have inherited.
  await server.harness.commit(async (tx) => {
    const tally = await tx.doc(tallyDoc!, ROOT_CONVERSATION_ID)
    Object.assign(tally, {
      abstracts: { 7: { anchor: 1, at: 1, text: 'Ask: old work' } },
      since: 1,
    })
    await tx.appendEntry(ROOT_CONVERSATION_ID, {
      kind: 'lineage.branched',
      data: { branch: 7, at: 1, intent: 'Old work' },
      model: [{ role: 'user', content: '#7 started from #1/1: Old work', timestamp: 1 }],
    })
  }, context)
  const id = await branchFrom(server, { from: 1, prompt: 'Fresh work' })
  await settled(server, id)
  const request = requests.find(
    (messages) =>
      textOf(messages.findLast((message) => message.role === 'user')?.content) === 'Fresh work',
  )!
  expect(JSON.stringify(request)).not.toContain('Old work')
  expect(JSON.stringify(request)).not.toContain('project_memory')
  expect(said(request).map(([, text]) => text)).toEqual([
    `You are conversation #${id}.`,
    'Fresh work',
  ])
})

it.concurrent('writes neither lineage.roots nor lineage.tally when a branch starts or lands', async () => {
  const { server } = await echoFixture()
  const rootsDoc = server.host.doc('lineage.roots')!
  const tallyDoc = server.host.doc('lineage.tally')!
  const read = async () => {
    const { entries } = await server.root.context(context)
    return server.harness.commit(
      async (tx) => ({
        roots: JSON.stringify(await tx.doc(rootsDoc, ROOT_CONVERSATION_ID)),
        tally: JSON.stringify(await tx.doc(tallyDoc, ROOT_CONVERSATION_ID)),
        entries: entries.map((entry) => entry.id),
      }),
      context,
    )
  }
  const before = await read()
  const branch = await branchFrom(server, { from: 1, prompt: 'Land me' })
  await settled(server, branch)
  await until(async () => (await server.root.context(context)).entries.length > 0)
  const started = await read()
  expect(started.roots).toBe(before.roots)
  expect(started.tally).toBe(before.tally)
  // A landing writes neither document either: its note arrives in conversation 1.
  await server.harness.commit(
    (tx) =>
      emit(tx, SubmissionLanded, {
        submission: 'scope-probe',
        conversationId: branch,
        at: 3,
        sha: 'abcdef0123',
        base: '0123456789',
        target: 'main',
        lander: 2,
        divergence: 'None',
        title: 'Land me',
        commits: [{ sha: 'abcdef0', subject: 'feat: land me' }],
        commitCount: 1,
        paths: ['landed.txt'],
      }),
    context,
  )
  await until(async () =>
    (await server.root.context(context)).entries.some((entry) => entry.kind === 'lineage.note'),
  )
  const afterLanding = await read()
  expect(afterLanding.roots).toBe(before.roots)
  expect(afterLanding.tally).toBe(before.tally)
})

it.concurrent('forks a branch tool call before the message that made it and marks only its source', async () => {
  const { server } = await echoFixture()
  // The source's newest entry is the assistant message whose tool call starts the branch.
  const source = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  const before = await server.harness.commit(async (tx) => {
    await tx.appendEntry(source, {
      kind: 'pi.user',
      model: [{ role: 'user', content: 'Start a branch', timestamp: 1 }],
    })
    return (await tx.appendEntry(source, { kind: 'test.point', data: {} })).id
  }, context)
  const message = await server.harness.commit(
    async (tx) =>
      (
        await tx.appendEntry(source, {
          kind: 'pi.assistant',
          model: [fauxAssistantMessage([fauxToolCall('branch', {})])],
        })
      ).id,
    context,
  )
  const tool = server.host.registry
    .snapshot()
    .extension('coding-workflow')!
    .tools!.find((candidate) => candidate.name === 'branch')!
  // A live task of its own, as the run that called the tool has: the tool records its receipts under it.
  const holding = Promise.withResolvers<void>()
  const hold = defineTask<null, { phase: 'wait' }, null>({
    name: 'lineage-test.hold',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async (_task, runtime, caller) => {
        await holding.promise
        return runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          caller,
        )
      },
    },
    abort: (_task, runtime, caller) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), caller),
  })
  server.host.registry.install(defineExtension({ name: 'lineage-test', tasks: [hold] }))
  const task = await server.harness.commit(
    (tx) =>
      tx.createTask(hold, null, {
        conversationId: source,
        ownership: { kind: 'conversation' },
        background: true,
      }),
    context,
  )
  const memos = new Map<string, unknown>()
  const api = {
    conversationId: source,
    taskId: task,
    callId: 'call-1',
    memo: async (key: string, value?: unknown, ctx?: unknown) =>
      ctx === undefined ? memos.get(key) : (memos.set(key, value), value),
    commit: (change: Parameters<typeof server.harness.commit>[0]) =>
      server.harness.commit(change, context),
  } as unknown as Parameters<typeof tool.execute>[1]
  const result = await tool.execute({ prompt: 'Work it', isolated: false }, api, context)
  holding.resolve()
  const id = Number(/#(\d+)/.exec(textOf(result.output))![1]) as ConversationId
  expect(id).toBeGreaterThan(0)
  const view = await (await server.harness.conversation(id, context))!.context(context)
  // The branch stores nothing of the message that called the tool, and starts at the entry before it.
  expect(view.entries.some((entry) => entry.id === message)).toBe(false)
  expect(view.entries.some((entry) => entry.kind === 'pi.assistant')).toBe(false)
  expect(view.entries.at(-1)).toMatchObject({ kind: 'pi.reset' })
  // Only the source conversation gets the display-only marker.
  const marker = (
    await (await server.harness.conversation(source, context))!.context(context)
  ).entries.at(-1)!
  expect(marker.kind).toBe('lineage.branched')
  expect(marker.model).toBeUndefined()
  expect((marker.data as { at: number }).at).toBe(before)
})
