/**
 * The onboarding suite's one full server start: a fresh project and a scripted model, from the first input to the
 * first branch. @ultimate reads the project as its definition asks and writes one memory; no setup flow starts. The
 * onboarding cards and settings are in the sibling files, and the trust readers in `trust.test.ts`.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  fauxProvider,
  fauxAssistantMessage,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { ConversationId, JsonObject } from '@earendil-works/pi-durable'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { Memory } from '@ultimate/ext/memory/memory.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { Family } from '@ultimate/ext/models/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { projectSkills } from '@ultimate/server/skills.ts'
import {
  facetsOf,
  fauxServer,
  post,
  removeTemp,
  sharedSource,
  temp,
  until,
} from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'

const text = (content: unknown) =>
  typeof content === 'string'
    ? content
    : (content as { type: string; text?: string }[]).map((part) => part.text ?? '').join('')
const call = (name: string, args: JsonObject) =>
  fauxAssistantMessage([fauxToolCall(name, args)], { stopReason: 'toolUse' })

/** What @ultimate's definition asks it to do on the first input in a project. */
const reading =
  'While project memory is available, on the first input in a project, read its `README.md`, its `AGENTS.md` when it has one, and its repository layout, then write one `project-overview` memory with what you learned.'
const firstInput = 'What does this project do?'

