/**
 * The one branch start, over the extension harness: the `branch` tool and the `startBranch` action leave the same
 * records, and a start without a starter takes the one the `branch-starter` point names.
 */
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import { expect, it } from 'vitest'
import { eventHost } from '@ultimate/test/helpers.ts'
import { Family } from '@ultimate/ext/models/api.ts'
import { Messages, Started } from '@ultimate/ext/messages/api.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { Branch, BranchSettingsDoc, BranchStarted } from '../api.ts'
import { fixture, runTool, textOf } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** A project extension that registers a branch setting, whose value a test can name. */
const settingsProbe = `import { BranchSettings } from ${JSON.stringify(resolve('extensions/lineage/api.ts'))}

export default function settingsProbe(host) {
  host.onOpen(async () => {
    host.need(BranchSettings).register({
      key: 'probe',
      text: 'A value the branch records',
      parse: async (value) => ({ id: value }),
    })
  })
  return { name: 'settings-probe' }
}
`

/** The project settings these files share: no summary, so a branch keeps the title it was given. */
const settings = { summaryModel: 'unavailable/test' }
/** A family that is not the default, on the model the faux provider serves. */
const families = { modelFamilies: { families: { lead: { model: 'faux/faux-1' } } } }

const branchOf = (server: Server, id: number) =>
  server.harness.snapshot(Branch, id as ConversationId, context)

const labelOf = (server: Server, id: number) =>
  server.harness.commit(async (tx) => (await tx.doc(Metadata, id as ConversationId)).label, context)

const familyOf = (server: Server, id: number) =>
  server.harness.snapshot(Family, id as ConversationId, context)

const startedBy = (server: Server, id: number) =>
  server.harness.snapshot(Started, id as ConversationId, context).then((started) => started?.by)

const messagesOf = (server: Server) =>
  server.harness.snapshot(Messages, 1 as ConversationId, context)

/** A second top-level conversation, which a start can point at. */
const conversation = async (server: Server) =>
  (await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)).id

