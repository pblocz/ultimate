import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Message } from '@earendil-works/pi-ai'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { CommitPublication, ConversationId, EntryRecord } from '@earendil-works/pi-durable'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { onCommit } from '@ultimate/lib/commits.ts'
import { Tally } from '../server.ts'
import { Branch, Branched } from '../api.ts'
import { Plan } from '@ultimate/ext/plan/server.ts'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import type { HistoryResponse } from '@ultimate/shared/protocol.ts'
import {
  branchProbe,
  fauxServer,
  post,
  seedTally,
  sourceCopy,
  temp,
  until,
} from '@ultimate/test/helpers.ts'
import { image, said, section, settled, tallyTokens, textOf } from './lineage-fixture.ts'

/**
 * The one full server of the lineage fast suite: the branch goes through the browser route and its action, the
 * extension manager's trace, and the core's history route, which the smaller fixtures leave out.
 */
let ultimateRoot: string
beforeAll(async () => {
  ultimateRoot = await sourceCopy(await temp())
  await branchProbe(ultimateRoot)
  await writeFile(
    join(ultimateRoot, '.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test' }),
  )
})
type Server = Awaited<ReturnType<typeof fauxServer>>
const servers: Server[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

/** A server whose provider echoes the last user text and counts every conversation request. */
async function fixture() {
  const home = await temp('ultimate-lineage-server-')
  const server = await fauxServer({ ultimateRoot, home, userHome: home })
  servers.push(server)
  const requests: Message[][] = []
  const respond = async (transcript: { messages: Message[] }) => {
    server.host.faux!.appendResponses([respond])
    requests.push([...transcript.messages])
    const final = transcript.messages.at(-1)!
    if (final.role === 'toolResult') return fauxAssistantMessage(`Tool: ${textOf(final.content)}`)
    const last = transcript.messages.findLast((message) => message.role === 'user')
    return fauxAssistantMessage(`echo ${textOf(last?.content)}`)
  }
  server.host.faux!.setResponses([respond])
  return { server, requests }
}

/** A branch through the browser route, as the `branch` tool starts it. */
async function branchFromHttp(server: Server, args: Record<string, unknown>) {
  if (args.from === 1) await seedTally(server.harness)
  const { status, data } = await post(server, '/api/extensions/branch-probe/actions/branch', {
    args,
  })
  expect([status, data.error]).toEqual([200, undefined])
  return data.result.id as ConversationId
}

it('branches from a tally: the root gets the prompt node, the branch starts from the tally and its prompt', async () => {
  const { server, requests } = await fixture()
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Plan, server.root.id)).epics.E1 = {
      key: 'E1',
      title: 'Root work',
      body: 'Body',
      status: 'in_progress',
      tasks: {},
    }
  }, context)
  const publications: CommitPublication[] = []
  const stop = onCommit(server.harness, (publication) => publications.push(publication))
  const first = await branchFromHttp(server, { from: 1, prompt: 'Add notes between conversations' })
  stop()
  const creation = publications.find((publication) =>
    publication.changes.some(
      (change) => change.type === 'conversation' && change.value.id === first,
    ),
  )!
  const initialized = (kind: string) =>
    creation.changes.find(
      (change) =>
        change.type === 'document' &&
        change.conversationId === first &&
        change.record.kind === kind,
    )
  expect(initialized(Metadata.definition.kind)).toMatchObject({
    value: { title: 'Add notes between conversations' },
  })
  // The creation commit carries the `lineage.branched` event; conversations and plan react to it.
  expect(
    creation.changes.some(
      (change) => change.type === 'entry' && change.value.kind === Branched.kind,
    ),
  ).toBe(true)
  await settled(server, first)
  // Built-ins' calls through API handles are traced: lineage reads the branch's workspace through want(WorkspacesApi).
  await until(() =>
    server.extensions.trace
      .query()
      .some(
        (row) =>
          row.kind === 'service' &&
          row.caller === 'lineage' &&
          row.callee === 'workspaces' &&
          row.name === 'workspaces.get' &&
          row.ok,
      ),
  )
  expect((await server.harness.snapshot(Summaries, first, context))?.generatedTitle).toBe(
    'Add notes between conversations',
  )
  // A branch starts with an empty plan, already in its first request; the root keeps its own.
  expect((await server.harness.snapshot(Plan, first, context))?.epics).toEqual({})
  expect(JSON.stringify(requests[0])).not.toContain('Root work')
  expect(
    Object.keys((await server.harness.snapshot(Plan, server.root.id, context))!.epics),
  ).toEqual(['E1'])

  // The empty root became a tally at the reset its first branch forked from.
  const tally = await server.root.context(context)
  const [reset, node] = tally.entries
  expect(reset.kind).toBe('pi.reset')
  expect((await server.harness.snapshot(Tally, server.root.id, context))?.since).toBe(reset.id)
  expect(node.kind).toBe('lineage.branched')
  expect(node.data).toEqual({
    branch: first,
    at: reset.id,
    intent: 'Add notes between conversations',
  })
  expect(said(tally.messages)).toEqual([
    ['user', `#${first} started from #1/${reset.id}: Add notes between conversations`],
  ])
  // The first branch reads its prompt once, as its own input, with no brief.
  const view = await (await server.harness.conversation(first, context))!.context(context)
  expect(view.entries.map((entry) => entry.kind)).not.toContain('lineage.branched')
  expect(view.entries.filter((entry) => entry.kind === 'pi.reset')).toEqual([reset])
  expect(said(view.messages)).toEqual([
    ['user', `You are conversation #${first}.`],
    ['user', 'Add notes between conversations'],
    ['assistant', 'echo Add notes between conversations'],
  ])
  expect((await server.harness.snapshot(Branch, first, context))?.branch).toEqual({
    from: 1,
    at: reset.id,
    intent: 'Add notes between conversations',
  })

  // The next branch starts from the tally's tip: its first request is the tally, then its prompt with the image.
  const later = await branchFromHttp(server, {
    from: 1,
    prompt: 'Look at this',
    images: [{ data: image.data, mimeType: image.mimeType }],
  })
  await settled(server, later)
  const request = requests.find(
    (messages) =>
      textOf(messages.findLast((message) => message.role === 'user')?.content) === 'Look at this',
  )!
  expect(said(request)).toEqual([
    ['user', `#${first} started from #1/${reset.id}: Add notes between conversations`],
    ['user', `You are conversation #${later}.`],
    ['user', 'Look at this'],
  ])
  expect(request.at(-1)!.content).toEqual([{ type: 'text', text: 'Look at this' }, image])
  const nodes = (await server.root.context(context)).entries.filter(
    (entry) => entry.kind === 'lineage.branched',
  )
  expect(nodes.map((entry) => entry.data)).toEqual([
    { branch: first, at: reset.id, intent: 'Add notes between conversations' },
    { branch: later, at: node.id, intent: 'Look at this', images: 1 },
  ])
  expect(textOf(nodes[1].model?.[0]?.content)).toBe(
    `#${later} started from #1/${node.id}: Look at this`,
  )
  // Images are counted on the node for display, never copied into the tally or its model text.
  expect(JSON.stringify(nodes[1])).not.toContain(image.data)
  await until(
    async () =>
      (await server.harness.snapshot(Tally, server.root.id, context))?.tokens ===
      (await tallyTokens(server, server.root.id)),
  )

  // History pages from the branch back into the entries it inherited.
  const history = (await (
    await fetch(
      `${server.url}/api/conversations/${later}/history?before=${view.entries.at(-1)!.id}`,
    )
  ).json()) as HistoryResponse
  expect(
    history.entries.some(
      (entry: EntryRecord) => entry.conversationId === ROOT_CONVERSATION_ID && entry.id === node.id,
    ),
  ).toBe(true)

  // A tally gets no prompt section, since it never requests; a branch learns where its context starts.
  expect(await section(server, ROOT_CONVERSATION_ID)).toBeUndefined()
  expect(await section(server, first)).toContain(
    `Branched from #1 at entry ${reset.id} for: Add notes between conversations\nRoot: #1.\nYour context starts with the tally of your tree`,
  )
  expect(
    (await post(server, '/api/extensions/lineage/actions/info', { args: { id: first } })).data
      .result,
  ).toMatchObject({
    roots: [1],
    root: 1,
    branch: { from: 1, intent: 'Add notes between conversations' },
  })
  // The browser route refuses to run a turn in a tally.
  const refused = await post(server, '/api/conversations/1/submit', { text: 'Run here' })
  expect(refused.status).not.toBe(200)
})
