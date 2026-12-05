import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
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
import { prepareFauxServer, sourceCopy, temp, removeTemp, until } from './helpers.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})
const definition = (body: string, tools = 'read, write') =>
  `---\nname: helper\ndescription: Ordinary helper\ntools: [${tools}]\nmodel: faux/faux-1\n---\n${body}\n`
async function fixture(onTool?: (file: string) => Promise<void>, disable: string[] = []) {
  const home = await temp('ultimate-profile-prompt-')
  cleanup.push(() => removeTemp(home))
  const source = await sourceCopy(home)
  const projectRoot = join(home, 'workspace')
  const userHome = join(home, 'user')
  const probe = join(projectRoot, '.ultimate/extensions/profile-probe')
  await mkdir(probe, { recursive: true })
  await mkdir(join(userHome, '.ultimate/agents'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({
      summaryModel: 'unavailable/test',
      extensions: { disable: ['dream', 'update', 'keep-warm', 'goal', ...disable] },
    }),
  )
  const file = join(userHome, '.ultimate/agents/helper.md')
  await writeFile(file, definition('Persona A instructions.'))
  await writeFile(join(projectRoot, 'shared.txt'), 'Shared file contents')
  await writeFile(
    join(probe, 'server.ts'),
    `
import { defineExtension } from '@earendil-works/pi-durable'
let port
export default host => {
  port = host.channelHost()
  return defineExtension({ name: 'profile-probe' })
}
export const actions = {
  create: input => port.conversations.create(input),
  configure: ({ id, change }) => port.conversations.configure(id, change),
}
`,
  )
  const server = await prepareFauxServer({
    ultimateRoot: source,
    projectRoot,
    userHome,
    home: join(home, 'state'),
    faux: fauxProvider({ models: [{ id: 'faux-1' }, { id: 'faux-2', reasoning: true }] }),
  })
  cleanup.push(async () => {
    await server.vite.watcher.close()
    await server.close()
  })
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
  const opened = await server.go()
  const invoke = (action: string, args: object) =>
    server.extensions.invoke('profile-probe', action, args as never, new AbortController().signal)
  const create = async (input: object = {}) =>
    (await invoke('create', input)) as { id: ConversationId }
  const ask = async (id: ConversationId, text: string) => {
    const conversation = (await opened.harness.conversation(id, context))!
    await (await conversation.submit({ type: 'input', content: text }, context)).wait(context)
  }
  return { server, opened, file, requests, create, ask, invoke }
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
  const chat = await f.create()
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
  const chat = await f.create()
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
    expect(system).toContain('<name>how-ultimate-works</name>')
  }
  expect(ordinary).not.toContain("@ultimate's row")
})

const owned = {
  'coding-workflow': [
    'how-ultimate-works',
    'adopt-ultimate-setup',
    'integrate-ultimate',
    'ui-preview-round',
  ],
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

it('keeps Dream enabled without creating its automations in an ordinary instance with no primary agent', async () => {
  const f = await fixture()
  const settings = join(f.server.host.userHome, '.ultimate/settings.json')
  await writeFile(
    settings,
    JSON.stringify({
      summaryModel: 'unavailable/test',
      extensions: { disable: ['update', 'keep-warm', 'goal'] },
    }),
  )
  f.server.vite.watcher.emit('change', settings)
  await until(() => !!f.server.host.registry.snapshot().extension('dream'))
  const chat = await f.create()
  await f.ask(chat.id, 'Ordinary chat with Dream enabled')
  const list = await f.server.extensions.invoke(
    'automations',
    'list',
    null,
    new AbortController().signal,
  )
  expect(list).toEqual([])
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
  for (const key of ['instructions', 'coding_workflow', 'principles', 'shared_checkout']) {
    expect(sections[key]).toBeUndefined()
  }
  expect(sections.skills).toContain('<name>how-ultimate-works</name>')
  expect(sections.skills).not.toContain('onboarding.choice')
})

async function standingWithoutTodos() {
  const f = await fixture(undefined, ['todos'])
  const id = (await f.server.extensions.invoke(
    'subagents',
    'standing',
    { name: 'ultimate' },
    new AbortController().signal,
  )) as ConversationId
  return { ...f, id }
}

it('advertises the ultimate persona as a standing agent for research, coding, and other actions', async () => {
  const f = await standingWithoutTodos()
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

it('does not instruct the ultimate persona to call todo when todos is disabled', async () => {
  const f = await standingWithoutTodos()
  const agent = await (await f.opened.harness.conversation(f.id, context))!.agent(context)
  expect(agent.tools.map(({ name }) => name)).not.toContain('todo')
  await f.ask(f.id, 'Hello')
  const { instructions } = f.requests.at(-1)!.sections
  expect(instructions).toBeTruthy()
  expect(instructions).not.toMatch(/\btodo\b\s*\{|## To-dos/i)
})

it('keeps full onboarding, memory review, question-card, goal, and Dream procedures out of ultimate instructions', async () => {
  const f = await standingWithoutTodos()
  await f.ask(f.id, 'Hello')
  const { instructions } = f.requests.at(-1)!.sections
  expect(instructions).toBeTruthy()
  // The persona can name a skill and its trigger, but it must not repeat its steps.
  for (const [procedure, detail] of Object.entries({
    onboarding: /wait for each onboarding\.choice|Greet in two lines/i,
    'memory review':
      /ask the user which changes to apply|it returns a change set and writes nothing/i,
    'question card': /Number the questions with `ref`|Something else…/i,
    goal: /Start by writing its criteria|goal \{action: 'pause', reason\}/i,
    Dream: /write your handoff into a dream branch's prompt|which puts up the Fall asleep card/i,
  })) {
    expect.soft(instructions, procedure).not.toMatch(detail)
  }
})
