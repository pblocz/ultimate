import { expect, it } from 'vitest'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { EventFeed } from '@ultimate/server/events.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { fixture } from './fixture.ts'
import type { Server } from './fixture.ts'
import {
  applyMemoryOps,
  Memory,
  MEMORY_LIMIT,
  MEMORIZE_TOKENS,
  Memorized,
  normalizeMemoryOp,
  parseMemoryOps,
} from '../memory.ts'
import { userActions } from '../server.ts'

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

const memories = async (server: Server) =>
  (await server.harness.snapshot(Memory, ROOT_CONVERSATION_ID, context))?.memories ?? {}
const apply = (server: Server, ops: unknown[]) =>
  server.harness.commit((tx) => applyMemoryOps(tx, ops, Date.UTC(2026, 9, 21)), context)
const add = (slug: string, line = `About ${slug}`) => ({
  op: 'add',
  slug,
  kind: 'fact',
  line,
  body: `${line}, in full.`,
})
const tool = (server: Server, name: string) =>
  server.host.registry
    .snapshot()
    .extension('memory')!
    .tools!.find((candidate) => candidate.name === name)!
const run = async (server: Server, name: string, args: object, caller: number) => {
  const found = tool(server, name)
  const api = {
    conversationId: caller,
    commit: (change: Parameters<typeof server.harness.commit>[0]) =>
      server.harness.commit(change, context),
  } as unknown as Parameters<typeof found.execute>[1]
  const result = await found.execute(args, api, context)
  return textOf(result.output)
}
/** The standing @ultimate conversation, which alone writes the project memory. */
const standing = async (server: Server) => {
  const { result, error } = await server.call('subagents', 'standing', { name: 'ultimate' })
  if (error) throw new Error(error)
  return result as number
}
const other = async (server: Server) =>
  (await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)).id

it.concurrent('applies memory ops atomically and holds the cap', async () => {
  const { server } = await fixture()
  expect(await apply(server, [add('pnpm'), add('node')])).toBe(
    'Added pnpm, node in the project memory.',
  )
  expect(
    await apply(server, [
      { op: 'update', slug: 'pnpm', line: 'Use pnpm 11' },
      { op: 'delete', slug: 'node' },
    ]),
  ).toBe('updated pnpm; deleted node in the project memory.')
  expect(await memories(server)).toEqual({
    pnpm: {
      kind: 'fact',
      line: 'Use pnpm 11',
      body: 'About pnpm, in full.',
      updated: Date.UTC(2026, 9, 21),
    },
  })

  // Any invalid op refuses the whole batch: the valid add before it is not written either.
  for (const [ops, error] of [
    [[add('fine'), add('pnpm')], 'pnpm exists'],
    [[add('fine'), { op: 'update', slug: 'missing', line: 'x' }], 'no memory missing'],
    [[add('fine'), { op: 'delete', slug: 'missing' }], 'no memory missing'],
    [[add('fine'), add('Bad_Slug')], 'slug must match'],
    [[add('fine'), add('long', 'x'.repeat(121))], 'line is 121 characters; it must be at most 120'],
    [[add('fine'), { ...add('multi'), line: 'one\ntwo' }], 'one non-empty line'],
    [
      [add('fine'), { ...add('big'), body: 'x'.repeat(2001) }],
      'body is 2001 characters; it must be at most 2000',
    ],
    [[add('fine'), { ...add('odd'), kind: 'opinion' }], 'kind must be'],
  ] as const)
    await expect(apply(server, [...ops])).rejects.toThrow(error)
  expect(Object.keys(await memories(server))).toEqual(['pnpm'])

  // At the cap a further add refuses; a delete and an add in one batch pass.
  await apply(
    server,
    Array.from({ length: MEMORY_LIMIT - 1 }, (_, index) => add(`m-${index}`)),
  )
  expect(Object.keys(await memories(server))).toHaveLength(MEMORY_LIMIT)
  await expect(apply(server, [add('one-more')])).rejects.toThrow('exceed the limit of 150')
  await apply(server, [{ op: 'delete', slug: 'm-0' }, add('one-more')])
  const after = await memories(server)
  expect(Object.keys(after)).toHaveLength(MEMORY_LIMIT)
  expect(after['one-more']).toBeDefined()
  expect(after['m-0']).toBeUndefined()
})

