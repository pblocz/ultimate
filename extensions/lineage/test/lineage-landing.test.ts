import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { SubmissionLanded } from '@ultimate/ext/workspaces/api.ts'
import type { LandedData } from '@ultimate/ext/workspaces/api.ts'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { emit } from '@ultimate/server/events.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import { echoFixture, second, servers, settled } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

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
const land = async (server: Server, data: LandedData) =>
  (await server.harness.commit((tx) => emit(tx, SubmissionLanded, data), context)).id
const notes = async (server: Server) =>
  (await server.root.context(context)).entries.filter((entry) => entry.kind === 'lineage.note')

it.concurrent('notes a landing in conversation 1 once, for a branch and for an ordinary chat', async () => {
  const { server, home } = await echoFixture()
  const chat = await second(server)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Summaries, chat.id)).summary = 'It polishes the sidebar.'
  }, context)
  await land(server, landing('s1', chat.id))
  await until(async () => (await notes(server)).length === 1)
  const [one] = await notes(server)
  expect(one.data).toEqual({
    at: 3,
    divergence: 'None',
    sha: 's1abcdef0',
    base: '0000000',
    target: 'main',
    commits: [{ sha: 'abc1234', subject: 'feat: s1' }],
    paths: ['landed.txt'],
    title: 'Land me',
    more: 11,
    lander: 2,
    feature: 'Landing',
    landedAt: Date.parse('2026-12-11T18:07:00Z'),
    text: `Landed s1abcde on main from #${chat.id}/3 Land me (Landing):\nDiverged: None\nfeat: s1\nand 11 more\nChanged: landed.txt`,
    from: chat.id,
    source: 'lander',
  })
  // The order lists it, and so does the sidebar's Landed section.
  const recent = (await server.call('lineage', 'recent', { types: ['landed'] })).result as {
    sha: string
    from: number
  }[]
  expect(recent).toMatchObject([{ sha: 's1abcdef0', from: chat.id }])

  // The next landing after a restart notes itself, and never repeats the one the cursor passed.
  await server.close()
  servers.splice(servers.indexOf(server), 1)
  const reopened = (await echoFixture({ home })).server
  await land(reopened, landing('s2', chat.id))
  await until(async () => (await notes(reopened)).length === 2)
  expect((await notes(reopened)).map((note) => (note.data as { sha: string }).sha)).toEqual([
    's1abcdef0',
    's2abcdef0',
  ])
})

it.concurrent("distils a landing with the submitter's summary in place of the abstract it had", async () => {
  const { server, distilled } = await echoFixture({ settings: { summaryModel: 'faux/faux-1' } })
  const chat = await second(server)
  await server.harness.commit(async (tx) => {
    const state = await tx.doc(Summaries, chat.id)
    state.summary = 'It polishes the sidebar.'
  }, context)
  await land(server, landing('s1', chat.id))
  await until(async () => distilled.length === 1)
  expect(distilled[0]).toContain(`Source for new or changed memories: #${chat.id}/3`)
  expect(distilled[0]).toContain('Landed s1abcde on main')
  expect(distilled[0]).toContain("Submitter's summary:\nIt polishes the sidebar.")
  expect(distilled[0]).toContain('Current memory (0 of 150):')
})

it.concurrent('leaves the keeper’s own landing unnoted', async () => {
  const { server } = await echoFixture()
  await land(server, landing('s1', ROOT_CONVERSATION_ID))
  // Nothing to do for the landing itself: it is already in conversation 1.
  await settled(server, ROOT_CONVERSATION_ID)
  expect(await notes(server)).toHaveLength(0)
})
