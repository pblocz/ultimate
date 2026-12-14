/**
 * What `workspaces` owns of the project's landing history: the event a note's arrival emits, and the `landings` action
 * the sidebar reads. Both are new in ULT-116.2, so this file does not run on the revision before it.
 */
import { expect, it } from 'vitest'
import type { JsonValue } from '@earendil-works/chord/json'
import type { JsonObject } from '@earendil-works/pi-durable'
import { LandingNoted } from '@ultimate/ext/workspaces/api.ts'
import { leaveNote } from '@ultimate/ext/lineage/server.ts'
import { context } from '@ultimate/server/harness.ts'
import { eventHost, until } from '@ultimate/test/helpers.ts'
import {
  fixture,
  handled,
  land,
  landing,
  notes,
  noteTasks,
  submitter,
  updates,
} from './landings-fixture.ts'

it.concurrent("emits the noted event once the note is stored, with the landing's submission", async () => {
  const { server } = await fixture()
  const chat = await submitter(server)
  const log = eventHost(() => server.harness, 'test').eventLog
  // The event is awaited first: when it is read, the note it announces is already in conversation 1.
  await land(server, landing('s1', chat.id))
  await until(async () => (await log.recent({ events: [LandingNoted] })).length > 0)
  const [notedEvent] = await log.recent({ events: [LandingNoted] })
  expect(notedEvent.data).toEqual({ submission: 's1' })
  expect(await notes(server)).toHaveLength(1)
})

it.concurrent('emits no noted event without lineage to write the note', async () => {
  const { server } = await fixture({ lineage: false })
  const chat = await submitter(server)
  const log = eventHost(() => server.harness, 'test').eventLog
  const event = await land(server, landing('s1', chat.id))
  await handled(server, event)
  // The reactor schedules nothing without its provider: no task can write the note later.
  await server.harness.waitForIdle(context)
  // Handled and finished: no note, no note task, no memory update, and no event that would say one arrived.
  expect(await notes(server)).toHaveLength(0)
  expect(await noteTasks(server)).toHaveLength(0)
  expect(await updates(server)).toHaveLength(0)
  expect(await log.recent({ events: [LandingNoted] })).toHaveLength(0)
})

/** A landing note conversation 1 holds, written as the lander writes it: `body` is the note's data. */
const note = (
  server: Awaited<ReturnType<typeof fixture>>['server'],
  from: number,
  body: JsonObject,
) =>
  leaveNote(
    { harness: () => server.harness },
    1,
    `Landed ${typeof body.sha === 'string' ? body.sha : 'a commit'} on main`,
    { from, source: 'lander', data: body },
  )

it.concurrent('lists the landings newest first, each with the compare link of its range', async () => {
  const { server } = await fixture()
  const chat = await submitter(server)
  // Oldest first: a landing with a base, two from before notes recorded one, one of a repository off GitHub, and one of
  // another repository on it.
  await note(server, chat.id, {
    sha: 'a1',
    base: 'z0',
    commits: [{ sha: 'aaa', subject: 'feat: a' }],
    more: 2,
    title: 'A',
  })
  await note(server, chat.id, { sha: 'b1', commits: [{ sha: 'bbb', subject: 'feat: b' }], more: 0 })
  await note(server, chat.id, {
    sha: 'c1',
    repository: { folder: 'vendor/lib', github: null },
    commits: [{ sha: 'ccc', subject: 'feat: c' }],
    more: 0,
  })
  await note(server, chat.id, { sha: 'd1', commits: [{ sha: 'ddd', subject: 'feat: d' }], more: 0 })
  await note(server, chat.id, {
    sha: 'e1',
    repository: { folder: 'other', github: 'github.com/acme/other' },
    commits: [{ sha: 'eee', subject: 'feat: e' }],
    more: 0,
  })
  // A landing note with no sha is no landing: the project's own notes are not landings.
  await leaveNote({ harness: () => server.harness }, 1, 'Keep it quiet.', { from: chat.id })
  const landings = async (args?: unknown) => {
    const result = (await server.extensions.invoke(
      'workspaces',
      'landings',
      (args ?? null) as JsonValue,
      new AbortController().signal,
    )) as {
      entry: number
      sha: string
      base?: string
      commits: number
      from?: number
      title?: string
      compare?: string
    }[]
    return result
  }
  const link = (repo: string, base: string, sha: string) =>
    `https://diffshub.com/${repo}/compare/${base}...${sha}`

  // The default limit is 3, newest first.
  const three = await landings()
  expect(three.map((row) => row.sha)).toEqual(['e1', 'd1', 'c1'])
  expect(three.map((row) => row.compare)).toEqual([
    // The landing of another repository links its own repository, from the landing before it.
    link('acme/other', 'd1', 'e1'),
    // No base recorded: the landing before it, inside the limit, is its base.
    link('acme/widgets', 'c1', 'd1'),
    // A repository that is not on GitHub has no link, though the project's is.
    undefined,
  ])
  // A whole row, so a field a note recorded is neither lost nor invented.
  expect(three[2]).toEqual({
    type: 'landed',
    entry: expect.any(Number),
    at: expect.any(Number),
    sha: 'c1',
    commits: 1,
    from: chat.id,
    repository: { folder: 'vendor/lib', github: null },
  })
  expect(three[1]).toEqual({
    type: 'landed',
    entry: expect.any(Number),
    at: expect.any(Number),
    sha: 'd1',
    commits: 1,
    from: chat.id,
    compare: link('acme/widgets', 'c1', 'd1'),
  })

  // One landing only: the landing before it is outside the limit, and it is still its base.
  expect(await landings({ limit: 1 })).toMatchObject([
    { sha: 'e1', compare: link('acme/other', 'd1', 'e1') },
  ])
  // A limit that is not a whole number is no limit: the default answer stands.
  expect(await landings({ limit: 1.5 })).toHaveLength(3)
  // Every landing: the oldest takes its own base, and the one before takes the next one's sha.
  const all = await landings({ limit: 20 })
  expect(all.map((row) => row.sha)).toEqual(['e1', 'd1', 'c1', 'b1', 'a1'])
  expect(all[3].compare).toBe(link('acme/widgets', 'a1', 'b1'))
  expect(all[4].compare).toBe(link('acme/widgets', 'z0', 'a1'))
  expect(all[4]).toEqual({
    type: 'landed',
    entry: expect.any(Number),
    at: expect.any(Number),
    sha: 'a1',
    base: 'z0',
    commits: 3,
    title: 'A',
    from: chat.id,
    compare: link('acme/widgets', 'z0', 'a1'),
  })
  // No call returns more than 20 landings.
  for (let index = 0; index < 21; index++)
    await note(server, chat.id, { sha: `cap-${index}`, commits: [], more: 0 })
  expect(await landings({ limit: 50 })).toHaveLength(20)
  expect(await landings()).toHaveLength(3)
})
