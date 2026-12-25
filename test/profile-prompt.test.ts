import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { ConversationId } from '@earendil-works/pi-durable'
import { Family, Profile } from '../shared/conversation-configuration.ts'
import { Subagents } from '../extensions/subagents/api.ts'
import { writeFamilies } from '../lib/families-settings.ts'
import { Metadata } from '../server/metadata.ts'
import { context } from '../server/harness.ts'
import { temp, removeTemp, until } from './helpers.ts'
import { extensionHarness } from './extension-harness.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})
const definition = (body: string, tools = 'read, write') =>
  `---\nname: helper\ndescription: Ordinary helper\ntools: [${tools}]\nmodel: faux/faux-1\n---\n${body}\n`
async function fixture(onTool?: (file: string) => Promise<void>, disable: string[] = []) {
  const home = await temp('ultimate-profile-prompt-')
  cleanup.push(() => removeTemp(home))
  const projectRoot = join(home, 'workspace')
  const userHome = join(home, 'user')
  await mkdir(projectRoot)
  await mkdir(join(userHome, '.ultimate/agents'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({
      summaryModel: 'unavailable/test',
      extensions: { disable: ['web', ...disable] },
    }),
  )
  const file = join(userHome, '.ultimate/agents/helper.md')
  await writeFile(file, definition('Persona A instructions.'))
  await writeFile(join(projectRoot, 'shared.txt'), 'Shared file contents')
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome,
    home: join(home, 'state'),
    faux: fauxProvider({ models: [{ id: 'faux-1' }, { id: 'faux-2', reasoning: true }] }),
  })
  cleanup.push(() => server.close())
  const requests: { system: string; role: string; sections: Record<string, string | null> }[] = []
  const respond: FauxResponseFactory = async (request) => {
    server.host.faux!.appendResponses([respond])
    const last = request.messages.findLast((message) => message.role !== 'system')!
    const system = request.messages.filter((message) => message.role === 'system')
    requests.push({
      system: JSON.stringify(system),
      sections: Object.assign({}, ...system.map((message) => message.sections)),
      role: last.role,
    })
    if (last.role === 'toolResult') {
      await onTool?.(file)
      return fauxAssistantMessage('Read complete')
    }
    if (last.role === 'user' && last.content === 'START_TEST_CHILD')
      return fauxAssistantMessage(
        [fauxToolCall('subagent', { action: 'start', agent: 'helper', task: 'Child first turn' })],
        { stopReason: 'toolUse' },
      )
    if (last.role === 'user' && last.content === 'READ_FILE')
      return fauxAssistantMessage([fauxToolCall('read', { path: 'shared.txt' })], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage('Answered')
  }
  server.host.faux!.setResponses([respond])
  const create = async (input: Parameters<typeof server.channel.conversations.create>[0] = {}) =>
    server.channel.conversations.create(input) as Promise<{ id: ConversationId }>
  const ask = async (id: ConversationId, text: string) => {
    const conversation = (await server.harness.conversation(id, context))!
    await (await conversation.submit({ type: 'input', content: text }, context)).wait(context)
  }
  return { server, opened: server, file, requests, create, ask }
}

