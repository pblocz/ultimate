/**
 * The `starter` field of the `branch` tool: a standing agent named by `@name` becomes the branch's starter, and the
 * caller stays the starter without it.
 */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Messages, Started } from '@ultimate/ext/messages/api.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { Branch } from '../api.ts'
import { branchTool, settingsWrap } from '../branch.ts'
import { fixture, runTool } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** The project settings these files share: no summary, so a branch keeps the title it was given. */
const settings = { summaryModel: 'unavailable/test' }

const branchOf = (server: Server, id: number) =>
  server.harness.snapshot(Branch, id as ConversationId, context)

const startedBy = (server: Server, id: number) =>
  server.harness.snapshot(Started, id as ConversationId, context).then((started) => started?.by)

const messagesOf = (server: Server) =>
  server.harness.snapshot(Messages, 1 as ConversationId, context)

const conversationCount = async (server: Server) =>
  (await server.harness.commit((tx) => tx.scanConversations({}, 100), context)).items.length

const messageCount = async (server: Server) => (await messagesOf(server))?.messages.length ?? 0

/** A top-level source conversation with one entry to fork from. */
const sourceConversation = async (server: Server) => {
  const id = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await server.harness.commit((tx) => tx.appendEntry(id, { kind: 'test.point', data: {} }), context)
  return id
}

const branchId = (text: string) => Number(/#(\d+)/.exec(text)![1])

it('records the standing agent named by `starter` as the branch starter and keeps the caller as its source', async () => {
  const { server } = await fixture({ settings })
  const source = await sourceConversation(server)
  const { text } = await runTool(server, source, 'lineage', 'branch', {
    prompt: 'Do the work',
    isolated: false,
    starter: '@ultimate',
  })
  const id = branchId(text)
  const { result: standing } = (await server.call('subagents', 'standing', {
    name: 'ultimate',
  })) as {
    result: number
  }
  expect((await server.harness.snapshot(Standing, 1 as ConversationId, context))?.ultimate).toBe(
    standing,
  )
  expect(await startedBy(server, id)).toBe(standing)
  expect((await branchOf(server, id))?.branch?.from).toBe(source)
  const sent = (await messagesOf(server))?.messages.filter((message) => message.to === id)
  expect(sent).toMatchObject([{ from: source, to: id, text: 'Do the work', reply: false }])
})

it('records the caller as the starter when `starter` is absent', async () => {
  const { server } = await fixture({ settings })
  const source = await sourceConversation(server)
  const { text } = await runTool(server, source, 'lineage', 'branch', {
    prompt: 'Do the work',
    isolated: false,
  })
  expect(await startedBy(server, branchId(text))).toBe(source)
})

it('refuses a starter that names no standing agent, before any branch starts', async () => {
  const { server } = await fixture({ settings })
  const source = await sourceConversation(server)
  const conversations = await conversationCount(server)
  const messages = await messageCount(server)
  await expect(
    runTool(server, source, 'lineage', 'branch', {
      prompt: 'Do the work',
      isolated: false,
      starter: '@missing',
    }),
  ).rejects.toThrow('@missing')
  expect(await conversationCount(server)).toBe(conversations)
  expect(await messageCount(server)).toBe(messages)
})

it('refuses a starter that is not an `@name` address, before any branch starts', async () => {
  const { server } = await fixture({ settings })
  const source = await sourceConversation(server)
  const conversations = await conversationCount(server)
  const messages = await messageCount(server)
  await expect(
    runTool(server, source, 'lineage', 'branch', {
      prompt: 'Do the work',
      isolated: false,
      starter: '#12',
    }),
  ).rejects.toThrow('#12')
  expect(await conversationCount(server)).toBe(conversations)
  expect(await messageCount(server)).toBe(messages)
})

it('offers `starter` in the wrapped branch tool parameters and description', () => {
  const resources = new Map<string, unknown>()
  const host = {
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost
  const wrap = settingsWrap(host)
  if (!('tool' in wrap)) throw new Error('Expected a tool wrap')
  const tool = wrap.wrap(branchTool(host)) as unknown as {
    description: string
    parameters: { properties: Record<string, unknown> }
  }
  expect(Object.keys(tool.parameters.properties)).toContain('starter')
  expect(tool.parameters.properties.starter).toEqual({
    type: 'string',
    pattern: '^@[A-Za-z0-9_-]+$',
  })
  expect(tool.description).toMatch(/starter[^.]*@name of a standing agent/)
})
