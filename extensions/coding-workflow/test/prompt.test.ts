/**
 * `coding-workflow` keeps its prompt rules and its coding definitions and skills after the UI moved away: the
 * principles, shared-checkout advice and coding-workflow sections for its conversations, and the three definitions and
 * three skills it owns.
 */
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { fixture } from '@ultimate/ext/lineage/test/lineage-fixture.ts'

const sectionsOf = (server: Awaited<ReturnType<typeof fixture>>['server']) =>
  server.host.registry.snapshot().extension('coding-workflow')!.sections!

const render = async (
  server: Awaited<ReturnType<typeof fixture>>['server'],
  key: string,
  input: Record<string, unknown>,
) =>
  sectionsOf(server)
    .find((section) => section.key === key)!
    .render(input as never, context)

it('keeps the principles, shared-checkout advice and coding-workflow sections for its conversations', async () => {
  const { server } = await fixture({ settings: { summaryModel: 'unavailable/test' } })
  const ids = await server.harness.commit(async (tx) => {
    const coding = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    const chat = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    ;(await tx.doc(Metadata, chat)).label = 'chat'
    return { coding, chat }
  }, context)
  const toolInput = (id: number, tools: string[]) =>
    ({
      conversationId: id,
      agent: { tools: tools.map((name) => ({ name })), cwd: resolve('.') },
      env: { cwd: resolve('.') },
    }) as never

  // Principles and shared-checkout advice apply outside ordinary chat trees.
  expect(await render(server, 'principles', toolInput(ids.coding, []))).toContain(
    'Understand before you change: read the relevant code, run it, look at it.',
  )
  expect(await render(server, 'shared_checkout', toolInput(ids.coding, []))).toContain(
    'check `git status` before broad changes, never revert or reformat changes you did not make',
  )
  expect(await render(server, 'principles', toolInput(ids.chat, []))).toBeUndefined()
  expect(await render(server, 'shared_checkout', toolInput(ids.chat, []))).toBeUndefined()

  // The coding workflow section follows the `branch` tool.
  expect(await render(server, 'coding_workflow', toolInput(ids.coding, ['branch']))).toContain(
    'For coding work, build, verify, and report.',
  )
  expect(await render(server, 'coding_workflow', toolInput(ids.coding, ['read']))).toBeUndefined()
  expect(
    await render(server, 'coding_workflow', toolInput(ROOT_CONVERSATION_ID, ['branch'])),
  ).toContain('A branch keeps its context after it concludes')
})

it('still discovers its three agent definitions and three skills', async () => {
  const { server } = await fixture({ settings: { summaryModel: 'unavailable/test' } })
  const answer = await server.call('subagents', 'definitions', null)
  expect(answer.error).toBeUndefined()
  const result = answer.result as {
    definitions: { name: string }[]
    skills: { name: string }[]
  }
  expect(result.definitions.map(({ name }) => name)).toEqual(
    expect.arrayContaining(['worker', 'designer', 'reviewer']),
  )
  expect(result.skills.map(({ name }) => name)).toEqual(
    expect.arrayContaining(['coding-execution', 'coding-review', 'ui-preview-round']),
  )
})
