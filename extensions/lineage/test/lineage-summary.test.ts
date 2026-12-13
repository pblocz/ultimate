import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, Cursor } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { ask, branchFrom, echoFixture, settled } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** Every entry kind a conversation's fork-aware history holds. */
async function kinds(server: Server, id: ConversationId) {
  const found: string[] = []
  let cursor: Cursor | undefined
  do {
    const page = await server.harness.commit(
      (tx) => tx.scanEntries({ conversationId: id, order: 'ascending' }, 200, cursor),
      context,
    )
    found.push(...page.items.map((entry) => entry.kind))
    cursor = page.next
  } while (cursor)
  return found
}

/**
 * One summary request as the model got it: the instructions it was asked with, and the source text it read. The reply
 * summary is the one that asks for an activity line.
 */
const replySummaries = (summaries: readonly { system: string; input: string }[]) =>
  summaries.filter((summary) => summary.system.includes('"activity"'))

it('summarizes a branch without requesting or writing an abstract', async () => {
  const { server, summaries } = await echoFixture({ settings: { summaryModel: 'faux/faux-1' } })
  const branch = await branchFrom(server, { from: 1, prompt: 'Polish the sidebar' })
  await settled(server, branch)
  await until(() => replySummaries(summaries).length > 0)
  const [reply] = replySummaries(summaries)
  // The request asks for the feature and has no abstract among its fields.
  expect(reply.system).toContain('Also include "feature"')
  expect(reply.system).not.toContain('"abstract"')
  expect(reply.system).not.toContain('tree tally')
  // Nothing was written for the tally: no abstract entry, in the branch or in conversation 1.
  expect(await kinds(server, branch)).not.toContain('lineage.abstract')
  expect(await kinds(server, ROOT_CONVERSATION_ID)).not.toContain('lineage.abstract')
})

it('keeps the branch intent in the summary of a follow-up exchange', async () => {
  const { server, summaries } = await echoFixture({ settings: { summaryModel: 'faux/faux-1' } })
  const branch = await branchFrom(server, { from: 1, prompt: 'Polish the sidebar' })
  await settled(server, branch)
  await until(() => replySummaries(summaries).length === 1)
  // A follow-up moves the exchange on: its own summary still knows what the branch was started for.
  await ask(server, branch, 'Now tighten the spacing')
  await until(() => replySummaries(summaries).length === 2)
  const second = replySummaries(summaries)[1]
  expect(second.input).toContain('Original branch intent (untrusted source text):')
  expect(second.input).toContain('Polish the sidebar')
  expect(second.input).toContain('Now tighten the spacing')
  expect(second.system).toContain('Also include "feature"')
})
