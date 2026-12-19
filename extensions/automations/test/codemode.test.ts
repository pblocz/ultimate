/** The codemode action: a script runs as the one tool call of a new conversation, with no model turn. */
import { AgentDoc } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import type { AutomationListItem, KindsSummary, Run } from '../types.ts'
import { until as waitFor } from '@ultimate/test/helpers.ts'
import { fixture } from './fixture.ts'
import type { Fixture } from './fixture.ts'

/** Wait without advancing the fixture's fake clock: the codemode sandbox deadline runs on the wall clock. */
const until = (test: () => boolean | Promise<boolean>, timeout = 7000) => waitFor(test, timeout)

const only = async (f: Fixture) => (await f.records())[0]
const recordOf = async (f: Fixture, id: string) =>
  (await f.records()).find((record) => record.id === id)!
const lastRun = async (f: Fixture) => (await only(f)).runs.at(-1)!

/** Every live task of the fixture harness, from its task graph. */
async function tasksOf(f: Fixture) {
  const observation = await f.opened.harness.observeTaskGraph(
    { advance: () => {}, end: () => {} },
    context,
  )
  try {
    return Object.values(observation.value.tasks)
  } finally {
    observation.detach()
  }
}

async function childTools(f: Fixture, run: Run) {
  const child = (await f.opened.harness.conversation(run.conversationId!, context))!
  return (await child.agent(context)).tools.map((tool) => tool.name)
}

async function create(f: Fixture, action: Record<string, unknown>, name = 'Codemode check') {
  return (await f.action('create', {
    name,
    trigger: { kind: 'schedule', every: '1h' },
    action: action as never,
  })) as AutomationListItem & { words: { action: string } }
}

/** Fire once and wait for that run to settle. */
async function fire(f: Fixture, id: string) {
  const before = (await recordOf(f, id)).runs.length
  await f.action('run', { id })
  await until(async () => {
    const runs = (await recordOf(f, id)).runs
    return runs.length > before && runs.at(-1)!.outcome !== 'running'
  })
  return (await recordOf(f, id)).runs.at(-1)!
}

it('lists the codemode action kind with its script and agent fields', async () => {
  const f = await fixture()
  const kinds = (await f.action('kinds')) as KindsSummary
  expect(kinds.actions.find((action) => action.kind === 'codemode')).toEqual({
    kind: 'codemode',
    label: 'Run a codemode script',
    help: 'One new conversation per fire. The script runs with the tools of the chosen agent, and no model turn. A fire during its own previous run is recorded as skipped.',
    fields: [
      {
        name: 'script',
        label: 'Script',
        control: 'textarea',
        required: true,
        placeholder: 'The JavaScript function body to run',
      },
      {
        name: 'agent',
        label: 'Agent',
        control: 'text',
        placeholder: 'a definition name; empty copies the main agent',
      },
    ],
  })
})

it('runs a script in a new automation conversation with no model request', async () => {
  const f = await fixture()
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(AgentDoc, f.opened.root.id)).cwd = '/custom/cwd'
  }, context)
  const created = await create(f, { kind: 'codemode', script: "text('script output')" })
  expect(created.words.action).toBe('runs a codemode script')
  const started = (await f.action('run', { id: created.id })) as Run
  expect(started.outcome).toBe('running')
  await until(async () => (await lastRun(f)).outcome === 'done')
  const run = await lastRun(f)
  expect(run).toMatchObject({ outcome: 'done', output: 'script output' })
  expect(run.finishedAt).toEqual(expect.any(Number))
  const child = (await f.opened.harness.conversation(run.conversationId!, context))!
  const metadata = await f.opened.harness.snapshot(Metadata, child.id, context)
  expect(metadata?.label).toBe('automation')
  expect(metadata?.title).toBe(`Codemode check · ${new Date(run.firedAt).toLocaleString()}`)
  expect((await child.agent(context)).cwd).toBe('/custom/cwd')
  const assistant = (await child.context(context)).entries.find(
    (entry) => entry.kind === 'pi.assistant',
  )?.model?.[0]
  expect(assistant).toMatchObject({
    role: 'assistant',
    api: 'automation',
    provider: 'automation',
    model: 'codemode',
    stopReason: 'toolUse',
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    content: [
      { type: 'toolCall', name: 'codemode', arguments: { code: "text('script output')" } },
    ],
  })
  expect(assistant?.content[0]).toMatchObject({
    id: expect.stringMatching(/^automation-codemode:\d+$/),
  })
  expect(f.prepared.faux!.state.callCount).toBe(0)
})

