import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import type { ConversationId } from '@earendil-works/pi-durable'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { parseDefinition } from '../lib/agents.ts'
import { writeFamilies } from '../lib/families-settings.ts'
import { context } from '../server/harness.ts'
import { extensionHarness } from './extension-harness.ts'
import { temp } from './helpers.ts'

const servers: Awaited<ReturnType<typeof extensionHarness>>[] = []
afterAll(async () => {
  for (const server of servers.splice(0)) await server.close()
})

async function fixture() {
  const home = await temp('ultimate-assistant-')
  const projectRoot = join(home, 'workspace')
  const userHome = join(home, 'user')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await mkdir(join(userHome, '.ultimate/agents'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({
      summaryModel: 'unavailable/test',
      extensions: { disable: ['web'] },
    }),
  )
  await writeFile(
    join(userHome, '.ultimate/agents/helper.md'),
    '---\nname: helper\ndescription: Test helper\ntools: [read]\n---\nHelper instructions.\n',
  )
  await writeFamilies(userHome, projectRoot, {
    families: {
      quick: { model: 'faux/faux-1', thinking: 'off' },
      deliberate: { model: 'faux/faux-2', thinking: 'high' },
    },
  })
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome,
    home: join(home, 'state'),
    faux: fauxProvider({ models: [{ id: 'faux-1' }, { id: 'faux-2', reasoning: true }] }),
  })
  servers.push(server)
  const agent = async (id: number) =>
    (await server.harness.conversation(id as ConversationId, context))!.agent(context)
  return { server, agent }
}

it('starts a new chat with the built-in assistant persona, its tools and instructions', async () => {
  const { server, agent } = await fixture()
  const { id } = await server.channel.conversations.create({})
  expect((await server.channel.conversations.get(id)).configuration).toMatchObject({
    definition: 'assistant',
    preset: 'default',
  })
  const chat = await agent(id)
  const tools = chat.tools.map((tool) => tool.name)
  expect(tools).toEqual(expect.arrayContaining(['branch', 'remember']))
  expect(tools).not.toContain('workspace')
  expect(chat.instructions).toContain('You work in an ordinary chat that the user leads directly.')
  expect(chat.instructions).toContain('Start a branch with the `branch` tool')
})

it('gives a new chat with a preset the assistant persona and the preset model', async () => {
  const { server } = await fixture()
  const { id } = await server.channel.conversations.create({ preset: 'deliberate' })
  expect((await server.channel.conversations.get(id)).configuration).toMatchObject({
    definition: 'assistant',
    preset: 'deliberate',
    model: { provider: 'faux', modelId: 'faux-2' },
    thinkingLevel: 'high',
  })
})

it('gives a chat created with a null definition no persona and no branch tool', async () => {
  const { server, agent } = await fixture()
  const { id } = await server.channel.conversations.create({ definition: null })
  expect((await server.channel.conversations.get(id)).configuration.definition).toBeUndefined()
  expect((await agent(id)).tools.map((tool) => tool.name)).not.toContain('branch')
})

it('keeps the chat persona and selection when Clear conversation starts a fresh chat', async () => {
  const { server } = await fixture()
  const clear = (id: number) =>
    server.extensions.invoke(
      'subagents',
      'clearConversation',
      { id },
      new AbortController().signal,
      id,
    ) as Promise<number>
  const none = (
    await server.channel.conversations.create({
      definition: null,
      model: { provider: 'faux', modelId: 'faux-2' },
    })
  ).id
  const freshNone = (await server.channel.conversations.get(await clear(none))).configuration
  expect(freshNone).toEqual({
    model: { provider: 'faux', modelId: 'faux-2' },
    thinkingLevel: 'off',
  })
  const helper = (
    await server.channel.conversations.create({ definition: 'helper', preset: 'deliberate' })
  ).id
  const freshHelper = (await server.channel.conversations.get(await clear(helper))).configuration
  expect(freshHelper).toEqual({
    definition: 'helper',
    preset: 'deliberate',
    model: { provider: 'faux', modelId: 'faux-2' },
    thinkingLevel: 'high',
  })
})

it('removes the persona and branch tool when No persona is chosen on a default chat', async () => {
  const { server, agent } = await fixture()
  const { id } = await server.channel.conversations.create({})
  await server.channel.conversations.configure(id, { definition: null })
  expect((await server.channel.conversations.get(id)).configuration.definition).toBeUndefined()
  expect((await agent(id)).tools.map((tool) => tool.name)).not.toContain('branch')
})

it('keeps the assistant persona when configure changes only the preset', async () => {
  const { server } = await fixture()
  const { id } = await server.channel.conversations.create({})
  await server.channel.conversations.configure(id, { preset: 'deliberate' })
  expect((await server.channel.conversations.get(id)).configuration).toMatchObject({
    definition: 'assistant',
    preset: 'deliberate',
    model: { provider: 'faux', modelId: 'faux-2' },
  })
})

it('ships the assistant definition with the approved fields and instructions', async () => {
  const path = resolve('agents/assistant.md')
  const definition = parseDefinition(await readFile(path, 'utf8'), path)
  expect(definition).toMatchObject({
    name: 'assistant',
    description:
      'Your partner in an ordinary chat. It investigates, answers, makes small changes on request, and starts branches when the work needs one.',
    deferredTools: ['branch', 'remember'],
    denyTools: ['workspace'],
  })
  expect(definition.tools).toBeUndefined()
  expect(definition.model).toBeUndefined()
  expect(definition.family).toBeUndefined()
  expect(definition.thinking).toBeUndefined()
  expect(definition.instructions.trim()).toBe(
    [
      'You work in an ordinary chat that the user leads directly. The user decides. You investigate, answer, and act on what the user asks.',
      '',
      '- Investigate first. When the user names a conversation by its number, read it with codemode `ultimate.entries` and `ultimate.search` before you answer.',
      '- Do small changes yourself when the user asks for them. Do not change files, commit, or message other agents unless the user asked.',
      '- Start a branch with the `branch` tool when the project workflow needs one, such as a refinement or an implementation branch, or when the work is long or needs its own discussion. Read `branch-work` before you start or brief a branch. You are the starter of the branch: its questions and landing report come back to this chat.',
      '- Use `subagent` for parallel read-only work, such as a batch of reviews or scans.',
    ].join('\n'),
  )
})
