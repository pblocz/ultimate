/**
 * `supercoordinator` owns `messages.workflow`: @ultimate is the primary conversation, sees every user question with the
 * settle hint, settles one for the user and gets the instructions with the branch lines. With it disabled, `messages`
 * refuses `settle` without writing.
 */
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { fixture } from '@ultimate/ext/lineage/test/lineage-fixture.ts'
import { Branch } from '@ultimate/ext/lineage/api.ts'
import { Messages, Started } from '@ultimate/ext/messages/api.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'

const workflowProbe = `import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { MessagesWorkflow } from ${JSON.stringify(resolve('extensions/messages/api.ts'))}

export const actions = {
  provider: (_args, { host }) =>
    host.catalogue().apis.find((api) => api.name === 'messages.workflow')?.provider ?? null,
  primary: (_args, { host }) =>
    host.harness().commit((tx) => host.need(MessagesWorkflow).primary(tx), BACKGROUND_CONTEXT),
  questionContext: ({ id }, { host }) =>
    host
      .harness()
      .commit((tx) => host.need(MessagesWorkflow).questionContext(tx, id), BACKGROUND_CONTEXT),
  instructions: ({ id }, { host }) =>
    host.need(MessagesWorkflow).instructions(id, BACKGROUND_CONTEXT),
  settle: ({ from, messageId, text }, { host }) =>
    host.need(MessagesWorkflow).settle(from, { messageId, text }, BACKGROUND_CONTEXT),
}
export default { name: 'workflow-probe' }
`

const settings = (disable: string[]) => ({
  extensions: { disable: ['web', 'update', ...disable] },
  summaryModel: 'unavailable/test',
})

async function seed(server: Awaited<ReturnType<typeof fixture>>['server']) {
  return server.harness.commit(async (tx) => {
    // @ultimate is conversation 1.
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = ROOT_CONVERSATION_ID
    const created = await tx.createConversation({ ownership: { kind: 'ownerless' } })
    const branch = created.id
    const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
    log.messages.push({
      id: 1,
      from: branch,
      to: 'user',
      text: 'Which path?',
      at: 1,
      reply: true,
      state: 'delivered',
      questions: [{ kind: 'text', ref: '1', text: 'Which path?' }],
    })
    log.next = 2
    return branch
  }, context)
}

const call = async (
  server: Awaited<ReturnType<typeof fixture>>['server'],
  action: string,
  args: unknown = {},
) => {
  const answer = await server.call('workflow-probe', action, args)
  return answer
}

it('names supercoordinator as the messages.workflow provider and gives @ultimate its rights without coding-workflow', async () => {
  const { server } = await fixture({
    settings: settings(['coding-workflow']),
    probes: { 'workflow-probe': workflowProbe },
  })
  expect((await call(server, 'provider')).result).toBe('supercoordinator')
  const branch = await seed(server)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Started, branch)).by = ROOT_CONVERSATION_ID
    ;(await tx.doc(Branch, branch)).branch = { from: ROOT_CONVERSATION_ID, at: 1, intent: 'Try' }
  }, context)

  // @ultimate is the primary conversation.
  expect((await call(server, 'primary')).result).toBe(ROOT_CONVERSATION_ID)
  // It sees all user questions with the settle hint; another conversation does not.
  expect((await call(server, 'questionContext', { id: ROOT_CONVERSATION_ID })).result).toEqual({
    all: true,
    settleHint:
      "When the user decides one in your chat, settle it with ultimate.action('messages', 'settle', { messageId, text }).",
  })
  expect((await call(server, 'questionContext', { id: branch })).result).toEqual({ all: false })

  // The instructions keep the branch lines for a starter and for a branch without one, and none for others.
  const withStarter = (await call(server, 'instructions', { id: branch })).result as string
  expect(withStarter).toContain(
    'An agent_message with reply: true (the default) needs a recipient that can answer with agent_message. A recipient without agent_message rejects it, so use reply: false for it.',
  )
  expect(withStarter).toContain(
    `#${ROOT_CONVERSATION_ID} started you. Only the user decides: ask the user each decision with ask_user in this conversation.`,
  )
  expect(withStarter).toContain(`A landing wakes #${ROOT_CONVERSATION_ID} with its card.`)
  const ordinary = await server.harness.commit(
    async (tx) => (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id,
    context,
  )
  expect((await call(server, 'instructions', { id: ordinary })).result).not.toContain(
    'Only the user decides',
  )

  // It settles the question for the user.
  const settled = await call(server, 'settle', {
    from: ROOT_CONVERSATION_ID,
    messageId: 1,
    text: 'Use the fast path.',
  })
  expect(settled.error).toBeUndefined()
  const log = await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
  expect(
    log?.messages.some((message) => message.to === branch && message.text === 'Use the fast path.'),
  ).toBe(true)
  const length = log!.messages.length

  // Another caller cannot settle.
  const refused = await call(server, 'settle', {
    from: branch,
    messageId: 1,
    text: 'Not allowed',
  })
  expect(refused.error).toContain("Only @ultimate settles the user's questions")
  expect(
    (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages,
  ).toHaveLength(length)
})

it('fails settle without writing when supercoordinator is disabled', async () => {
  const { server } = await fixture({
    settings: settings(['coding-workflow', 'supercoordinator']),
    probes: { 'workflow-probe': workflowProbe },
  })
  expect((await call(server, 'provider')).result).toBeNull()
  const branch = await seed(server)
  const before = (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))!.messages
    .length
  const refused = await server.call('messages', 'settle', { messageId: 1, text: 'Not allowed' })
  expect(refused.error).toBe('The standing coordinator is not available')
  expect(
    (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))!.messages,
  ).toHaveLength(before)
  expect(branch).toBeGreaterThan(0)
})
