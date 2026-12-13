import type { Message } from '@earendil-works/pi-ai'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { ask, branchFrom, echoFixture, said, settled, textOf } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

const view = async (server: Server, id: ConversationId) =>
  (await server.harness.conversation(id, context))!.context(context)

/** A conversation's own notes, by the source that left them. */
const notes = async (server: Server, id: ConversationId) =>
  (await view(server, id)).entries
    .filter((entry) => entry.conversationId === id && entry.kind === 'lineage.note')
    .map((entry) => (entry.data as { source?: string }).source)

/** The marker conversation 1 holds for `branch`. */
const nodeOf = async (server: Server, branch: ConversationId) =>
  (await view(server, ROOT_CONVERSATION_ID)).entries.find(
    (entry) =>
      entry.kind === 'lineage.branched' && (entry.data as { branch?: number }).branch === branch,
  )!

/** The request whose last user message is `prompt`. */
const requestOf = (requests: readonly Message[][], prompt: string) =>
  requests.find(
    (messages) =>
      textOf(messages.findLast((message) => message.role === 'user')?.content) === prompt,
  )!

it('gives an idle branch a second input of its own when its tree changed meanwhile', async () => {
  const { server } = await echoFixture()
  const own = await branchFrom(server, { from: 1, prompt: 'Own work' })
  await settled(server, own)
  // The tree moved on after this branch went idle.
  const other = await branchFrom(server, { from: 1, prompt: 'Other work' })
  await settled(server, other)

  await ask(server, own, 'continue')
  expect(await notes(server, own)).toEqual([])
  // Its context ends with that input and the answer to it.
  expect(said((await view(server, own)).messages).slice(-2)).toEqual([
    ['user', 'continue'],
    ['assistant', 'echo continue'],
  ])
})

it('forks at the entry it is given, and starts every branch from its own prompt', async () => {
  const { server, requests } = await echoFixture()
  const a = await branchFrom(server, { from: 1, prompt: 'Feature A' })
  await settled(server, a)
  const node = await nodeOf(server, a)
  const b = await branchFrom(server, { from: 1, prompt: 'Feature B' })
  await settled(server, b)

  // Forked at A's marker, before B started: its stored history ends there, and its model still sees only its prompt.
  const early = await branchFrom(server, { from: 1, at: node.id, prompt: 'Feature C' })
  await settled(server, early)
  expect(said(requestOf(requests, 'Feature C'))).toEqual([
    ['user', `You are conversation #${early}.`],
    ['user', 'Feature C'],
  ])
  // Its stored history ends at A's marker: the model context starts at its prompt, the entries stay readable.
  const history = await (await server.harness.conversation(early, context))!.entries(
    { order: 'ascending' },
    200,
    undefined,
    context,
  )
  expect(
    history.items.filter((entry) => entry.conversationId === ROOT_CONVERSATION_ID).at(-1)?.id,
  ).toBe(node.id)

  // A branch of a branch starts from its own prompt too, not from what its source saw.
  const nested = await branchFrom(server, { from: b, prompt: 'Nested in B' })
  await settled(server, nested)
  expect(said(requestOf(requests, 'Nested in B'))).toEqual([
    ['user', `You are conversation #${nested}.`],
    ['user', 'Nested in B'],
  ])
  expect(await notes(server, nested)).toEqual([])
})