it('starts a branch from the `branch` tool: its fork point, its marker, its first message and its id', async () => {
  const { server } = await fixture({
    settings,
    userSettings: families,
    probes: { 'settings-probe': settingsProbe },
  })
  const source = await conversation(server)
  const before = await server.harness.commit(async (tx) => {
    await tx.appendEntry(source, {
      kind: 'pi.user',
      model: [{ role: 'user', content: 'Start a branch', timestamp: 1 }],
    })
    return (await tx.appendEntry(source, { kind: 'test.point', data: {} })).id
  }, context)
  // The caller's newest entry is the assistant message whose tool call starts the branch.
  await server.harness.commit(
    (tx) =>
      tx.appendEntry(source, {
        kind: 'pi.assistant',
        model: [fauxAssistantMessage([fauxToolCall('branch', {})])],
      }),
    context,
  )
  const { text } = await runTool(server, source, 'lineage', 'branch', {
    prompt: 'Do the work',
    isolated: false,
  })
  // The result names the branch the start made.
  expect(text).toMatch(/^Branch #\d+ started in the shared folder; message \d+ sent\.$/)
  const id = Number(/#(\d+)/.exec(text)![1])
  // It forks the entry before its own call, and marks only the source as branched.
  expect((await branchOf(server, id))?.branch).toMatchObject({
    from: source,
    at: before,
    intent: 'Do the work',
  })
  const marker = (
    await (await server.harness.conversation(source, context))!.context(context)
  ).entries.at(-1)!
  expect(marker.kind).toBe('lineage.branched')
  expect((marker.data as { branch: number }).branch).toBe(id)
  // It configures the coordinator, and sends the prompt as the caller's one-way message.
  expect(await labelOf(server, id)).toBe('coordinator')
  const sent = (await messagesOf(server))!.messages.filter((message) => message.to === id)
  expect(sent).toMatchObject([{ from: source, to: id, text: 'Do the work', reply: false }])
  // The tool delivers no prompt of its own: the branch waits for the message above, which this harness does not
  // deliver, and a prompt task of its own would have put the text here already.
  await (await server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
  const inputs = (
    await (await server.harness.conversation(id as ConversationId, context))!.context(context)
  ).entries.filter((entry) => entry.kind === 'pi.user')
  expect(inputs).toEqual([])
})

it('starts a branch from `startBranch`: the fork source, the label, the starter and its first input', async () => {
  const { server } = await fixture({ settings })
  const starter = await conversation(server)
  const { result, error } = await server.call('lineage', 'startBranch', {
    text: 'Fix the sidebar',
    starter,
  })
  expect(error).toBeUndefined()
  const { id } = result as { id: ConversationId }
  expect((await branchOf(server, id))?.branch?.from).toBe(starter)
  expect(await labelOf(server, id)).toBe('coordinator')
  expect(await startedBy(server, id)).toBe(starter)
  // The text is the branch's own first input, already admitted when the action answers.
  const entries = (await (await server.harness.conversation(id, context))!.context(context)).entries
  const first = entries.find((entry) => entry.kind === 'pi.user')!
  expect(textOf(first.model?.[0]?.content)).toBe('Fix the sidebar')
})

it('holds the same records for the tool and the action, with the choices each was given', async () => {
  const { server } = await fixture({
    settings,
    userSettings: families,
    probes: { 'settings-probe': settingsProbe },
  })
  const source = await conversation(server)
  await server.harness.commit(
    (tx) => tx.appendEntry(source, { kind: 'test.point', data: {} }),
    context,
  )
  // A folder of the project that is not its root: the mode names it, and the branch works in it.
  await mkdir(join(server.host.projectRoot, 'sub'))
  const choices = {
    title: 'A title the caller gave',
    family: 'lead',
    path: 'sub',
    isolated: false,
    settings: { probe: 'ULT-1' },
  }
  const viaTool = await runTool(server, source, 'lineage', 'branch', {
    ...choices,
    prompt: 'Shared work',
  })
  const toolId = Number(/#(\d+)/.exec(viaTool.text)![1])
  const { result } = await server.call('lineage', 'startBranch', {
    ...choices,
    text: 'Shared work',
  })
  const actionId = (result as { id: ConversationId }).id
  expect(actionId).not.toBe(toolId)
  for (const id of [toolId, actionId]) {
    expect(await labelOf(server, id)).toBe('coordinator')
    expect((await familyOf(server, id))?.name).toBe('lead')
    expect((await branchOf(server, id))?.branch).toMatchObject({
      intent: 'Shared work',
      mode: { isolated: false, folder: 'sub' },
    })
    expect(await server.harness.snapshot(BranchSettingsDoc, id as ConversationId, context)).toEqual(
      {
        probe: { id: 'ULT-1' },
      },
    )
    expect(
      await server.harness.commit(
        async (tx) => (await tx.doc(Metadata, id as ConversationId)).title,
        context,
      ),
    ).toBe('A title the caller gave')
  }
  // The start publishes what it recorded, for the extensions that react to it.
  const started = await eventHost(() => server.harness, 'test').eventLog.recent({
    events: [BranchStarted],
    limit: 10,
  })
  expect(started.map((event) => event.data)).toEqual(
    expect.arrayContaining([
      { branch: toolId, settings: { probe: { id: 'ULT-1' } } },
      { branch: actionId, settings: { probe: { id: 'ULT-1' } } },
    ]),
  )
  expect(started).toHaveLength(2)

  // They differ only in what they fork and how the prompt arrives.
  expect((await branchOf(server, toolId))?.branch?.from).toBe(source)
  expect((await branchOf(server, actionId))?.branch?.from).toBe(1)
  expect(
    (await messagesOf(server))!.messages.filter((message) => message.to === toolId),
  ).toHaveLength(1)
  expect(
    (await messagesOf(server))!.messages.filter((message) => message.to === actionId),
  ).toHaveLength(0)
})

it('records the standing conversation as the starter of a start without one, and forks the project root', async () => {
  const { server } = await fixture({ settings })
  // @ultimate's own conversation, which the project opens on demand: the point reads the standing index.
  const { result: standing } = await server.call('subagents', 'standing', { name: 'ultimate' })
  expect(standing).not.toBe(1)
  expect((await server.harness.snapshot(Standing, 1 as ConversationId, context))?.ultimate).toBe(
    standing,
  )
  const { result } = await server.call('lineage', 'startBranch', { text: 'Merge upstream' })
  const { id } = result as { id: ConversationId }
  expect((await branchOf(server, id))?.branch?.from).toBe(1)
  expect(await startedBy(server, id)).toBe(standing)
})

it('records no starter for a start without one when the point has no conversation to name', async () => {
  // supercoordinator is enabled, and the project has no standing conversation bound yet: the point answers none.
  const { server } = await fixture({ settings })
  const { result } = await server.call('lineage', 'startBranch', { text: 'Merge upstream' })
  const { id } = result as { id: ConversationId }
  expect((await branchOf(server, id))?.branch?.from).toBe(1)
  expect(await startedBy(server, id)).toBeUndefined()
})

it('schedules the prompt of a start that leaves delivery to the branch', async () => {
  const { server } = await fixture({ settings })
  // The service itself, without `deliver: false`: the branch's prompt is its own first input.
  const { result, error } = await server.call('lineage-probe', 'start', {
    from: 1,
    text: 'Work it alone',
  })
  expect(error).toBeUndefined()
  const id = (result as { id: ConversationId }).id
  const branch = (await server.harness.conversation(id, context))!
  await branch.waitForIdle(context)
  const inputs = (await branch.context(context)).entries.filter((entry) => entry.kind === 'pi.user')
  expect(inputs.map((entry) => textOf(entry.model?.[0]?.content))).toEqual(['Work it alone'])
})