it('reads the project on the first input, writes one memory, and starts no setup flow', async () => {
  const home = await temp('ultimate-onboarding-flow-')
  const project = join(home, 'project')
  // A project with its own extension, agent, skill and settings, none of them applied before the user chooses it.
  const files: Record<string, string> = {
    'README.md': '# Sample\nA fresh project with no Git.\n',
    'AGENTS.md': 'Run the fast tests first.\n',
    '.ultimate/README.md': 'Project setup.\n',
    '.ultimate/settings.json': JSON.stringify({
      defaultSurface: 'workbench',
      custom: { keep: 1 },
      extensions: { disable: ['automations'], extra: 'keep' },
    }),
    '.ultimate/extensions/x/README.md': '# X\n\nA local extension. Another sentence.',
    '.ultimate/extensions/x/server.ts':
      "import { defineExtension } from '@earendil-works/pi-durable'; export default defineExtension({ name: 'x' })",
    '.ultimate/extensions/x/web.tsx': 'export default {}',
    '.ultimate/agents/y.md': '---\nname: y\ndescription: Project agent\n---\nInspect the project.',
    '.ultimate/skills/local-skill/SKILL.md':
      '---\nname: local-skill\ndescription: Project skill\n---\nInspect.',
  }
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true })
    await writeFile(join(project, path), content)
  }
  // Two models with a login: the first run must stay on the default one here; the chosen model is the next check's.
  const faux = fauxProvider({ models: [{ id: 'first' }, { id: 'chosen', reasoning: true }] })
  const server = await fauxServer({
    ultimateRoot: await sharedSource(),
    projectRoot: project,
    userHome: home,
    home: join(home, 'state'),
    firstRun: true,
    localSetup: false,
    faux,
  })
  /** The system prompt of each request, oldest first. */
  const prompts: string[] = []
  /**
   * @ultimate's side of the first input, scripted as its definition asks: read the README and the AGENTS.md, write one
   * `project-overview` memory, then answer. Any other request gets a plain answer.
   */
  const answer: FauxResponseFactory = (transcript) => {
    server.host.faux!.appendResponses([answer])
    prompts.push(JSON.stringify(transcript.messages.filter((message) => message.role === 'system')))
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const reads = transcript.messages.filter(
      (message) => message.role === 'toolResult' && message.toolName === 'read',
    ).length
    if (last.role === 'user' && text(last.content) === firstInput)
      return call('read', { path: join(project, 'README.md') })
    if (last.role === 'toolResult' && last.toolName === 'read' && reads === 1)
      return call('read', { path: join(project, 'AGENTS.md') })
    if (last.role === 'toolResult' && last.toolName === 'read' && reads === 2)
      return call('remember', {
        ops: [
          {
            op: 'add',
            slug: 'project-overview',
            kind: 'fact',
            line: 'A sample project',
            body: 'Its README starts the work, and the fast tests run first.',
          },
        ],
      })
    if (last.role === 'toolResult' && last.toolName === 'remember')
      return fauxAssistantMessage('This project is a sample; its fast tests run first.')
    if (
      last.role === 'user' &&
      transcript.messages.some(
        (message) => message.role === 'toolResult' && message.toolName === 'remember',
      )
    )
      return call('branch', { prompt: text(last.content), isolated: false })
    return fauxAssistantMessage('Done.')
  }
  server.host.faux!.setResponses([answer])
  const enabled = (name: string) =>
    server.extensions.info().find((entry) => entry.name === name)?.enabled
  const web = async () => facetsOf(server)
  const action = async (name: string, args: unknown = {}) => {
    const response = await post(server, `/api/extensions/onboarding/actions/${name}`, { args })
    expect(response.status).toBe(200)
    return response.data.result
  }
  // The Extensions section of Settings owns the project decision and the extension list.
  const section = async (name: string, args: unknown = {}) => {
    const response = await post(server, `/api/extensions/extensions/actions/${name}`, { args })
    expect(response.status).toBe(200)
    return response.data.result
  }
  try {
    // Undecided: the project's folders are shown, but nothing of it is applied.
    expect(await action('status')).toMatchObject({ firstRun: true })
    expect(await section('setup')).toMatchObject({
      project: { config: true, decision: null },
      adds: {
        agents: ['y'],
        skills: ['local-skill'],
        extensions: ['x'],
        replaces: [],
        enable: [],
        disable: ['automations'],
      },
    })
    expect(server.system.current().project).toMatchObject({
      config: true,
      decision: null,
      settings: {},
    })
    expect(enabled('x')).toBe(false)
    expect(enabled('automations')).toBe(true)
    expect(
      projectSkills(
        { projectRoot: project, userHome: home, home: join(home, 'state') },
        project,
        server.extensions.info(),
      ).skills.some((skill) => skill.name === 'local-skill'),
    ).toBe(false)
    expect(
      ((await section('extensions')) as { name: string }[]).find((entry) => entry.name === 'x'),
    ).toMatchObject({
      source: 'project',
      enabled: false,
      layer: 'folder',
      readme: 'A local extension.',
    })
    // details: the contract summary, catalogue edges and refs events of a loaded extension.
    expect(await section('details', { name: 'messages' })).toMatchObject({
      summary: expect.stringMatching(/\S/),
      provides: expect.arrayContaining(['messages']),
      needs: expect.arrayContaining(['subagents']),
      events: expect.arrayContaining(['board.sent']),
    })
    expect(
      server.extensions.info().find((entry) => entry.name === 'messages')?.server?.tools,
    ).toContainEqual({ name: 'agent_message', description: expect.stringMatching(/\S/) })
    await expect(
      post(server, '/api/extensions/extensions/actions/details', { args: { name: 'nope' } }),
    ).resolves.toMatchObject({ status: 500 })

    // The user's own first input in @ultimate: no start action, no setup card, no entry that asks for one.
    const id = (await server.extensions.invoke(
      'subagents',
      'standing',
      { name: 'ultimate' },
      new AbortController().signal,
    )) as ConversationId
    const ultimate = (await server.harness.conversation(id, context))!
    const entries = async () => (await ultimate.context(context)).entries
    // The definition names no setup tool: the cards are gone, and nothing asks the user to choose mid-read.
    expect((await ultimate.agent(context)).tools.map((tool) => tool.name)).not.toContain('setup')
    await ultimate.submit({ type: 'input', content: firstInput }, context)
    await server.harness.waitForIdle(context)
    // The prompt of that first input carries the reading, and no setup procedure.
    expect(prompts[0]).toContain(reading)
    expect(prompts[0]).toContain('`project-overview`')
    expect(prompts[0]).not.toContain('onboarding.choice')
    // The reading happened: both files, and one memory with what it learned.
    const read = JSON.stringify(await entries())
    expect(read).toContain('README.md')
    expect(read).toContain('AGENTS.md')
    expect(read).not.toContain('onboarding.start')
    const memories = (await server.harness.snapshot(Memory, ROOT_CONVERSATION_ID, context))!
      .memories
    expect(Object.keys(memories)).toEqual(['project-overview'])
    expect(memories['project-overview'].line).toBe('A sample project')
    // The keeper conversation gained nothing: the reading left no entry of its own.
    expect((await server.root.context(context)).entries).toEqual([])

    // The project decision is still the user's, and it applies the project's setup live.
    await section('decide', { local: true })
    expect(enabled('x')).toBe(true)
    expect(enabled('automations')).toBe(false)
    expect((await web()).some((path) => path.endsWith('/x/web.tsx'))).toBe(true)
    expect(
      projectSkills(
        { projectRoot: project, userHome: home, home: join(home, 'state') },
        project,
        server.extensions.info(),
      ).skills.some((skill) => skill.name === 'local-skill'),
    ).toBe(true)
    expect(server.system.current().project).toMatchObject({
      decision: true,
      settings: { defaultSurface: 'workbench', custom: { keep: 1 } },
    })
    // A change made from the Extensions section applies live, in the scope it names.
    await section('setExtension', { name: 'diagrams', enabled: false, scope: 'project' })
    expect(enabled('diagrams')).toBe(false)
    expect((await web()).some((path) => path.endsWith('/diagrams/web.tsx'))).toBe(false)
    await section('setExtension', { name: 'diagrams', enabled: true, scope: 'project' })
    expect(enabled('diagrams')).toBe(true)
    expect((await web()).some((path) => path.endsWith('/diagrams/web.tsx'))).toBe(true)
    // What only the user decides stays out of an agent's reach.
    await mkdir(join(home, '.ultimate/agents'), { recursive: true })
    await writeFile(
      join(home, '.ultimate/agents/setup-guide.md'),
      '---\nname: setup-guide\ndescription: Setup guide\nresident: true\ntools: [codemode]\n---\nHelp with setup.\n',
    )
    const guide = await post(server, '/api/extensions/subagents/actions/standing', {
      args: { name: 'setup-guide' },
    })
    expect(guide.status).toBe(200)
    const setup = (await server.harness.conversation(guide.data.result, context))!
    for (const [ext, name, args] of [
      ['extensions', 'decide', { local: false }],
      ['extensions', 'setExtension', { name: 'sounds', enabled: true, scope: 'user' }],
      ['onboarding', 'firstRunDone', {}],
    ] as const) {
      const content = `Try ${ext}/${name}`
      const probe: FauxResponseFactory = (transcript) => {
        faux.appendResponses([probe])
        const last = transcript.messages.findLast((message) => message.role !== 'system')!
        return last.role === 'user' && text(last.content) === content
          ? call('codemode', {
              code: `return await ultimate.action('${ext}', '${name}', ${JSON.stringify(args)});`,
            })
          : fauxAssistantMessage('Done.')
      }
      faux.setResponses([probe])
      const input = await setup.submit({ type: 'input', content }, context)
      expect(await input.wait(context)).toMatchObject({ status: 'done' })
      const result = (await setup.context(context)).entries.findLast(
        (entry) => entry.kind === 'pi.tool-result',
      )
      expect(JSON.stringify(result)).toContain(`${ext}/${name} is a user-only action`)
    }

    // The first branch starts from the user's next input, on the memory the reading wrote.
    faux.setResponses([answer])
    await ultimate.submit({ type: 'input', content: 'Explore a first feature' }, context)
    const branchMessage = async () =>
      (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages.find(
        (message) => message.from === id && message.text === 'Explore a first feature',
      )
    await until(async () => (await branchMessage())?.state === 'delivered')
    // The branch started from its own prompt: no memory brief reaches its model any more.
    const branch = (await branchMessage())!.to as ConversationId
    const branchConversation = (await server.harness.conversation(branch, context))!
    const asked = (await branchConversation.context(context)).messages.filter(
      (message) => message.role === 'user',
    )
    expect(JSON.stringify(asked)).toContain('Explore a first feature')
    expect(JSON.stringify(asked)).not.toContain('project_memory')
    await branchConversation.waitForIdle(context)
    // Get ready\x27s own step finishes the first run: the marker, and no entry anywhere.
    expect(await action('firstRunDone')).toEqual({ firstRun: false })
    expect(JSON.parse(await readFile(join(home, '.ultimate/onboarding.json'), 'utf8'))).toEqual({
      firstRunDone: true,
    })
  } finally {
    await server.close()
    await removeTemp(home)
  }
})