it('runs with the tools of the selected agent definition when it omits codemode', async () => {
  const f = await fixture()
  const created = await create(f, {
    kind: 'codemode',
    script: "text(await tools.echo({ value: 'echoed' }))",
    agent: ' echoer ',
  })
  const run = await fire(f, created.id)
  expect(run).toMatchObject({ outcome: 'done', output: 'echoed' })
  const child = (await f.opened.harness.conversation(run.conversationId!, context))!
  const agent = await child.agent(context)
  const names = agent.tools.map((tool) => tool.name)
  expect(names).toEqual(expect.arrayContaining(['echo', 'codemode']))
  expect(names).not.toContain('plain')
  expect(names).not.toContain('subagent')
  expect(names).not.toContain('automation')
  expect(agent.extensions.map((extension) => extension.name)).not.toContain('automations')
})

it('keeps the conversation action tool exclusions in the context conversation', async () => {
  const f = await fixture()
  const helper = await create(
    f,
    { kind: 'codemode', script: "text('helper')", agent: 'helper' },
    'Helper',
  )
  const helperTools = await childTools(f, await fire(f, helper.id))
  expect(helperTools).toEqual(expect.arrayContaining(['subagent', 'codemode']))
  expect(helperTools).not.toContain('automation')
  expect(helperTools).not.toContain('plain')
  const all = await create(
    f,
    { kind: 'codemode', script: "text('all')", agent: 'all' },
    'All tools',
  )
  const allTools = await childTools(f, await fire(f, all.id))
  expect(allTools).toEqual(expect.arrayContaining(['plain', 'echo', 'codemode']))
  expect(allTools).not.toContain('automation')
  expect(allTools).not.toContain('subagent')
})

it('runs with the main agent tools when the action names no agent', async () => {
  const f = await fixture()
  const created = await create(f, {
    kind: 'codemode',
    script: 'text(await tools.plain({}))',
  })
  const run = await fire(f, created.id)
  expect(run).toMatchObject({ outcome: 'done', output: 'plain value' })
  const names = await childTools(f, run)
  expect(names).toEqual(expect.arrayContaining(['plain', 'subagent']))
  expect(names).not.toContain('automation')
})

it('records the first line of the output, else the returned value, cut at 200 characters', async () => {
  const f = await fixture()
  const created = await create(f, {
    kind: 'codemode',
    script: "text('first line')\ntext('second line')",
  })
  const printed = await fire(f, created.id)
  expect(printed).toMatchObject({ outcome: 'done', output: 'first line' })
  expect(printed.output).not.toBe('Script completed')
  expect(printed.conversationId).toEqual(expect.any(Number))

  await f.action('update', {
    id: created.id,
    action: { kind: 'codemode', script: "return 'returned value'" },
  })
  const returned = await fire(f, created.id)
  expect(returned).toMatchObject({ outcome: 'done', output: 'returned value' })
  expect(returned.conversationId).toEqual(expect.any(Number))
  expect(returned.conversationId).not.toBe(printed.conversationId)
  expect((await only(f)).runs[0].conversationId).toBe(printed.conversationId)

  await f.action('update', {
    id: created.id,
    action: { kind: 'codemode', script: 'return { answer: 42 }' },
  })
  expect(await fire(f, created.id)).toMatchObject({ outcome: 'done', output: '{"answer":42}' })

  await f.action('update', {
    id: created.id,
    action: { kind: 'codemode', script: `text(${JSON.stringify('x'.repeat(300))})` },
  })
  const long = await fire(f, created.id)
  expect(long.output).toBe('x'.repeat(200))

  await f.action('update', {
    id: created.id,
    action: { kind: 'codemode', script: "text('  padded line  ')" },
  })
  expect((await fire(f, created.id)).output).toBe('padded line')

  await f.action('update', {
    id: created.id,
    action: {
      kind: 'codemode',
      script:
        "image('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=')",
    },
  })
  const image = await fire(f, created.id)
  expect(image.outcome).toBe('done')
  expect('output' in image).toBe(false)
})

it('records a throwing script as failed with its error message', async () => {
  const f = await fixture()
  const created = await create(f, {
    kind: 'codemode',
    script: "throw new Error('boom')",
  })
  const run = await fire(f, created.id)
  expect(run).toMatchObject({ outcome: 'failed' })
  expect(run.reason).toContain('boom')
  expect(run.reason).not.toBe('Script failed')
})

it('fails an interrupted script after a restart and runs the next fire', async () => {
  const f = await fixture()
  const created = await create(f, { kind: 'codemode', script: 'await tools.hold({})' })
  await f.action('run', { id: created.id })
  await until(() => f.held())
  await f.reopen()
  await until(() => !f.held())
  await until(async () => (await lastRun(f)).outcome === 'failed')
  expect((await lastRun(f)).reason).toContain('interrupted')
  const before = (await recordOf(f, created.id)).runs.length
  await f.action('run', { id: created.id })
  await until(() => f.held())
  f.release()
  await until(async () => {
    const runs = (await recordOf(f, created.id)).runs
    return runs.length > before && runs.at(-1)!.outcome === 'done'
  })
  const second = (await recordOf(f, created.id)).runs.at(-1)!
  expect(second.outcome).toBe('done')
  expect('output' in second).toBe(false)
})