it('finds the one batch of ops in a memorize answer, wrapped or not', () => {
  const ops = [
    { op: 'delete', slug: 'pnpm' },
    { op: 'update', slug: 'git', body: 'a {b} [c]' },
  ]
  const json = JSON.stringify({ ops })
  for (const answer of [
    json,
    `\`\`\`json\n${json}\n\`\`\``,
    `Here is the batch:\n\`\`\`json\n${json}\n\`\`\`\nDone.`,
    `Here is the batch: ${json} — two memories change.`,
    JSON.stringify({ ops, reason: 'the landing replaced pnpm' }),
    JSON.stringify(ops),
    `Ops: ${JSON.stringify(ops)}`,
  ])
    expect(parseMemoryOps(answer)).toEqual(ops)
  expect(parseMemoryOps('{"ops":[]}\nNothing here is worth remembering.')).toEqual([])
  for (const answer of [
    'null',
    '{"op":"delete","slug":"pnpm"}',
    'Sure! Here are the ops: none',
    `\`\`\`json\n${json}\n\`\`\`\n\`\`\`json\n{"ops":[]}\n\`\`\``,
    `${json}\n${json}`,
  ])
    expect(() => parseMemoryOps(answer)).toThrow('expected {"ops": [...]}')
  // A raw newline inside a string is not JSON; the reason names the JSON error so the retry can fix it.
  expect(() => parseMemoryOps('{"ops":[{"op":"update","slug":"git","body":"a\nb"}]}')).toThrow(
    /not valid JSON: .*control character/i,
  )
})

it('normalises what a landing writes: long lines and bodies are cut, slugs kebab-cased', () => {
  const words = (count: number) => Array.from({ length: count }, (_, i) => `w${i}`).join(' ')
  const exact = 'x'.repeat(120)
  expect(normalizeMemoryOp({ op: 'update', slug: 'ok', line: exact })).toEqual({
    op: 'update',
    slug: 'ok',
    line: exact,
  })
  // One over the limit cuts at the last word boundary that fits, ending with an ellipsis.
  const spaced = `${words(30)} ${'y'.repeat(121 - words(30).length - 1)}`
  expect(spaced).toHaveLength(121)
  expect(normalizeMemoryOp({ op: 'update', slug: 'ok', line: spaced })).toEqual({
    op: 'update',
    slug: 'ok',
    line: `${words(30)}…`,
  })
  // Without a usable space the cut is hard, still within the limit.
  const solid = normalizeMemoryOp({ op: 'update', slug: 'ok', line: 'z'.repeat(140) }) as {
    line: string
  }
  expect(solid.line).toBe(`${'z'.repeat(119)}…`)
  expect(solid.line).toHaveLength(120)
  // Whitespace collapses to one line first; a body is cut at its own limit; a bad slug is kebab-cased.
  expect(
    normalizeMemoryOp({
      op: 'add',
      slug: 'Pnpm Only!',
      kind: 'fact',
      line: '  two\n  lines\there ',
      body: `${words(400)} ${'b'.repeat(2000)}`,
    }),
  ).toEqual({
    op: 'add',
    slug: 'pnpm-only',
    kind: 'fact',
    line: 'two lines here',
    body: `${words(400)}…`,
  })
  // What is not a string, or not an object, passes through for applyMemoryOps to refuse.
  expect(normalizeMemoryOp({ op: 'delete', slug: 7 })).toEqual({ op: 'delete', slug: 7 })
  expect(normalizeMemoryOp('nope')).toBe('nope')
})

it.concurrent('registers memory and remember on the memory extension with no root argument', async () => {
  const { server } = await fixture()
  const snapshot = server.host.registry.snapshot()
  expect(
    snapshot
      .extension('memory')!
      .tools!.map((candidate) => candidate.name)
      .toSorted(),
  ).toEqual(['memory', 'remember'])
  expect(snapshot.extension('lineage')!.tools!.map((candidate) => candidate.name)).not.toContain(
    'memory',
  )
  expect(snapshot.extension('lineage')!.tools!.map((candidate) => candidate.name)).not.toContain(
    'remember',
  )
  expect(JSON.stringify(tool(server, 'memory').parameters)).not.toContain('"root"')
  expect(JSON.stringify(tool(server, 'memory').parameters)).toContain('"read"')
  expect(JSON.stringify(tool(server, 'remember').parameters)).not.toContain('"root"')
  expect(JSON.stringify(tool(server, 'remember').parameters)).toContain('"ops"')
})

