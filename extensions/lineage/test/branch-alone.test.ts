/**
 * The branch start and its facts without the coding workflow: `lineage` alone configures the coordinator, and it
 * publishes the questions a branch asks and the answers they get.
 */
import { resolve } from 'node:path'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { Family } from '@ultimate/ext/models/api.ts'
import { eventHost } from '@ultimate/test/helpers.ts'
import { Branch, BranchQuestionAsked, BranchQuestionResolved } from '../api.ts'
import { fixture, runTool } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** A project extension that answers a question as the user does, through the messages service. */
const messagesProbe = `import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { MessagesApi } from ${JSON.stringify(resolve('extensions/messages/api.ts'))}

export default { name: 'messages-probe' }
export const actions = {
  answer: async (args, { host }) =>
    host.need(MessagesApi).answer(args.messageId, args.text, BACKGROUND_CONTEXT),
  dismiss: async (args, { host }) =>
    host.need(MessagesApi).dismiss(args.messageId, BACKGROUND_CONTEXT),
}
`

/** The project settings of every file here: the coding workflow is off, so lineage stands alone. */
const settings = {
  extensions: { disable: ['web', 'update', 'coding-workflow'] },
  summaryModel: 'unavailable/test',
}
/** A family that is not the default, on the model the faux provider serves. */
const families = { modelFamilies: { families: { lead: { model: 'faux/faux-2' } } } }
/** A second model, so a branch on `lead` cannot pass for the default one. */
const models = [{ id: 'faux-1' }, { id: 'faux-2' }]

const branchOf = (server: Server, id: number) =>
  server.harness.snapshot(Branch, id as ConversationId, context)

const eventLog = (server: Server) => eventHost(() => server.harness, 'test').eventLog

const familyOf = (server: Server, id: number) =>
  server.harness.snapshot(Family, id as ConversationId, context)

/** Start a branch of conversation 1, as the child of it, and answer its id. */
async function start(server: Server) {
  const { result, error } = await server.call('lineage', 'startBranch', {
    text: 'Investigate the report',
  })
  expect(error).toBeUndefined()
  return (result as { id: ConversationId }).id
}

it('configures the coordinator from lineage alone, on the family the start chose', async () => {
  const { server } = await fixture({ settings, userSettings: families, models })
  const { result } = await server.call('lineage', 'startBranch', {
    text: 'Investigate the report',
    family: 'lead',
  })
  const id = (result as { id: ConversationId }).id
  // The one coordinator definition is lineage's: its text is the branch's instructions.
  const agent = await (await server.harness.conversation(id, context))!.agent(context)
  expect(agent.instructions).toContain('You coordinate one branch')
  expect(agent.model).toEqual({ provider: 'faux', modelId: 'faux-2' })
  expect((await familyOf(server, id))?.name).toBe('lead')
  expect((await branchOf(server, id))?.branch?.from).toBe(1)
})

it('starts a branch in the shared folder when workspaces is disabled', async () => {
  const { server } = await fixture({
    settings: {
      extensions: { disable: ['web', 'update', 'coding-workflow', 'workspaces'] },
      summaryModel: 'unavailable/test',
    },
    models,
  })
  const { result, error } = await server.call('lineage', 'startBranch', {
    text: 'Work in the shared folder',
  })
  expect(error).toBeUndefined()
  const id = (result as { id: ConversationId }).id
  expect((await branchOf(server, id))?.branch?.mode).toMatchObject({
    isolated: false,
    reason: 'Worktree isolation is not available',
  })
})

it('publishes the questions a branch asks and their answer, and nothing for another conversation', async () => {
  const { server } = await fixture({ settings, probes: { 'messages-probe': messagesProbe } })
  const branch = await start(server)
  const asked = async () => eventLog(server).recent({ events: [BranchQuestionAsked], limit: 10 })
  const resolved = async () =>
    eventLog(server).recent({ events: [BranchQuestionResolved], limit: 10 })

  await runTool(server, branch, 'messages', 'ask_user', {
    text: 'Which path?',
    questions: [{ text: 'Which path?', kind: 'text' }],
    wait: false,
  })
  const question = (await server.harness.snapshot(
    Messages,
    1 as ConversationId,
    context,
  ))!.messages.find((message) => message.to === 'user')!
  expect(await asked()).toMatchObject([{ data: { branch, question: question.id } }])

  const { result } = await server.call('messages-probe', 'answer', {
    messageId: question.id,
    text: 'The short one',
  })
  expect(await resolved()).toMatchObject([
    {
      data: {
        branch,
        question: question.id,
        response: result,
        outcome: 'answered',
      },
    },
  ])

  // A second question of the same branch, dismissed, publishes its own outcome and response.
  await runTool(server, branch, 'messages', 'ask_user', {
    text: 'And the name?',
    questions: [{ text: 'And the name?', kind: 'text' }],
    wait: false,
  })
  const second = (await server.harness.snapshot(Messages, 1 as ConversationId, context))!.messages
    .filter((message) => message.to === 'user')
    .at(-1)!
  const dismissal = (await server.call('messages-probe', 'dismiss', { messageId: second.id }))
    .result
  const answered = (await resolved()).map((event) => event.data)
  expect(answered).toHaveLength(2)
  expect(answered).toEqual(
    expect.arrayContaining([
      { branch, question: question.id, response: result, outcome: 'answered' },
      { branch, question: second.id, response: dismissal, outcome: 'dismissed' },
    ]),
  )

  // An ordinary conversation asks the same question, and publishes neither fact.
  const ordinary = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await runTool(server, ordinary, 'messages', 'ask_user', {
    text: 'Which path?',
    questions: [{ text: 'Which path?', kind: 'text' }],
    wait: false,
  })
  const other = (await server.harness.snapshot(Messages, 1 as ConversationId, context))!.messages
    .filter((message) => message.to === 'user')
    .at(-1)!
  expect(other.from).toBe(ordinary)
  await server.call('messages-probe', 'dismiss', { messageId: other.id })
  expect(await asked()).toHaveLength(2)
  expect(await resolved()).toHaveLength(2)
})
