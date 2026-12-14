/**
 * `conclude`, as a branch runs it: it sends the result to its starter or leaves it as a note there, and it ends a
 * branch that has no starter without telling anybody.
 */
import type { FauxProviderHandle, FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId, EntryRecord } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { Messages, Started } from '@ultimate/ext/messages/api.ts'
import { UiState } from '@ultimate/server/ui-state.ts'
import { fixture, textOf } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** A provider whose route calls `conclude` on a `CONCLUDE {...}` input and answers anything else. */
const route = (faux: FauxProviderHandle): FauxResponseFactory => {
  const respond: FauxResponseFactory = (transcript) => {
    faux.appendResponses([respond])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text = textOf(last.content)
    if (last.role === 'user' && text.startsWith('CONCLUDE '))
      return fauxAssistantMessage([fauxToolCall('conclude', JSON.parse(text.slice(9)))], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage('ok')
  }
  return respond
}

const settings = { summaryModel: 'unavailable/test' }

const messages = async (server: Server) =>
  (await server.harness.snapshot(Messages, 1 as ConversationId, context))!.messages

const entries = async (server: Server, id: ConversationId) =>
  (await (await server.harness.conversation(id, context))!.context(context)).entries

const concludedIds = async (server: Server) =>
  (await server.harness.snapshot(UiState, 1 as ConversationId, context))?.[
    'ext.conversations.concluded'
  ] as number[] | undefined

/** Give branch `id` the input that concludes it, and wait for the run it starts. */
async function conclude(server: Server, id: ConversationId, args: Record<string, unknown>) {
  const branch = (await server.harness.conversation(id, context))!
  await branch.waitForIdle(context)
  await branch.submit({ type: 'input', content: 'CONCLUDE ' + JSON.stringify(args) }, context)
  await branch.waitForIdle(context)
  const results = (await entries(server, id)).filter((entry) => entry.kind === 'pi.tool-result')
  return results.length ? textOfResult(results.at(-1)!) : ''
}

/** The text of a tool result entry, whose model holds one message with the result. */
const textOfResult = (entry: EntryRecord) => textOf(entry.model?.[0]?.content)

it('wakes the starter with the branch result, and leaves a note there when it should not wake it', async () => {
  const { server } = await fixture({ settings, route })
  // A second conversation of the project, which hears the branch's result.
  const starter = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id as number
  const { result } = await server.call('lineage', 'startBranch', {
    text: 'Investigate the report',
    starter,
  })
  const branch = (result as { id: ConversationId }).id

  await conclude(server, branch, { text: 'The report is done', wake: true })
  expect(await messages(server)).toMatchObject([
    { from: branch, to: starter, text: 'The report is done', reply: false },
  ])
  // The turn ended at the call: no answer follows its result.
  expect((await entries(server, branch)).at(-1)?.kind).toBe('pi.tool-result')
  expect(await concludedIds(server)).toContain(branch)
  const woken = (await entries(server, branch)).filter((entry) => entry.kind === 'pi.tool-result')
  expect(textOfResult(woken.at(-1)!)).toContain('Branch concluded.')

  // A note is no message, and it starts no run in the starter.
  const before = (await messages(server)).length
  await conclude(server, branch, { text: 'A note for later', wake: false })
  expect(await messages(server)).toHaveLength(before)
  const note = (await entries(server, starter as ConversationId)).find(
    (entry) => entry.kind === 'lineage.note',
  )
  expect(note?.data).toMatchObject({ from: branch, text: 'A note for later' })
})

it('ends a branch with no starter, and sends nothing anywhere', async () => {
  const { server } = await fixture({ settings, route })
  const { result } = await server.call('lineage', 'startBranch', { text: 'Work it' })
  const branch = (result as { id: ConversationId }).id
  // A branch nobody started: it hears nothing, and its text has nowhere to go.
  await server.harness.commit(async (tx) => delete (await tx.doc(Started, branch)).by, context)
  const closing = await conclude(server, branch, { text: 'The result', wake: true })
  expect(closing).toContain('Branch concluded.')
  expect(await concludedIds(server)).toContain(branch)
  // The turn ended at the call, with nothing to tell.
  expect((await entries(server, branch)).at(-1)?.kind).toBe('pi.tool-result')
  expect(await messages(server)).toHaveLength(0)
  expect((await entries(server, 1 as ConversationId)).map((entry) => entry.kind)).not.toContain(
    'lineage.note',
  )
})