it.concurrent('reads memories with memory; only @ultimate writes them with remember', async () => {
  const { server } = await fixture()
  const branch = await other(server)
  expect(await run(server, 'memory', {}, branch)).toBe('The project has no memories yet.')
  // A branch finds the deferred tool with tool_search, so the call itself is refused.
  await expect(run(server, 'remember', { ops: [add('pnpm')] }, branch)).rejects.toThrow(
    'Only @ultimate writes project memory',
  )
  expect(await memories(server)).toEqual({})
  const ultimate = await standing(server)
  expect(
    await run(
      server,
      'remember',
      { ops: [add('pnpm'), { ...add('lint'), source: '#2/3' }] },
      ultimate,
    ),
  ).toBe('Added pnpm, lint in the project memory.')
  expect(await run(server, 'memory', {}, ultimate)).toMatch(/^The project's memory \(2\):/)
  await expect(
    run(server, 'remember', { ops: [add('new'), { op: 'delete', slug: 'gone' }] }, ultimate),
  ).rejects.toThrow('no memory gone')
  expect(Object.keys(await memories(server)).toSorted()).toEqual(['lint', 'pnpm'])
  expect(await run(server, 'memory', {}, branch)).toMatch(
    /^The project's memory \(2\):\nlint \[fact\] — About lint \(updated \d{4}-\d\d-\d\d\)\npnpm \[fact\]/,
  )
  expect(await run(server, 'memory', { read: 'lint' }, branch)).toMatch(
    /^lint \[fact\] — About lint \(updated [\d-]+\)\nSource: #2\/3\n\nAbout lint, in full\.$/,
  )
  await expect(run(server, 'memory', { read: 'nope' }, branch)).rejects.toThrow('no memory nope')
})

it.concurrent('refuses remember while no standing coordinator is bound', async () => {
  const { server } = await fixture({
    settings: { extensions: { disable: ['web', 'update', 'supercoordinator'] } },
  })
  const caller = await other(server)
  await expect(run(server, 'remember', { ops: [add('pnpm')] }, caller)).rejects.toThrow(
    'Writing project memory needs the standing coordinator',
  )
})

it.concurrent('serves the memory service read and batch write for other extensions', async () => {
  const { server } = await fixture()
  expect((await server.call('memory-probe', 'memoriesOf', {})).result).toEqual({})
  const wrote = await server.call('memory-probe', 'remember', {
    ops: [add('served')],
    now: Date.UTC(2026, 9, 21),
  })
  expect(wrote).toEqual({ result: 'Added served in the project memory.' })
  expect((await server.call('memory-probe', 'memoriesOf', {})).result).toEqual({
    served: {
      kind: 'fact',
      line: 'About served',
      body: 'About served, in full.',
      updated: Date.UTC(2026, 9, 21),
    },
  })
})

it.concurrent('keeps memories a project stored in its lineage.memory document', async () => {
  const { server } = await fixture()
  const doc = server.host.doc('lineage.memory')!
  const before = Date.UTC(2020, 0, 2)
  await server.harness.commit(async (tx) => {
    Object.assign(await tx.doc(doc, ROOT_CONVERSATION_ID), {
      memories: {
        'old-fact': {
          kind: 'fact',
          line: 'Kept from before',
          body: 'The project keeps this.',
          source: '#2/3',
          updated: before,
        },
      },
    })
  }, context)
  const ultimate = await standing(server)
  expect(await run(server, 'memory', { read: 'old-fact' }, ultimate)).toBe(
    'old-fact [fact] — Kept from before (updated 2020-01-02)\nSource: #2/3\n\nThe project keeps this.',
  )
  expect(
    await run(
      server,
      'remember',
      { ops: [{ op: 'update', slug: 'old-fact', line: 'Kept and changed' }] },
      ultimate,
    ),
  ).toBe('updated old-fact in the project memory.')
  const updated = (await memories(server))['old-fact']
  expect(updated).toMatchObject({ line: 'Kept and changed', body: 'The project keeps this.' })
  expect(updated.updated).toBeGreaterThan(before)
})

it.concurrent('forgets one memory from the user action, refuses an agent and fails on an unknown slug', async () => {
  const { server } = await fixture()
  expect(userActions).toEqual(['forget'])
  await apply(server, [add('lint'), add('docs')])
  expect(await server.call('memory', 'forget', { slug: 'lint' })).toEqual({
    result: { summary: 'deleted lint in the project memory.' },
  })
  expect(Object.keys(await memories(server))).toEqual(['docs'])
  // A slug that is not a string is refused before a stored memory of that number could be deleted.
  await apply(server, [add('7')])
  expect(await server.call('memory', 'forget', { slug: 'missing' })).toEqual({
    error: 'The project has no memory missing',
  })
  expect(await server.call('memory', 'forget', { slug: 7 })).toEqual({
    error: 'The project has no memory 7',
  })
  expect(Object.keys(await memories(server)).toSorted()).toEqual(['7', 'docs'])
  // What the user decides stays out of an agent's reach, as codemode calls it for a conversation.
  const refused = await server.call('memory-probe', 'askAsAgent', {
    extension: 'memory',
    action: 'forget',
    args: { slug: 'docs' },
  })
  expect(refused.error).toContain('memory/forget is a user-only action')
  expect(Object.keys(await memories(server)).toSorted()).toEqual(['7', 'docs'])
})

/** A fixture whose distiller answers `state.memorize` and is counted, and whose compaction waits on `gate`. */
async function memorizeFixture(settings?: Record<string, unknown>) {
  const state = {
    memorize: '{"ops":[]}',
    // Answers to the next distillations, before `memorize`; `length` ends one cut off at the output budget.
    queued: [] as (string | { text: string; stopReason: 'length' })[],
    asked: [] as string[],
    // The output budget of each distillation request.
    budgets: [] as (number | undefined)[],
    // Holds a distillation's request until it resolves.
    gate: undefined as Promise<void> | undefined,
  }
  const route = (faux: FauxProviderHandle): FauxResponseFactory => {
    const respond: FauxResponseFactory = async (transcript, options) => {
      faux.appendResponses([respond])
      const [system, first] = transcript.messages
      if (textOf(system?.content).startsWith('You keep a software')) {
        state.asked.push(textOf(first?.content))
        state.budgets.push(options?.maxTokens)
        const answer = state.queued.shift() ?? state.memorize
        return typeof answer === 'string'
          ? fauxAssistantMessage(answer)
          : fauxAssistantMessage(answer.text, { stopReason: answer.stopReason })
      }
      if (textOf(system?.content).startsWith('You condense')) await state.gate
      // Titles, reply summaries and compactions carry a system prompt of their own.
      if (textOf(system?.content)) return fauxAssistantMessage('{}')
      const last = transcript.messages.findLast((message) => message.role === 'user')
      return fauxAssistantMessage(`echo ${textOf(last?.content)}`)
    }
    return respond
  }
  const opened = await fixture({ userSettings: settings, route })
  return { ...opened, state }
}

/** The note text of a landing, as the lander's note carries it: the 7-character sha and the target. */
const noteOf = (submission: string) => `Landed ${submission}abcde on main`
const memorizeTasks = (server: Server) =>
  server.harness.commit(
    async (tx) =>
      (await tx.scanTasks({ conversationId: ROOT_CONVERSATION_ID, kind: 'lineage.memorize' }, 500))
        .items,
    context,
  )
const settledTasks = async (server: Server, count: number) => {
  await until(async () => {
    const tasks = await memorizeTasks(server)
    return tasks.length === count && tasks.every((task) => task.state.status === 'terminal')
  })
  for (const task of await memorizeTasks(server))
    expect(task.state).toMatchObject({ outcome: { status: 'completed' } })
}
const land = (server: Server, input: Record<string, unknown>) =>
  server.call('memory-probe', 'landingMemory', input)

it.concurrent('distils each landing into memory once and writes nothing from a refused answer', async () => {
  const { server, state } = await memorizeFixture()
  const chat = await other(server)
  await apply(server, [add('old-tool', 'Uses old-tool')])
  state.memorize = `\`\`\`json\n${JSON.stringify({
    ops: [
      { op: 'delete', slug: 'old-tool' },
      {
        op: 'add',
        slug: 'new-tool',
        kind: 'decision',
        line: 'Use new-tool',
        body: 'old-tool was replaced by new-tool.',
      },
    ],
  })}\n\`\`\``
  const landing = (submission: string, from: number) => ({
    submission,
    from,
    at: 3,
    note: noteOf(submission),
  })
  // What the submitter said it was doing: the distiller reads it in place of the abstract it lost.
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Summaries, chat)).summary = 'It polishes the sidebar.'
  }, context)
  await land(server, landing('s1', chat))
  await settledTasks(server, 1)
  expect(await memories(server)).toEqual({
    'new-tool': {
      kind: 'decision',
      line: 'Use new-tool',
      body: 'old-tool was replaced by new-tool.',
      source: `#${chat}/3`,
      updated: expect.any(Number),
    },
  })
  // The model read the landing, the submitter's summary, and the memory with bodies.
  expect(state.asked).toHaveLength(1)
  expect(state.asked[0]).toContain('Landed s1abcde on main')
  expect(state.asked[0]).toContain("Submitter's summary:\nIt polishes the sidebar.")
  expect(state.asked[0]).toContain('old-tool [fact] — Uses old-tool')

  // The same landing again starts no second task, so its ops apply once.
  await land(server, landing('s1', chat))
  await server.harness.waitForIdle(context)
  expect(await memorizeTasks(server)).toHaveLength(1)

  // A batch applyMemoryOps refuses is asked once more with the reason; a valid retry is written.
  state.queued.push(
    JSON.stringify({ ops: [{ ...add('retried', 'An opinion'), kind: 'opinion' }] }),
    JSON.stringify({ ops: [add('retried', 'Short enough')] }),
  )
  await land(server, landing('retry', chat))
  await settledTasks(server, 2)
  expect(state.asked).toHaveLength(3)
  expect(state.asked[2]).toContain('Op 1: kind must be decision, fact or lesson')
  expect(state.asked[2]).toContain('An opinion')
  expect((await memories(server)).retried).toMatchObject({ line: 'Short enough' })
  // Distillation asks with a budget far over a summary's 2048 tokens, which batches of long bodies ran out of.
  expect(state.budgets.every((budget) => budget! > 2048)).toBe(true)

  // A line over 120 characters, which the model keeps writing on a retry too, is cut short and written the first
  // time, so there is no retry and no notice.
  const long = `${'word '.repeat(27)}and-then-some-more`
  expect(long).toHaveLength(153)
  state.memorize = JSON.stringify({ ops: [add('long', long)] })
  await land(server, landing('long', chat))
  await settledTasks(server, 3)
  expect(state.asked).toHaveLength(4)
  expect((await memories(server)).long).toMatchObject({
    line: `${'word '.repeat(22)}word…`,
    body: `${long}, in full.`,
  })
  const notices = async () =>
    ((await server.harness.snapshot(EventFeed, ROOT_CONVERSATION_ID, context))?.events ?? [])
      .filter((event) => event.name === 'ultimate.notice')
      .map((event) => event.data as { extension: string; message: string })
      .filter((data) => data.extension === 'memory')
      .map((data) => data.message)
  expect(await notices()).toEqual([])

  // An answer cut off at the output budget is asked again, told so; the shorter retry is written.
  state.queued.push(
    { text: '{"ops":[{"op":"add","slug":"cut","kind":"fact","line":"Cut', stopReason: 'length' },
    JSON.stringify({ ops: [add('cut', 'Cut short, retried')] }),
  )
  await land(server, landing('cut', chat))
  await settledTasks(server, 4)
  expect(state.asked).toHaveLength(6)
  expect(state.asked[5]).toContain(
    `the answer was cut off at the output limit of ${MEMORIZE_TOKENS} tokens, reasoning included: answer with fewer, shorter ops`,
  )
  expect((await memories(server)).cut).toMatchObject({ line: 'Cut short, retried' })

  // An empty batch with commentary writes nothing and is not retried, so it leaves no notice.
  state.memorize = '{"ops":[]}\nNothing here is worth remembering.'
  await land(server, landing('empty', chat))
  await settledTasks(server, 5)
  expect(state.asked).toHaveLength(7)

  // A malformed answer, and a batch applyMemoryOps refuses, write nothing, retried or not.
  const before = await memories(server)
  state.memorize = 'Sure! Here are the ops: none'
  await land(server, landing('s2', chat))
  await settledTasks(server, 6)
  state.memorize = JSON.stringify({
    ops: [
      { op: 'add', slug: 'fine', kind: 'fact', line: 'Fine', body: 'Fine.' },
      { op: 'update', slug: 'missing', line: 'x' },
    ],
  })
  await land(server, landing('s3', chat))
  await settledTasks(server, 7)
  expect(state.asked).toHaveLength(11)
  expect(state.asked[10]).toContain('Op 2: no memory missing')
  expect(await memories(server)).toEqual(before)
  await until(async () => (await notices()).length === 2)
  expect(await notices()).toEqual([
    expect.stringContaining(
      'Memory from landing s2 was not written: Error: expected {"ops": [...]}',
    ),
    expect.stringContaining(
      'Memory from landing s3 was not written: Error: Op 2: no memory missing',
    ),
  ])

  // Receipts are never evicted: after more than 100 further landings, the first again starts no task.
  state.memorize = '{"ops":[]}'
  for (let index = 0; index < 101; index++) await land(server, landing(`bulk-${index}`, chat))
  await settledTasks(server, 108)
  await land(server, landing('s1', chat))
  await server.harness.waitForIdle(context)
  expect(await memorizeTasks(server)).toHaveLength(108)
})

