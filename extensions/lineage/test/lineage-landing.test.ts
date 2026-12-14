import { expect, it } from 'vitest'
import { SubmissionLanded } from '@ultimate/ext/workspaces/api.ts'
import type { LandedData } from '@ultimate/ext/workspaces/api.ts'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { emit } from '@ultimate/server/events.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { echoFixture, second } from './lineage-fixture.ts'

const landing = (submission: string, conversationId: number): LandedData => ({
  submission,
  conversationId,
  at: 3,
  sha: `${submission}abcdef0`,
  base: '0000000',
  target: 'main',
  lander: 2,
  divergence: 'None',
  title: 'Land me',
  feature: 'Landing',
  commits: [{ sha: 'abc1234', subject: `feat: ${submission}` }],
  commitCount: 12,
  paths: ['landed.txt'],
  landedAt: Date.parse('2026-12-11T18:07:00Z'),
})

it.concurrent("distils a landing with the submitter's summary in place of the abstract it had", async () => {
  const { server, distilled } = await echoFixture({ settings: { summaryModel: 'faux/faux-1' } })
  const chat = await second(server)
  await server.harness.commit(async (tx) => {
    const state = await tx.doc(Summaries, chat.id)
    state.summary = 'It polishes the sidebar.'
  }, context)
  await server.harness.commit((tx) => emit(tx, SubmissionLanded, landing('s1', chat.id)), context)
  await until(async () => distilled.length === 1)
  expect(distilled[0]).toContain(`Source for new or changed memories: #${chat.id}/3`)
  expect(distilled[0]).toContain('Landed s1abcde on main')
  expect(distilled[0]).toContain("Submitter's summary:\nIt polishes the sidebar.")
  expect(distilled[0]).toContain('Current memory (0 of 150):')
})
