import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Message } from '@earendil-works/pi-ai'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { CommitPublication, ConversationId, EntryRecord } from '@earendil-works/pi-durable'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { onCommit } from '@ultimate/lib/commits.ts'
import { Branch, Branched } from '../api.ts'
import { Summaries } from '@ultimate/ext/conversations/summary.ts'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import type { HistoryResponse } from '@ultimate/shared/protocol.ts'
import {
  branchProbe,
  fauxServer,
  post,
  seedHead,
  sourceCopy,
  temp,
} from '@ultimate/test/helpers.ts'
import { image, said, section, settled, textOf } from './lineage-fixture.ts'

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
  if (args.from === 1) await seedHead(server.harness)
  const { status, data } = await post(server, '/api/extensions/branch-probe/actions/branch', {
    args,
  })
  expect([status, data.error]).toEqual([200, undefined])
  return data.result.id as ConversationId
}

it('branches from a tally: the root gets the prompt node, the branch starts from the tally and its prompt', async () => {
  const { server, requests } = await fixture()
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
  // The creation commit carries the `lineage.branched` event; conversations reacts to it.
  expect(
    creation.changes.some(
      (change) => change.type === 'entry' && change.value.kind === Branched.kind,
    ),
  ).toBe(true)
  await settled(server, first)
  expect((await server.harness.snapshot(Summaries, first, context))?.generatedTitle).toBe(
    'Add notes between conversations',
  )

  // The empty conversation got one entry to fork from, and keeps one display-only marker of the branch.
  const keeper = await server.root.context(context)
  const [reset, marker] = keeper.entries
  expect(reset.kind).toBe('pi.reset')
  expect(marker.kind).toBe('lineage.branched')
  expect(marker.model).toBeUndefined()
  expect(marker.data).toEqual({
    branch: first,
    at: reset.id,
    intent: 'Add notes between conversations',
  })
  expect(said(keeper.messages)).toEqual([])
  // The first branch reads its prompt once, as its own input.
  const view = await (await server.harness.conversation(first, context))!.context(context)
  expect(view.entries.map((entry) => entry.kind)).not.toContain('lineage.branched')
  expect(view.entries.filter((entry) => entry.kind === 'pi.reset')).toHaveLength(1)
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

  // The next branch starts at the keeper's tip plus its own prompt with the image.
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
    ['user', `You are conversation #${later}.`],
    ['user', 'Look at this'],
  ])
  expect(request.at(-1)!.content).toEqual([{ type: 'text', text: 'Look at this' }, image])
  const nodes = (await server.root.context(context)).entries.filter(
    (entry) => entry.kind === 'lineage.branched',
  )
  expect(nodes.map((entry) => entry.data)).toEqual([
    { branch: first, at: reset.id, intent: 'Add notes between conversations' },
    { branch: later, at: marker.id, intent: 'Look at this', images: 1 },
  ])
  // Each marker is display-only, and images are counted on it, never copied into it.
  expect(nodes.every((node) => node.model === undefined)).toBe(true)
  expect(JSON.stringify(nodes[1])).not.toContain(image.data)

  // History pages from the branch back into the entries it inherited.
  const history = (await (
    await fetch(
      `${server.url}/api/conversations/${later}/history?before=${view.entries.at(-1)!.id}`,
    )
  ).json()) as HistoryResponse
  expect(
    history.entries.some(
      (entry: EntryRecord) =>
        entry.conversationId === ROOT_CONVERSATION_ID && entry.id === marker.id,
    ),
  ).toBe(true)

  // A branch learns where its context starts and that the memory is a tool away.
  expect(await section(server, first)).toContain(
    `Branched from #1 at entry ${reset.id} for: Add notes between conversations\nYour project's memory is kept in #1`,
  )
  expect(await section(server, ROOT_CONVERSATION_ID)).not.toContain('Branched from')
  // The browser route runs a turn in conversation 1: it is an ordinary conversation.
  const accepted = await post(server, '/api/conversations/1/submit', { text: 'Run here' })
  expect([200, 202]).toContain(accepted.status)
})
