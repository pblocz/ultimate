/**
 * The compaction wake-up: @ultimate wakes once after a manual compaction, never after an automatic one, and any
 * conversation that compacts itself with the tool wakes to continue. A summary that went stale wakes nothing.
 */
import {
  CompactionTask,
  configure,
  defineExtension,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { anchor, echoFixture, runTool, textOf } from './lineage-fixture.ts'

it('wakes @ultimate once after its manual compaction, never after an automatic one', async () => {
  const { server, gate, condensed } = await echoFixture()
  const ultimate = await server.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const { model } = await server.root.agent(context)
  const fill = (from: number) =>
    server.harness.commit(async (tx) => {
      for (let n = from; n < from + 8; n++)
        await tx.appendEntry(ultimate.id, {
          kind: 'pi.user',
          model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
        })
    }, context)
  await server.harness.commit(async (tx) => {
    await configure(tx, ultimate.id, { model })
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = ultimate.id
  }, context)
  await fill(0)
  const kinds = async () => (await ultimate.context(context)).entries.map((entry) => entry.kind)
  const wakeTasks = () =>
    server.harness.commit(
      async (tx) =>
        (await tx.scanTasks({ conversationId: ultimate.id, kind: 'lineage.woken' }, 10)).items,
      context,
    )
  // An automatic compaction continues the run it interrupted, so it wakes nothing.
  for (const reason of ['threshold', 'overflow'] as const) {
    const automatic = await server.harness.commit(
      (tx) =>
        tx.createTask(
          CompactionTask,
          { reason },
          { ownership: { kind: 'conversation' }, conversationId: ultimate.id, background: true },
        ),
      context,
    )
    await server.harness.waitForTask(automatic, context)
    expect((await kinds())[0]).toBe('pi.compaction')
    await fill(10)
  }
  expect(await wakeTasks()).toEqual([])
  expect(await kinds()).not.toContain('lineage.woken')

  // A second call while one runs is refused.
  const { taskId } = JSON.parse((await runTool(server, ultimate.id, 'lineage', 'compact', {})).text)
  await expect(runTool(server, ultimate.id, 'lineage', 'compact', {})).rejects.toThrow(
    'Already compacting',
  )
  await server.harness.waitForTask(taskId, context)
  await until(async () => (await kinds()).includes('lineage.woken'))
  await ultimate.waitForIdle(context)
  const tasks = await wakeTasks()
  expect(tasks.map((task) => task.input)).toEqual([{ id: ultimate.id, compaction: taskId }])
  const view = await ultimate.context(context)
  const woken = view.entries.filter((entry) => entry.kind === 'lineage.woken')
  expect(woken).toHaveLength(1)
  expect(textOf(woken[0].model?.[0]?.content)).toContain('Your context was just compacted')
  // It follows the manual summary, which now heads the context, and started a turn that answered it.
  expect(view.entries[0].kind).toBe('pi.compaction')
  expect(view.entries[0].data).toEqual({ reason: 'manual' })
  const last = (await ultimate.context(context)).entries.at(-1)!
  expect(last.kind).toBe('pi.assistant')

  // A summary that goes stale, because a reset replaced its context while it was written, wakes nothing.
  await fill(20)
  const release = Promise.withResolvers<void>()
  gate.condense = release.promise
  const asked = condensed.length
  const stale = await ultimate.compact(undefined, context)
  await until(() => condensed.length > asked)
  await ultimate.reset(undefined, context)
  release.resolve()
  await server.harness.waitForTask(stale, context)
  await until(async () => (await wakeTasks()).every((task) => task.state.status === 'terminal'))
  expect((await wakeTasks()).map((task) => task.input)).toContainEqual({
    id: ultimate.id,
    compaction: stale,
  })
  expect(await kinds()).toEqual(['pi.reset'])
})

it('lets any conversation compact itself with the tool and wakes it to continue', async () => {
  const { server } = await echoFixture()
  const other = await server.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const { model } = await server.root.agent(context)
  await server.harness.commit(async (tx) => {
    await configure(tx, other.id, { model })
    for (let n = 0; n < 8; n++)
      await tx.appendEntry(other.id, {
        kind: 'pi.user',
        model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
      })
  }, context)
  const { taskId } = JSON.parse((await runTool(server, other.id, 'lineage', 'compact', {})).text)
  await server.harness.waitForTask(taskId, context)
  const kinds = async () => (await other.context(context)).entries.map((entry) => entry.kind)
  await until(async () => (await kinds()).includes('lineage.woken'))
  await other.waitForIdle(context)
  const view = await other.context(context)
  expect(view.entries[0].kind).toBe('pi.compaction')
  const woken = view.entries.filter((entry) => entry.kind === 'lineage.woken')
  expect(woken).toHaveLength(1)
  expect(textOf(woken[0].model?.[0]?.content)).toBe(
    'Your context was just compacted. Read the summary above, then continue where you left off.',
  )
  // A subagent's report is its run's answer: it does not compact itself into a second run.
  server.host.registry.install(defineExtension({ name: 'lineage-test', tasks: [anchor] }))
  const child = await server.harness.commit(async (tx) => {
    const owner = await tx.createTask(anchor, null, {
      ownership: { kind: 'conversation' },
      conversationId: other.id,
      background: true,
    })
    return (await tx.createConversation({ ownership: { kind: 'task', taskId: owner } })).id
  }, context)
  await expect(runTool(server, child, 'lineage', 'compact', {})).rejects.toThrow(
    'A subagent does not compact',
  )
})
