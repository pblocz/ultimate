/**
 * The branch start and its facts without the coding workflow: `lineage` alone configures the coordinator, and it
 * publishes the questions a branch asks and the answers they get.
 */
import { resolve } from 'node:path'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { Messages } from '@ultimate/ext/messages/api.ts'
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

const branchOf = (server: Server, id: number) =>
  server.harness.snapshot(Branch, id as ConversationId, context)

const eventLog = (server: Server) => eventHost(() => server.harness, 'test').eventLog

/** Start a branch of conversation 1, as the child of it, and answer its id. */
async function start(server: Server) {
  const { result, error } = await server.call('lineage', 'startBranch', {
    text: 'Investigate the report',
  })
  expect(error).toBeUndefined()
  return (result as { id: ConversationId }).id
}

it('configures the coordinator from lineage alone, on the family it answers for', async () => {
  const { server } = await fixture({ settings })
  const defaults = (await server.call('lineage', 'branchDefaults', {})).result as {
    family: string
    model?: { provider: string; modelId: string }
    thinkingLevel?: string
  }
  const id = await start(server)
  // The one coordinator definition is lineage's: its text is the branch's instructions.
  const agent = await (await server.harness.conversation(id, context))!.agent(context)
  expect(agent.instructions).toContain('You coordinate one branch')
  // It runs the model and family that the same owner answers for a start now.
  expect(agent.model).toEqual(defaults.model)
  expect(agent.thinkingLevel).toBe(defaults.thinkingLevel)
  expect((await branchOf(server, id))?.branch?.from).toBe(1)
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
  expect(await asked()).toHaveLength(1)
  expect(await resolved()).toHaveLength(1)
})