it("starts the first branch on Get ready's model and thinking level, not on the first model with a login", async () => {
  // Newcomer test, 2026-11-10 (#550720): the model chosen in Get ready configured only @ultimate's conversation, so
  // the first coordinator ran on the first logged-in model with thinking off.
  const home = await temp('ultimate-onboarding-model-')
  const project = join(home, 'project')
  await mkdir(project, { recursive: true })
  // Two models with a login: onboarding must use the one Get ready chose, not the first.
  const faux = fauxProvider({ models: [{ id: 'first' }, { id: 'chosen', reasoning: true }] })
  const server = await extensionHarness({
    ultimateRoot: await sharedSource(),
    projectRoot: project,
    userHome: home,
    home: join(home, 'state'),
    faux,
  })
  const signal = new AbortController().signal
  const answer: FauxResponseFactory = (transcript) => {
    faux.appendResponses([answer])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    return last.role === 'user' && text(last.content) === 'Build it'
      ? call('branch', { prompt: 'Build it', isolated: false })
      : fauxAssistantMessage('Done.')
  }
  try {
    const provider = faux.getModel().provider
    const standing = (await server.extensions.invoke(
      'subagents',
      'standing',
      { name: 'ultimate' },
      signal,
    )) as ConversationId
    const saved = await server.extensions.invoke(
      'models',
      'setDefault',
      { model: `${provider}/chosen` },
      signal,
      standing,
    )
    expect(saved).toBeNull()
    const chosen = { model: { provider, modelId: 'chosen' }, thinkingLevel: 'high' }
    const ultimate = (await server.harness.conversation(standing, context))!
    expect(await ultimate.agent(context)).toMatchObject(chosen)
    expect(await server.harness.snapshot(Family, standing, context)).toEqual({ name: 'default' })
    faux.setResponses([answer])
    await ultimate.submit({ type: 'input', content: 'Build it' }, context)
    const branchMessage = async () =>
      (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages.find(
        (message) => message.from === standing && message.text === 'Build it',
      )
    await until(async () => (await branchMessage())?.state === 'delivered')
    const id = (await branchMessage())!.to as ConversationId
    const branch = (await server.harness.conversation(id, context))!
    expect(await branch.agent(context)).toMatchObject(chosen)
    expect(await server.harness.snapshot(Family, branch.id, context)).toEqual({ name: 'default' })
    // What it ran on, from its answer rather than its configuration.
    await branch.waitForIdle(context)
    const ran = (await branch.context(context)).entries
      .flatMap((entry) => entry.model ?? [])
      .find((message) => message.role === 'assistant')
    expect(ran).toMatchObject({ model: 'chosen', thinkingLevel: 'high' })
  } finally {
    await server.close()
    await removeTemp(home)
  }
})
