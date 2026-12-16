/**
 * The landing history of the project on the extension harness: the note each landing of another conversation leaves in
 * conversation 1, and the project memory update it asks `memory` for. The note reactor is `lineage`'s before ULT-116.2
 * moved it into `workspaces`; the checks of the first two files hold on either revision.
 */
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { SubmissionLanded } from '@ultimate/ext/workspaces/api.ts'
import { emit, EventLog } from '@ultimate/server/events.ts'
import { context } from '@ultimate/server/harness.ts'
import { until } from '@ultimate/test/helpers.ts'
import {
  fixture,
  handled,
  land,
  landing,
  noted,
  notes,
  notesSettled,
  noteTasks,
  storedMemories,
  submitter,
  updates,
} from './landings-fixture.ts'

it.concurrent('notes a landing of another conversation once, with its text and data', async () => {
  const { server } = await fixture()
  const chat = await submitter(server)
  const first = await land(server, landing('s1', chat.id))
  await handled(server, first)
  const [one] = await noted(server, 1)
  expect(one.data).toEqual({
    at: 3,
    divergence: 'None',
    sha: 's1abcdef0123',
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
  // The text the model reads is the note, introduced as the lander's.
  expect(one.model?.[0]?.content).toBe(
    `Note from the lander: ${(one.data as { text: string }).text}`,
  )
  // A landing of another repository names it in the text, and keeps its summary and push in the data.
  await land(server, {
    ...landing('s2', chat.id),
    repository: { folder: 'vendor/lib', github: 'github.com/acme/lib' },
    summary: 'It polishes the sidebar.',
    pushed: 'origin/main',
  })
  const [, rich] = await noted(server, 2)
  expect(rich.data).toMatchObject({
    sha: 's2abcdef0123',
    repository: { folder: 'vendor/lib', github: 'github.com/acme/lib' },
    summary: 'It polishes the sidebar.',
    pushed: 'origin/main',
    text: `Landed s2abcde on main in vendor/lib from #${chat.id}/3 Land me (Landing):\nDiverged: None\nfeat: s2\nand 11 more\nChanged: landed.txt`,
  })
  // The same submission again leaves no second note, even once its event and delivery are handled.
  const again = await land(server, landing('s1', chat.id))
  await handled(server, again)
  await notesSettled(server)
  expect(await notes(server)).toHaveLength(2)
})

it.concurrent('writes the landing note with lineage disabled, and still distils the project memory', async () => {
  const { server } = await fixture({
    lineage: false,
    memorize: JSON.stringify({
      ops: [
        {
          op: 'add',
          slug: 'landed-memory',
          kind: 'fact',
          line: 'The landing changed this',
          body: 'It changed this in full.',
        },
      ],
    }),
  })
  const chat = await submitter(server)
  const event = await land(server, landing('s1', chat.id))
  await handled(server, event)
  // The note is `messages`' now, so a landing still leaves it while lineage is off.
  expect(await noteTasks(server)).toHaveLength(1)
  const [landed] = await noted(server, 1)
  expect(landed.kind).toBe('lineage.note')
  expect(landed.data).toMatchObject({
    from: chat.id,
    source: 'lander',
    sha: 's1abcdef0123',
    title: 'Land me',
    feature: 'Landing',
    text: `Landed s1abcde on main from #${chat.id}/3 Land me (Landing):\nDiverged: None\nfeat: s1\nand 11 more\nChanged: landed.txt`,
  })
  expect(landed.model?.[0]?.content).toBe(
    `Note from the lander: ${(landed.data as { text: string }).text}`,
  )
  // The memory update still starts once per landing.
  expect(await updates(server)).toHaveLength(1)
  await until(async () => Object.keys(await storedMemories(server)).length === 1)
  expect((await storedMemories(server))['landed-memory']).toMatchObject({
    kind: 'fact',
    line: 'The landing changed this',
    body: 'It changed this in full.',
    source: `#${chat.id}/3`,
  })
})

it.concurrent('writes no memory update while memory is disabled', async () => {
  const { server } = await fixture({ memory: false })
  const chat = await submitter(server)
  const event = await land(server, landing('s1', chat.id))
  await handled(server, event)
  await notesSettled(server)
  // The landing note is written by `messages`; memory is off, so no memory update is asked.
  expect(await notes(server)).toHaveLength(1)
  expect(await updates(server)).toHaveLength(0)
  expect(await storedMemories(server)).toEqual({})
})

it.concurrent('leaves the landing conversation 1 makes itself unnoted', async () => {
  const { server } = await fixture()
  const event = await land(server, landing('s1', ROOT_CONVERSATION_ID))
  await handled(server, event)
  // The reactor schedules no note task for it, so no note can arrive later.
  expect(await notes(server)).toHaveLength(0)
  expect(await noteTasks(server)).toHaveLength(0)
})

it.concurrent('asks memory for one update per landing, and none for the landing of conversation 1', async () => {
  const { server } = await fixture()
  const chat = await submitter(server)
  const event = await land(server, landing('s1', chat.id))
  await handled(server, event)
  await until(async () => (await updates(server)).length === 1)
  const [update] = await updates(server)
  expect(update.input).toEqual({
    root: ROOT_CONVERSATION_ID,
    submission: 's1',
    from: chat.id,
    at: 3,
    note: `Landed s1abcde on main from #${chat.id}/3 Land me (Landing):\nDiverged: None\nfeat: s1\nand 11 more\nChanged: landed.txt`,
  })
  const keeper = await land(server, landing('s2', ROOT_CONVERSATION_ID))
  await handled(server, keeper)
  expect(await updates(server)).toHaveLength(1)
})

it.concurrent('leaves landings from before its first start alone, and handles a new one', async () => {
  const { server } = await fixture()
  const chat = await submitter(server)
  // Past landings with no cursor of the reactor, as on a first start: it begins after the newest of them.
  const past = await server.harness.commit(async (tx) => {
    let newest = 0
    for (let index = 0; index < 3; index++)
      newest = (await emit(tx, SubmissionLanded, landing(`past-${index}`, chat.id))).id
    delete (await tx.doc(EventLog, ROOT_CONVERSATION_ID)).cursors['workspaces/landings']
    return newest
  }, context)
  // The reactor of whichever revision is loaded read them, and left them alone: no note, no note task, no update.
  await handled(server, past)
  await server.harness.waitForIdle(context)
  expect(await notes(server)).toHaveLength(0)
  expect(await noteTasks(server)).toHaveLength(0)
  expect(await updates(server)).toHaveLength(0)
  // A landing after it started is noted and updates the memory.
  await land(server, landing('new', chat.id))
  const [note] = await noted(server, 1)
  expect((note.data as { sha: string }).sha).toBe('newabcdef0123')
  await until(async () => (await updates(server)).length === 1)
  expect((await updates(server))[0].input).toMatchObject({ submission: 'new', from: chat.id })
})
