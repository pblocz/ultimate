import { expect, it } from 'vitest'
import type { SimpleStreamOptions } from '@earendil-works/pi-ai'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { ProviderDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { TaskId } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { fauxServer, post, seedTally, sourceCopy, temp } from '@ultimate/test/helpers.ts'

/**
 * A manual compaction asks lineage for the summary first. That request must carry the conversation's provider
 * session id, or a session-scoped provider such as opencode-go refuses it, and the isolation options that keep the
 * one-shot call out of the chat's continuation and cache.
 */
it('carries the conversation session on the pre-compaction summary', async () => {
  const home = await temp()
  const server = await fauxServer({ ultimateRoot: await sourceCopy(home), home, userHome: home })
  try {
    const id = ROOT_CONVERSATION_ID
    await seedTally(server.harness)
    await server.harness.commit((tx) => tx.doc(ProviderDoc, id), context)
    const session = (await server.harness.snapshot(ProviderDoc, id, context))!.sessionId
    await server.harness.commit(async (tx) => {
      for (let n = 0; n < 8; n++)
        await tx.appendEntry(id, {
          kind: 'pi.user',
          model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
        })
    }, context)
    const asked: (SimpleStreamOptions | undefined)[] = []
    server.host.faux!.setResponses([
      async (_transcript, options) => {
        asked.push(options)
        return fauxAssistantMessage('Pre-compaction summary of the tally.')
      },
    ])
    const before = server.host.faux!.state.callCount
    const compact = await post(server, '/api/extensions/lineage/actions/compact', { args: { id } })
    const taskId = compact.data.result.taskId as TaskId
    expect((await server.harness.waitForTask(taskId, context)).state.outcome.status).toBe(
      'completed',
    )
    // Pi counts every request, so a second one is caught even after the scripted answers run out.
    expect(server.host.faux!.state.callCount - before).toBe(1)
    expect(asked).toHaveLength(1)
    expect(asked[0]?.sessionId).toBe(session)
    expect(asked[0]?.disableContinuation).toBe(true)
    expect(asked[0]?.cacheRetention).toBe('none')
    // The request that carried the session is the one whose answer the compaction placed.
    expect(JSON.stringify((await server.root.context(context)).messages)).toContain(
      'Pre-compaction summary of the tally.',
    )
  } finally {
    await server.close()
  }
})