it('composes selected instructions, refreshes only at the next turn, and retains model and tool choices', async () => {
  const f = await fixture((file) => writeFile(file, definition('Persona B instructions.', 'read')))
  const chat = await f.create({
    definition: 'helper',
    model: { provider: 'faux', modelId: 'faux-2' },
    thinkingLevel: 'high',
  })
  await f.ask(chat.id, 'READ_FILE')
  expect(f.requests).toHaveLength(2)
  for (const request of f.requests) {
    expect(request.system).toContain('Persona A instructions.')
    expect(request.system).not.toContain('Persona B instructions.')
    expect(request.system).not.toContain('You are Ultimate, a coding agent')
    expect(request.system).toContain(`Effective working directory: ${f.server.host.projectRoot}`)
    expect(request.system).toContain(`Shared workspace: ${f.server.host.projectRoot}`)
    expect(request.system).toContain(`Installed application: ${f.server.host.ultimateRoot}`)
    expect(request.system).toContain('Commands and paths use the server process environment')
    expect(request.system).not.toContain('Work checkout (effective cwd):')
    // The helper has no `branch` tool, so the optional coding workflow adds nothing.
    expect(request.system).not.toContain('For coding work, build, verify, and report')
  }
  await f.ask(chat.id, 'Next turn')
  expect(f.requests.at(-1)!.system).toContain('Persona B instructions.')
  const agent = await (await f.opened.harness.conversation(chat.id, context))!.agent(context)
  expect(agent.model).toEqual({ provider: 'faux', modelId: 'faux-2' })
  expect(agent.thinkingLevel).toBe('high')
  expect(agent.tools.map((tool) => tool.name)).toEqual(['read', 'write'])
  const entries = (
    await (await f.opened.harness.conversation(chat.id, context))!.entries(
      { order: 'ascending' },
      100,
      undefined,
      context,
    )
  ).items
  expect(
    entries.filter((entry) => entry.kind === 'pi.user').map((entry) => entry.model?.[0]?.content),
  ).toEqual(['READ_FILE', 'Next turn'])
})

it('uses a neutral prompt without a selected definition or a compulsory primary conversation', async () => {
  const f = await fixture()
  expect(f.requests).toEqual([])
  const chat = await f.create({ definition: null })
  await f.ask(chat.id, 'Hello')
  expect(f.requests.at(-1)!.system).toContain(
    'You are an assistant running in a durable agent runtime',
  )
  expect(f.requests.at(-1)!.system).not.toContain('You are Ultimate, a coding agent')
  // Coding text follows the coding workflow's `branch` tool, not a fixed primary conversation.
  const tools = (await (await f.opened.harness.conversation(chat.id, context))!.agent(context))
    .tools
  expect(f.requests.at(-1)!.system.includes('For coding work, build, verify, and report')).toBe(
    tools.some((tool) => tool.name === 'branch'),
  )
})

it('keeps coding guidance in coding conversations and gives an ordinary chat a neutral prompt', async () => {
  const f = await fixture()
  const chat = await f.create({ definition: null })
  await f.ask(chat.id, 'Hello')
  const ordinary = f.requests.at(-1)!.system
  const ultimate = (await f.server.extensions.invoke(
    'subagents',
    'standing',
    { name: 'ultimate' },
    new AbortController().signal,
  )) as ConversationId
  await f.ask(ultimate, 'Hello')
  const coding = f.requests.at(-1)!.system
  for (const text of [
    'Understand before you change: read the relevant code, run it, look at it.',
    'check `git status` before broad changes, never revert or reformat changes you did not make',
  ]) {
    expect(ordinary).not.toContain(text)
    expect(coding).toContain(text)
  }
  expect(ordinary).toContain('Other conversations in this project are separate agents')
  for (const system of [ordinary, coding]) {
    // Self guidance is a skill summary; the neutral prompt names no Git command.
    expect(system).not.toContain('<self>')
    expect(system).not.toContain('git log')
    expect(system).toContain('<name>maintain-ultimate</name>')
    // The coding tours went with the shortened first run: only the guides a direct request reaches stay.
    for (const gone of ['how-ultimate-works', 'integrate-ultimate', 'adopt-ultimate-setup'])
      expect(system).not.toContain(`<name>${gone}</name>`)
  }
  expect(ordinary).not.toContain("@ultimate's row")
})

const owned = {
  'coding-workflow': ['ui-preview-round'],
  self: ['maintain-ultimate', 'write-extension', 'verify-ui'],
}
it.each(Object.keys(owned) as (keyof typeof owned)[])(
  'lists no %s skill while that extension is disabled',
  async (name) => {
    const f = await fixture(undefined, [name])
    const chat = await f.create()
    await f.ask(chat.id, 'Hello')
    const system = f.requests.at(-1)!.system
    for (const [owner, skills] of Object.entries(owned))
      for (const skill of skills)
        expect(system.includes(`<name>${skill}</name>`)).toBe(owner !== name)
  },
)