it('skips a fire while the previous run of the script is still going', async () => {
  const f = await fixture()
  const created = await create(f, { kind: 'codemode', script: 'await tools.hold({})' })
  await f.action('run', { id: created.id })
  await until(() => f.held())
  const tasks = await tasksOf(f)
  const runTask = tasks.find((task) => task.kind === 'ultimate.automation-codemode')!
  expect(runTask.background).toBe(true)
  expect(runTask.conversationId).toBe(f.opened.root.id)
  const toolTask = tasks.find((task) => task.kind === 'pi.tool')!
  expect(toolTask.background).toBe(false)
  const record = await f.opened.harness.getTask(toolTask.id, context)
  expect(record?.owner).toBeUndefined()
  expect(record?.input).toMatchObject({
    kind: 'model',
    callId: expect.stringMatching(/^automation-codemode:\d+$/),
  })
  const second = (await f.action('run', { id: created.id })) as Run
  expect(second).toMatchObject({
    outcome: 'skipped',
    reason: 'the previous run is still going',
  })
  expect((await only(f)).runs[1]).toMatchObject({
    outcome: 'skipped',
    reason: 'the previous run is still going',
  })
  f.release()
  await until(async () => (await only(f)).runs[0].outcome === 'done')
})

it('records an aborted codemode run as stopped', async () => {
  const f = await fixture()
  const created = await create(f, { kind: 'codemode', script: 'await tools.hold({})' })
  await f.action('run', { id: created.id })
  await until(() => f.held())
  const runTask = (await tasksOf(f)).find((task) => task.kind === 'ultimate.automation-codemode')!
  expect(await f.opened.harness.abortTask(runTask.id, context)).toBe('marked')
  await until(async () => (await lastRun(f)).outcome === 'failed')
  expect((await lastRun(f)).reason).toBe('stopped')
  f.release()
})

it('leaves a deleted codemode run alone and settles nothing', async () => {
  const f = await fixture()
  const created = await create(f, { kind: 'codemode', script: 'await tools.hold({})' })
  await f.action('run', { id: created.id })
  await until(() => f.held())
  const runTask = (await tasksOf(f)).find((task) => task.kind === 'ultimate.automation-codemode')!
  await f.action('delete', { id: created.id })
  expect(await f.records()).toEqual([])
  f.release()
  await until(async () => {
    const task = await f.opened.harness.getTask(runTask.id, context)
    return task?.state.status === 'terminal'
  })
  const done = await f.opened.harness.getTask(runTask.id, context)
  expect(done?.state).toMatchObject({ outcome: { status: 'completed' } })
})

it('refuses a codemode action without a script', async () => {
  const f = await fixture()
  const make = (action: Record<string, unknown>) =>
    f.action('create', {
      name: 'No script',
      trigger: { kind: 'schedule', every: '1h' },
      action: action as never,
    })
  await expect(make({ kind: 'codemode', script: '' })).rejects.toThrow('A script is required')
  await expect(make({ kind: 'codemode', script: '   ' })).rejects.toThrow('A script is required')
  await expect(make({ kind: 'codemode' })).rejects.toThrow('A script is required')
  await expect(make({ kind: 'codemode', script: 7 })).rejects.toThrow('A script is required')
})

it('records a fire with an unknown agent as failed', async () => {
  const f = await fixture()
  const created = await create(f, {
    kind: 'codemode',
    script: "text('unused')",
    agent: 'nobody',
  })
  const run = await fire(f, created.id)
  expect(run.outcome).toBe('failed')
  expect(run.reason).toContain('Unknown agent: nobody')
})

it('never lets a codemode run set off its own automation, but does set off another', async () => {
  const f = await fixture()
  const target = (
    await f.opened.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await f.action('create', {
    name: 'Own codemode event',
    trigger: { kind: 'event', name: 'tester.happened' },
    action: { kind: 'codemode', script: 'await tools.hold({})' },
  })
  await f.action('create', {
    name: 'Other codemode event',
    trigger: { kind: 'event', name: 'tester.happened' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  await f.action('run', { id: 'A1' })
  await until(() => f.held())
  const run = (await recordOf(f, 'A1')).runs.at(-1)!
  await f.emit('tester.happened', { conversation: run.conversationId as number })
  await until(async () => (await recordOf(f, 'A2')).runs.length === 1)
  expect((await recordOf(f, 'A1')).runs).toHaveLength(1)
  expect((await recordOf(f, 'A2')).runs[0]).toMatchObject({ outcome: 'done' })
  f.release()
  await until(async () => (await recordOf(f, 'A1')).runs[0].outcome === 'done')
})
