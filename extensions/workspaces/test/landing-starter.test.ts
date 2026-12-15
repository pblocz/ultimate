/**
 * A landing wakes the starter recorded in `Started` without `lineage`: the production lander reads the doc through its
 * starter resolver, reports the landing to it, and no landing note or memory update is written.
 */
import { expect, it } from 'vitest'
import type { ConversationId } from '@earendil-works/pi-durable'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import { Started } from '@ultimate/ext/messages/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { starterOf, Workspaces, workspaces } from '../workspaces.ts'
import { fixture, notes, updates } from './landings-fixture.ts'

it('reports the landing to the starter recorded in Started and writes no note or memory update without lineage', async () => {
  const { server } = await fixture({ lineage: false })
  const ids = await server.harness.commit(async (tx) => {
    const branch = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    const starter = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    const lander = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    ;(await tx.doc(Started, branch)).by = starter
    return { branch, starter, lander }
  }, context)

  const resources = new Map<string, unknown>()
  const host = {
    harness: () => server.harness,
    notice: () => {},
    home: '',
    ultimateRoot: '',
    projectRoot: '',
    projectSettings: async () => ({}),
    doc: () => undefined,
    metadata: {},
    emit: async () => {},
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    need: (api: { name: string }) =>
      api.name === ConversationsApi.name
        ? {
            concludeIn: async () => false,
            stopConcluded: async () => {},
          }
        : undefined,
    want: () => undefined,
  } as never
  // The production starter resolver reads Started without lineage, and answers none when the conversation has no record.
  expect(await starterOf(host, ids.branch, context)).toBe(ids.starter)
  const noRecord = await server.harness.commit(
    async (tx) => (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id,
    context,
  )
  expect(await starterOf(host, noRecord, context)).toBeUndefined()
  expect(await starterOf(host, 999_999 as ConversationId, context)).toBeUndefined()

  // The production lander is the one workspaces builds: its report phase resolves the starter through that resolver.
  const service = workspaces(host)
  const task = service.Lander
  const index = {
    items: {},
    queue: [
      {
        id: 'sub1',
        conversationId: ids.branch,
        source: '/repo',
        target: 'main',
        tip: 'tip',
        at: 3,
        divergence: 'None',
        state: 'landing',
        steps: [{ step: 'landed', at: 1_000 }],
        report: {
          text: 'Landed abc1234 on main.',
          outcome: {
            outcome: 'landed',
            sha: 'abc1234',
            base: '0000000',
            target: 'main',
            commits: [],
            paths: [],
            flaky: [],
          },
        },
      },
    ],
    landers: {},
    landerConversations: {},
    results: {},
  } as never
  const fakeTx = {
    doc: async (token: unknown) => (token === Workspaces ? index : {}),
    scanTasks: async () => ({ items: [] }),
    task: async () => undefined,
    signal: async () => 'delivered',
  }
  let committed: { status: string; checkpoint?: Record<string, unknown> } | undefined
  const runtime = {
    taskId: 1,
    conversationId: ids.lander,
    now: () => 1_000_000,
    snapshot: async (token: unknown, id: number) =>
      token === Workspaces ? index : server.harness.snapshot(token as never, id as never, context),
    commit: async (change: unknown) => {
      const next =
        typeof change === 'function' ? await (change as (tx: unknown) => unknown)(fakeTx) : change
      if (next && typeof next === 'object' && 'status' in next) committed = next as typeof committed
      return next
    },
    conversation: async (id: ConversationId) => server.harness.conversation(id, context),
    task: async () => undefined,
  }
  const record = {
    input: { source: '/repo' },
    state: { status: 'running', checkpoint: { phase: 'report', id: 'sub1' } },
    conversationId: ids.lander,
  }
  await task.definition.phases.report(record as never, runtime as never, context)
  expect(committed?.checkpoint).toMatchObject({ phase: 'deliver', starter: ids.starter })
  await task.definition.phases.deliver(
    { ...record, state: { status: 'running', checkpoint: committed!.checkpoint } } as never,
    runtime as never,
    context,
  )
  expect(committed?.checkpoint).toMatchObject({ phase: 'next' })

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