it.concurrent('updates the memory once per landing, however many times a landing asks', async () => {
  const { server, state } = await memorizeFixture()
  const chat = await other(server)
  state.memorize = JSON.stringify({ ops: [add('landed-fact', 'The landing decided this')] })
  // What the lander asks for after a landing: the submission keys the update, and the note is what the model reads.
  const update = (submission: string) =>
    land(server, { submission, from: chat, at: 3, note: 'Landed abc1234 on main' })
  await update('s1')
  await update('s1')
  await settledTasks(server, 1)
  const tasks = await memorizeTasks(server)
  expect(tasks[0]).toMatchObject({
    kind: 'lineage.memorize',
    conversationId: ROOT_CONVERSATION_ID,
    background: true,
  })
  expect(state.asked).toHaveLength(1)
  expect(state.asked[0]).toContain(`Source for new or changed memories: #${chat}/3`)
  expect(state.asked[0]).toContain('Landed abc1234 on main')
  expect((await memories(server))['landed-fact']).toMatchObject({
    kind: 'fact',
    line: 'The landing decided this',
  })
  // A stored receipt for the submission starts no second task either.
  const receipt = await server.harness.snapshot(Memorized, ROOT_CONVERSATION_ID, 's1', context)
  expect(receipt?.task).toBeDefined()
  await update('s1')
  await server.harness.waitForIdle(context)
  expect(await memorizeTasks(server)).toHaveLength(1)
  // Another landing is another update.
  state.memorize = '{"ops":[]}'
  await update('s2')
  await settledTasks(server, 2)
  expect(state.asked).toHaveLength(2)
})

