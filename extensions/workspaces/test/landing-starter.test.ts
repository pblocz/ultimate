/**
 * A landing wakes the starter recorded in `Started` without `lineage`: the resolver reads the document, the landing
 * report delivers its card to that conversation, and no landing note or memory update is written.
 */
import { expect, it } from 'vitest'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import { Started } from '@ultimate/ext/messages/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { createLander } from '../lander.ts'
import { starterOf, Workspaces } from '../workspaces.ts'
import { fixture, notes, updates } from './landings-fixture.ts'

it('wakes the starter recorded in Started and writes no note or memory update without lineage', async () => {
  const { server } = await fixture({ lineage: false })
  const ids = await server.harness.commit(async (tx) => {
    const branch = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    const starter = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    const lander = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    ;(await tx.doc(Started, branch)).by = starter
    return { branch, starter, lander }
  }, context)

  const host = {
    harness: () => server.harness,
    notice: () => {},
    home: '',
    ultimateRoot: '',
    projectSettings: async () => ({}),
    doc: () => undefined,
    metadata: {},
    emit: async () => {},
    resource: (_key: string, create: () => unknown) => create(),
  } as never
  // The lander's starter resolver reads the recorded starter from `Started` without `lineage`.
  const starter = await starterOf(host, ids.branch, context)
  expect(starter).toBe(ids.starter)

  const task = createLander(host, Workspaces, (_source, operation) => operation(), {
    starter: (id, ctx) => starterOf(host, id, ctx),
    conclude: async () => false,
    stop: async () => {},
    release: async () => {},
  })
  const runtime = {
    taskId: 1,
    conversationId: ids.lander,
    now: () => 1_000_000,
    snapshot: (...args: Parameters<typeof server.harness.snapshot>) =>
      server.harness.snapshot(...args),
    commit: async (change: unknown, ctx: typeof context) =>
      server.harness.commit(
        async (tx) => (typeof change === 'function' ? (change as (tx: Tx) => unknown)(tx) : change),
        ctx,
      ),
    conversation: async (id: ConversationId) => server.harness.conversation(id, context),
    task: async () => undefined,
  }
  const record = {
    input: { source: '/repo' },
    state: {
      status: 'running',
      checkpoint: {
        phase: 'deliver',
        id: 'sub1',
        conversationId: ids.branch,
        text: 'Landed abc1234 on main.',
        outcome: { outcome: 'landed', divergence: 'None', sha: 'abc1234' },
        concluded: false,
        taken: false,
        ...(starter === undefined ? {} : { starter }),
      },
    },
    conversationId: ids.lander,
  }
  await task.definition.phases.deliver(record as never, runtime as never, context)

  // The starter's conversation got the landing report as an input.
  const conversation = (await server.harness.conversation(ids.starter, context))!
  await until(async () =>
    JSON.stringify((await conversation.context(context)).entries).includes(
      'Landed abc1234 on main.',
    ),
  )
  // Without lineage there is no landing note and no memory update.
  expect(await notes(server)).toHaveLength(0)
  expect(await updates(server)).toHaveLength(0)
})