it('gives the standing agent no setup tool and the host no coding onboarding skills', async () => {
  const f = await fixture()
  const result = (await f.server.extensions.invoke(
    'subagents',
    'definitions',
    null,
    new AbortController().signal,
  )) as {
    definitions: { name: string; tools?: string[] }[]
    main: { tools: { name: string }[] }
    skills: { name: string }[]
  }
  // The `setup` tool drew the setup cards; the shortened first run offers no card and no tool for one. @ultimate
  // inherits every tool, so the check is that there is no such tool left to inherit.
  expect(result.definitions.find(({ name }) => name === 'ultimate')?.tools ?? []).not.toContain(
    'setup',
  )
  expect(result.main.tools.map(({ name }) => name)).not.toContain('setup')
  // The three tours went with it; the guides a direct request reaches stay.
  const skills = result.skills.map(({ name }) => name)
  for (const gone of ['how-ultimate-works', 'integrate-ultimate', 'adopt-ultimate-setup'])
    expect(skills).not.toContain(gone)
  expect(skills).toEqual(expect.arrayContaining(['maintain-ultimate', 'ui-preview-round']))
})

it('refreshes shared context for standalone chats, owned children, and forks without changing configuration', async () => {
  const f = await fixture()
  const { host } = f.server
  const { harness } = f.opened
  const guidance = join(host.userHome, '.ultimate/AGENTS.md')
  await writeFile(guidance, 'Shared guidance A.')
  await writeFile(f.file, definition('Persona A instructions.', 'read, write, subagent'))
  await writeFamilies(host.userHome, host.projectRoot, {
    families: { deliberate: { model: 'faux/faux-2', thinking: 'high' } },
  })
  const chat = await f.create({ definition: 'helper', preset: 'deliberate' })
  await f.ask(chat.id, 'Parent history')
  await f.ask(chat.id, 'START_TEST_CHILD')
  const [child] = Object.values((await harness.snapshot(Subagents, chat.id, context))!.agents)
  const fork = await harness.commit(async (tx) => {
    const [at] = (await tx.scanEntries({ conversationId: chat.id }, 1)).items
    const created = await tx.forkConversation(chat.id, at.id, { ownership: { kind: 'ownerless' } })
    ;(await tx.doc(Profile, created.id)).definition = 'helper'
    // A standalone agent label allows refresh, but the fork keeps its history parent's instruction snapshot.
    ;(await tx.doc(Metadata, created.id)).label = 'agent'
    return created
  }, context)
  const scenarios = [chat.id, child.conversationId, fork.id]
  const readState = async (id: ConversationId) => {
    const conversation = (await harness.conversation(id, context))!
    const agent = await conversation.agent(context)
    return {
      model: agent.model,
      thinking: agent.thinkingLevel,
      tools: agent.tools.map((tool) => tool.name),
      profile: await harness.snapshot(Profile, id, context),
      family: await harness.snapshot(Family, id, context),
      history: (await conversation.entries({ order: 'ascending' }, 100, undefined, context)).items,
    }
  }
  const before = await Promise.all(scenarios.map(readState))
  expect(before[0].model).toEqual({ provider: 'faux', modelId: 'faux-2' })
  expect(before[0].family?.name).toBe('deliberate')
  expect(f.requests[0].sections.project_context).toContain('Shared guidance A.')

  await writeFile(guidance, 'Shared guidance B.')
  for (const [i, id] of scenarios.entries()) {
    await f.ask(id, 'Next request with shared guidance B')
    const { sections } = f.requests.at(-1)!
    expect(sections.project_context).toContain('Shared guidance B.')
    expect(sections.project_context).not.toContain('Shared guidance A.')
    expect(sections.instructions).toContain('Persona A instructions.')
    const after = await readState(id)
    expect({ ...after, history: after.history.slice(0, before[i].history.length) }).toEqual(
      before[i],
    )
  }

  await writeFile(f.file, definition('Persona B instructions.'))
  for (const id of [child.conversationId, fork.id, chat.id]) {
    await f.ask(id, 'Next request with edited persona')
    const request = f.requests.at(-1)!
    expect(request.sections.instructions).toContain(
      id === chat.id ? 'Persona B instructions.' : 'Persona A instructions.',
    )
    // An ordinary chat and its child and fork remain outside the coding workflow.
    expect(request.system).not.toContain('Understand before you change: read the relevant code')
    expect(request.system).not.toContain('check `git status` before broad changes')
  }
})

