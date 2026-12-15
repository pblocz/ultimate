/**
 * What lineage reads from `memory` while it is enabled: the branch's memory line, the note tool's memory advice, the
 * project memory and recent landings at the end of @ultimate's compaction summary and the wake-up after it. With
 * `memory` disabled, none of them names the project memory, and a branch still starts and compacts.
 */
import { configure, defineDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationDocToken, JsonObject, TaskId } from '@earendil-works/pi-durable'
import type { JsonValue } from '@earendil-works/chord/json'
import { expect, it } from 'vitest'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import {
  branchFrom,
  echoFixture,
  runTool,
  section,
  settled,
  textOf,
} from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** The stored document, for a project whose memory extension is disabled and so exports no token for it. */
const StoredMemory = defineDoc<{ memories: Record<string, JsonValue> }>({
  kind: 'lineage.memory',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ memories: {} }),
})

/** The memory and the landing note a project has, stored as the documents lineage keeps them. */
async function seed(server: Server) {
  const memoryDoc = (server.host.doc('lineage.memory') ?? StoredMemory) as ConversationDocToken<JsonObject>
  await server.harness.commit(async (tx) => {
    Object.assign(await tx.doc(memoryDoc, ROOT_CONVERSATION_ID), {
      memories: {
        'kept-fact': {
          kind: 'fact',
          line: 'The project keeps this fact',
          body: 'Kept in full.',
          source: '#2/3',
          updated: Date.UTC(2026, 0, 2),
        },
      },
    })
    await tx.appendEntry(ROOT_CONVERSATION_ID, {
      kind: 'lineage.note',
      data: {
        source: 'lander',
        sha: 'abc1234',
        feature: 'Sidebar',
        title: 'Polish it',
        from: 12,
        text: 'Landed abc1234 on main',
      },
    })
  }, context)
}

/** The note tool as a conversation resolves it, with the description its wrap gave it. */
const noteDescription = async (server: Server) =>
  (await server.root.agent(context)).tools.find((tool) => tool.name === 'note')?.description ?? ''

/** A long @ultimate conversation, which is also the standing coordinator. */
async function ultimate(server: Server) {
  const { model } = await server.root.agent(context)
  const conversation = await server.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  await server.harness.commit(async (tx) => {
    await configure(tx, conversation.id, { model })
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = conversation.id
    for (let n = 0; n < 8; n++)
      await tx.appendEntry(conversation.id, {
        kind: 'pi.user',
        model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
      })
  }, context)
  return conversation
}

it.concurrent('names the project memory in the branch prompt, the note tool, the summary and the wake-up', async () => {
  const { server, condensed } = await echoFixture()
  await seed(server)
  const branch = await branchFrom(server, { from: 1, prompt: 'Read the guide' })
  await settled(server, branch)
  // A branch's prompt points at conversation 1 and the memory tool; a top-level conversation's does not.
  const branchText = (await section(server, branch))!
  expect(branchText).toContain(
    "Your project's memory is kept in #1: `memory` reads its index, and `memory {read: slug}` one memory in full.",
  )
  const topText = (await section(server, ROOT_CONVERSATION_ID))!
  expect(topText).not.toContain("project's memory")
  expect(topText).toContain('ultimate.entries(id)')
  // The note tool recommends `remember` over a note.
  expect(await noteDescription(server)).toContain('write it with `remember` rather than a note')

  // @ultimate's summary ends with the project memory and its recent landings.
  const straight = await ultimate(server)
  await server.harness.waitForTask(await straight.compact(undefined, context), context)
  expect(condensed[0]).toContain('leave out what it already states')
  const marker = (await straight.context(context)).entries[0]
  expect(marker.kind).toBe('pi.compaction')
  const summary = textOf(marker.model?.[0]?.content)
  expect(summary).toContain('<project_memory>\nkept-fact [fact] — The project keeps this fact')
  expect(summary).toContain('Recent landings (newest first):\n- abc1234 Sidebar: Polish it (#12)')
  expect(summary).toContain('The project memory is kept in #1 and read with `memory`')

  // The wake-up after the manual compaction names the project memory.
  await until(async () =>
    (await straight.context(context)).entries.some((entry) => entry.kind === 'lineage.woken'),
  )
  await straight.waitForIdle(context)
  const woken = (await straight.context(context)).entries.find(
    (entry) => entry.kind === 'lineage.woken',
  )!
  expect(textOf(woken.model?.[0]?.content)).toContain('Read the summary above and your project memory')
})

it.concurrent('names no project memory with memory disabled, and a branch still starts and compacts', async () => {
  const { server, condensed } = await echoFixture({
    settings: { extensions: { disable: ['web', 'update', 'memory'] } },
  })
  expect(server.host.registry.snapshot().extension('memory')).toBeUndefined()
  await seed(server)
  const branch = await branchFrom(server, { from: 1, prompt: 'Read the guide' })
  await settled(server, branch)
  // The branch prompt keeps its source and intent, without the memory line.
  const branchText = (await section(server, branch))!
  expect(branchText).toContain('Branched from #1 at entry')
  expect(branchText.split('\n')[1]).toMatch(/^Zoom out when you need to:/)
  expect(branchText).not.toContain('memory')
  expect(await section(server, ROOT_CONVERSATION_ID)).not.toContain('memory')
  // No tool description names the memory or remember tools, and neither is offered.
  const agent = await server.root.agent(context)
  expect(agent.tools.map((tool) => tool.name)).not.toContain('memory')
  expect(agent.tools.map((tool) => tool.name)).not.toContain('remember')
  expect(await noteDescription(server)).not.toContain('`memory`')
  expect(await noteDescription(server)).not.toContain('`remember`')
  for (const tool of [...agent.tools, ...agent.deferred])
    expect(tool.description ?? '').not.toMatch(/`?(memory|remember)`?/)

  // @ultimate's compaction summary carries no memory block, though the project has a memory.
  const straight = await ultimate(server)
  await server.harness.waitForTask(await straight.compact(undefined, context), context)
  expect(condensed[0]).not.toContain('project_memory')
  expect(condensed[0]).not.toContain('kept-fact')
  const marker = (await straight.context(context)).entries[0]
  const summary = textOf(marker.model?.[0]?.content)
  expect(summary).not.toContain('project_memory')
  expect(summary).not.toContain('kept-fact')
  // The wake-up names no project memory and no seeded memory.
  await until(async () =>
    (await straight.context(context)).entries.some((entry) => entry.kind === 'lineage.woken'),
  )
  await straight.waitForIdle(context)
  const woken = (await straight.context(context)).entries.find(
    (entry) => entry.kind === 'lineage.woken',
  )!
  const wakeText = textOf(woken.model?.[0]?.content)
  expect(wakeText).toContain('Your context was just compacted')
  expect(wakeText).not.toContain('project memory')
  expect(wakeText).not.toContain('kept-fact')

  // A branch still compacts itself with the tool.
  await server.harness.commit(async (tx) => {
    for (let n = 0; n < 8; n++)
      await tx.appendEntry(branch, {
        kind: 'pi.user',
        model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
      })
  }, context)
  const { text } = await runTool(server, branch, 'lineage', 'compact', {})
  const { taskId } = JSON.parse(text) as { taskId: TaskId }
  await server.harness.waitForTask(taskId, context)
  await until(async () => {
    const conversation = await settled(server, branch)
    return (await conversation.context(context)).entries.some(
      (entry) => entry.kind === 'pi.compaction',
    )
  })
})
