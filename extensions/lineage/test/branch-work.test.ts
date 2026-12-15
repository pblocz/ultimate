/**
 * The branch facts `lineage` answers for `watchdog`: a live run, queued input, a pending reporter, a waking notify,
 * a busy subagent and a submission the lander holds (`lineage.branch-work`, implemented by `workspaces`).
 */
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { fixture } from './lineage-fixture.ts'

/** A project probe over `LineageApi.working`, `queued` and the `BranchWork` service `workspaces` provides. */
const workProbe = `import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { defineTask, InboxDoc, LiveDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { BranchWork, LineageApi } from ${JSON.stringify(resolve('extensions/lineage/api.ts'))}
import { Subagents } from ${JSON.stringify(resolve('extensions/subagents/api.ts'))}
import { Workspaces } from ${JSON.stringify(resolve('extensions/workspaces/workspaces.ts'))}

const wait = (name) =>
  defineTask({
    name,
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (_task, runtime, ctx) =>
        runtime.sleepUntil(Date.now() + 3_600_000, { phase: 'wait' }, ctx),
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
const Reporter = wait('ultimate.subagent-reporter')
const Notify = wait('lineage.notify')
const Anchor = wait('work-probe.anchor')

export const actions = {
  working: ({ id }, { host }) =>
    host.harness().commit((tx) => host.need(LineageApi).working(tx, id), BACKGROUND_CONTEXT),
  queued: (_args, { host }) =>
    host.harness().commit((tx) => host.need(LineageApi).queued(tx), BACKGROUND_CONTEXT),
  branchWork: ({ id }, { host }) =>
    host.harness().commit(async (tx) => {
      const work = host.want(BranchWork)
      if (!work) return null
      return { submitting: await work.submitting(tx, id), queued: await work.queued(tx) }
    }, BACKGROUND_CONTEXT),
  seed: ({ kind, id }, { host }) =>
    host.harness().commit(async (tx) => {
      if (kind === 'run')
        (await tx.doc(LiveDoc, id)).run = { taskId: 1, inputs: [], turns: 0 }
      if (kind === 'inbox')
        (await tx.doc(InboxDoc, id)).items.push({
          id: 1,
          mode: 'followUp',
          content: 'wait',
        })
      if (kind === 'reporter')
        await tx.createTask(Reporter, null, {
          conversationId: id,
          ownership: { kind: 'conversation' },
          background: true,
        })
      if (kind === 'notify')
        await tx.createTask(Notify, { target: id, wake: true }, {
          conversationId: id,
          ownership: { kind: 'conversation' },
          background: true,
        })
      if (kind === 'notify-asleep')
        await tx.createTask(Notify, { target: id, wake: false }, {
          conversationId: id,
          ownership: { kind: 'conversation' },
          background: true,
        })
      if (kind === 'child') {
        const anchor = await tx.createTask(Anchor, null, {
          conversationId: id,
          ownership: { kind: 'conversation' },
          background: true,
        })
        const child = await tx.createConversation({
          ownership: { kind: 'task', taskId: anchor },
        })
        ;(await tx.doc(Subagents, id)).agents[String(child.id)] = {
          conversationId: child.id,
          agent: 'scout',
          background: true,
          reported: [],
        }
        ;(await tx.doc(LiveDoc, child.id)).run = { taskId: anchor, inputs: [], turns: 0 }
        return child.id
      }
    }, BACKGROUND_CONTEXT),
  queue: ({ ids }, { host }) =>
    host.harness().commit(async (tx) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      index.queue = ids.map((conversationId, position) => ({
        id: 'submission-' + position,
        conversationId,
        source: '/repo',
        state: 'queued',
        steps: [],
        tip: 't',
      }))
    }, BACKGROUND_CONTEXT),
}
export default { name: 'work-probe' }
`

async function conversation(server: Awaited<ReturnType<typeof fixture>>['server']) {
  return server.harness.commit(
    async (tx) => (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id,
    context,
  )
}

const call = async (
  server: Awaited<ReturnType<typeof fixture>>['server'],
  action: string,
  args: unknown = {},
) => {
  const answer = await server.call('work-probe', action, args)
  expect(answer.error).toBeUndefined()
  return answer.result
}

it('reports working for every kind of branch work and queued lander ids, with workspaces filling lineage.branch-work', async () => {
  const { server } = await fixture({
    settings: { summaryModel: 'unavailable/test' },
    probes: { 'work-probe': workProbe },
  })

  // A conversation with nothing running and no submission does not work, and the queue is empty.
  const idle = await conversation(server)
  expect(await call(server, 'working', { id: idle })).toBe(false)
  expect(await call(server, 'queued')).toEqual([])
  // The service comes from workspaces and answers both facts.
  expect(await call(server, 'branchWork', { id: idle })).toEqual({
    submitting: false,
    queued: [],
  })

  // A live run.
  const run = await conversation(server)
  await call(server, 'seed', { kind: 'run', id: run })
  expect(await call(server, 'working', { id: run })).toBe(true)

  // Queued input.
  const inbox = await conversation(server)
  await call(server, 'seed', { kind: 'inbox', id: inbox })
  expect(await call(server, 'working', { id: inbox })).toBe(true)

  // A pending subagent reporter.
  const reporter = await conversation(server)
  await call(server, 'seed', { kind: 'reporter', id: reporter })
  expect(await call(server, 'working', { id: reporter })).toBe(true)

  // A waking notify task; a notify that does not wake is not work.
  const notify = await conversation(server)
  await call(server, 'seed', { kind: 'notify', id: notify })
  expect(await call(server, 'working', { id: notify })).toBe(true)
  const asleep = await conversation(server)
  await call(server, 'seed', { kind: 'notify-asleep', id: asleep })
  expect(await call(server, 'working', { id: asleep })).toBe(false)

  // A busy subagent below it.
  const parent = await conversation(server)
  const child = (await call(server, 'seed', { kind: 'child', id: parent })) as number
  expect(await call(server, 'working', { id: parent })).toBe(true)
  expect(await call(server, 'working', { id: child })).toBe(true)

  // A submission the lander holds, through workspaces' lineage.branch-work.
  const submitting = await conversation(server)
  await call(server, 'queue', { ids: [idle, submitting] })
  expect(await call(server, 'working', { id: submitting })).toBe(true)
  expect(await call(server, 'queued')).toEqual([idle, submitting])
  expect(await call(server, 'branchWork', { id: submitting })).toEqual({
    submitting: true,
    queued: [idle, submitting],
  })

  // Once the queue clears, the branch no longer works.
  await call(server, 'queue', { ids: [] })
  expect(await call(server, 'working', { id: submitting })).toBe(false)
  expect(await call(server, 'queued')).toEqual([])
})