it('keeps the effective configuration when a selected definition becomes invalid', async () => {
  const f = await fixture()
  const chat = await f.create({ definition: 'helper' })
  await f.ask(chat.id, 'First turn')
  await writeFile(f.file, 'Invalid definition text')
  await until(
    async () =>
      (
        (await f.server.extensions.invoke(
          'subagents',
          'definitions',
          null,
          new AbortController().signal,
        )) as { errors: unknown[] }
      ).errors.length > 0,
  )
  await f.ask(chat.id, 'Keep the selected configuration')
  expect(f.requests.at(-1)!.system).toContain('Persona A instructions.')
  expect(await f.opened.harness.snapshot(Profile, chat.id, context)).toEqual({
    definition: 'helper',
  })
})

it('gives generic tool guidance without assuming a web channel', async () => {
  const f = await fixture()
  const chat = await f.create()
  await f.ask(chat.id, 'Hello')
  const tools = f.requests.at(-1)!.sections.tools
  expect(tools).toContain('- read:')
  expect(tools).not.toMatch(/web UI|browser|click|sidebar/i)
})

it('keeps the ordinary chat free of full coding procedures even with coding-workflow enabled', async () => {
  const f = await fixture()
  expect(f.server.host.registry.snapshot().extension('coding-workflow')).toBeDefined()
  const chat = await f.create()
  await f.ask(chat.id, 'Draft a short thank-you note')
  const sections = f.requests.at(-1)!.sections
  expect(sections.identity).toContain('durable agent runtime')
  expect(sections.instructions).toContain(
    'You work in an ordinary chat that the user leads directly.',
  )
  expect(sections.instructions).not.toContain('Understand before you change')
  // The assistant has the branch tool, so it gets the short coding-workflow section, not the full procedures.
  expect(sections.coding_workflow).toContain('For coding work, build, verify, and report.')
  for (const key of ['principles', 'shared_checkout']) {
    expect(sections[key]).toBeUndefined()
  }
  expect(sections.skills).toContain('<name>ui-preview-round</name>')
  expect(sections.skills).not.toContain('onboarding.choice')
})

async function standing() {
  const f = await fixture()
  const id = (await f.server.extensions.invoke(
    'subagents',
    'standing',
    { name: 'ultimate' },
    new AbortController().signal,
  )) as ConversationId
  return { ...f, id }
}

it('advertises the ultimate persona as a standing agent for research, coding, and other actions', async () => {
  const f = await standing()
  const result = (await f.server.extensions.invoke(
    'subagents',
    'definitions',
    null,
    new AbortController().signal,
  )) as { definitions: { name: string; description: string }[] }
  expect(result.definitions.find(({ name }) => name === 'ultimate')?.description).toBe(
    'Your standing agent for research, coding, and other actions. It handles small requests directly and delegates work through branches when needed.',
  )
})

it('keeps full onboarding, memory review and question-card procedures out of ultimate instructions', async () => {
  const f = await standing()
  await f.ask(f.id, 'Hello')
  const { instructions } = f.requests.at(-1)!.sections
  expect(instructions).toBeTruthy()
  // The persona can name a skill and its trigger, but it must not repeat its steps.
  for (const [procedure, detail] of Object.entries({
    onboarding: /wait for each onboarding\.choice|Greet in two lines/i,
    'memory review':
      /ask the user which changes to apply|it returns a change set and writes nothing/i,
    'question card': /Number the questions with `ref`|Something else…/i,
  })) {
    expect.soft(instructions, procedure).not.toMatch(detail)
  }
})