it.concurrent('runs a stored pending lineage.memorize task to completion', async () => {
  const { server, state } = await memorizeFixture()
  const chat = await other(server)
  state.memorize = JSON.stringify({ ops: [add('stored-task', 'A pending task finished it')] })
  // A task stored under the kind the memory distillation has always had, as a project keeps one across the update.
  const definition = server.host.registry.snapshot().task('lineage.memorize')!
  const id = await server.harness.commit(
    (tx) =>
      tx.createTask(
        definition as never,
        {
          root: ROOT_CONVERSATION_ID,
          submission: 'stored',
          from: chat,
          at: 3,
          note: noteOf('stored'),
        },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      ),
    context,
  )
  await server.harness.waitForTask(id, context)
  expect((await memories(server))['stored-task']).toMatchObject({
    line: 'A pending task finished it',
    source: `#${chat}/3`,
  })
})

it.concurrent('completes a landing task without asking when no summary model runs', async () => {
  const { server, state } = await memorizeFixture({ summaryModel: 'unavailable/test' })
  const chat = await other(server)
  state.memorize = JSON.stringify({ ops: [add('never')] })
  await land(server, { submission: 's1', from: chat, at: 3, note: noteOf('s1') })
  await settledTasks(server, 1)
  expect(state.asked).toEqual([])
  expect(await memories(server)).toEqual({})
})

it.concurrent('exposes no root in the memory tools: memory, remember and forget', async () => {
  const { server } = await fixture()
  const schemaOf = (name: string) => JSON.stringify(tool(server, name).parameters)
  expect(schemaOf('memory')).not.toContain('"root"')
  expect(schemaOf('remember')).not.toContain('"root"')
  // `forget` is an action, and it reads no root either: a root in its arguments changes nothing.
  await apply(server, [add('lint'), add('docs')])
  expect(await server.call('memory', 'forget', { root: 2, slug: 'lint' })).toEqual({
    result: { summary: 'deleted lint in the project memory.' },
  })
  expect(Object.keys(await memories(server))).toEqual(['docs'])
})
