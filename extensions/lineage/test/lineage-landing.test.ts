import { expect, it } from 'vitest'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { echoFixture, landingMemory, second } from './lineage-fixture.ts'

/** The note the lander left for a landing of `chat`, as `workspaces` passes it to the memory update. */
const note = (chat: number) =>
  `Landed s1abcde on main from #${chat}/3 Land me (Landing):\nDiverged: None\nfeat: s1\nand 11 more\nChanged: landed.txt`

it.concurrent("distils a landing with the submitter's summary in place of the abstract it had", async () => {
  const { server, distilled } = await echoFixture({ settings: { summaryModel: 'faux/faux-1' } })
  const chat = await second(server)
  await server.harness.commit(async (tx) => {
    const state = await tx.doc(Summaries, chat.id)
    state.summary = 'It polishes the sidebar.'
  }, context)
  await landingMemory(server, { submission: 's1', from: chat.id, at: 3, note: note(chat.id) })
  await until(async () => distilled.length === 1)
  expect(distilled[0]).toContain(`Source for new or changed memories: #${chat.id}/3`)
  expect(distilled[0]).toContain('Landed s1abcde on main')
  expect(distilled[0]).toContain("Submitter's summary:\nIt polishes the sidebar.")
  expect(distilled[0]).toContain('Current memory (0 of 150):')
})
