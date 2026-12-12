/**
 * The onboarding suite's one full server start: a fresh project and a scripted model, onboarded through the real API.
 * The first-run choices are saved and reach the running system, the first memories are written, and the coordinator's
 * first branch starts from the memory brief. The onboarding cards and settings are in the sibling files, and the trust
 * readers in `trust.test.ts`.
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
import { Memory } from '@ultimate/ext/lineage/memory.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { Family } from '@ultimate/ext/models/api.ts'
import { Tally } from '@ultimate/ext/lineage/server.ts'
import { Starts } from '../api.ts'
import { context } from '@ultimate/server/harness.ts'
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

/**
 * @ultimate's side of onboarding, scripted as the instructions ask: one setup card per choice, then read the README,
 * write the first memories, ask what to do first, and branch the answer. Any other request gets a plain answer.
 */
function onboarding(project: string): FauxResponseFactory {
  return (transcript) => {
    const messages = transcript.messages
    const last = messages.findLast((message) => message.role !== 'system')!
    const at = messages.findIndex(
      (message) =>
        message.role === 'user' &&
        text(message.content).startsWith(
          'Onboarding started: read how-ultimate-works for onboarding.start.',
        ),
    )
    if (at < 0) return fauxAssistantMessage('Done.')
    const start = text(messages[at].content)
    const since = messages.slice(at)
    const chosen = since.filter(
      (message) => message.role === 'user' && text(message.content).startsWith('Setup choice ('),
    ).length
    const said = text(last.content)
    if (
      last.role === 'user' &&
      (said.startsWith('Onboarding started: read how-ultimate-works for onboarding.start.') ||
        said.startsWith('Setup choice ('))
    )
      return chosen < 3
        ? call('setup', { card: ['extensions', 'project', 'git'][chosen] })
        : call('read', { path: join(project, 'README.md') })
    if (last.role === 'toolResult' && last.toolName === 'read')
      return call('remember', {
        root: 1,
        ops: [
          {
            op: 'add',
            slug: 'project-overview',
            kind: 'fact',
            line: 'A sample project',
            body: 'Start at its README.',
          },
          {
            op: 'add',
            slug: 'user-instructions',
            kind: 'decision',
            line: 'The user’s onboarding instructions, verbatim',
            body: start.split('User instructions:\n')[1],
          },
        ],
      })
    if (last.role === 'toolResult' && last.toolName === 'remember')
      return fauxAssistantMessage('The first memories are written. What should we do first?')
    if (
      last.role === 'user' &&
      since.some((message) => message.role === 'toolResult' && message.toolName === 'remember')
    )
      return call('branch', { root: 1, prompt: said, isolated: false })
    return fauxAssistantMessage('Waiting.')
  }
}

it('onboards a fresh project once: its facts, the setup choices, the README, the first memories and a branch from the brief', async () => {
  const home = await temp('ultimate-onboarding-flow-')
  const project = join(home, 'project')
  // A project with its own extension, agent, skill and settings, none of them applied before the user chooses it.
  const files: Record<string, string> = {
    'README.md': '# Sample\nA fresh project with no Git.\n',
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
  const route = onboarding(project)
  const answer: FauxResponseFactory = (...args) => {
    server.host.faux!.appendResponses([answer])
    return route(...args)
  }
  server.host.faux!.setResponses([answer])
  const enabled = (name: string) =>
    server.extensions.info().find((entry) => entry.name === name)?.enabled
  const web = async () => facetsOf(server)
  const tools = async () => (await server.root.agent(context)).tools.map((tool) => tool.name)
  const action = async (name: string, args: unknown = {}) => {
    const response = await post(server, `/api/extensions/onboarding/actions/${name}`, { args })
    expect(response.status).toBe(200)
    return response.data.result
  }
  try {
    // Undecided: the project's folders are shown, but nothing of it is applied.
    expect(await action('status')).toMatchObject({
      firstRun: true,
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
    expect(await tools()).toContain('automation')
    expect(server.system.current().skills.some((skill) => skill.name === 'local-skill')).toBe(false)
    expect(
      ((await action('extensions')) as { name: string }[]).find((entry) => entry.name === 'x'),
    ).toMatchObject({
      source: 'project',
      enabled: false,
      layer: 'folder',
      readme: 'A local extension.',
    })
    // details: the contract summary, catalogue edges and refs events of a loaded extension.
    expect(await action('details', { name: 'messages' })).toMatchObject({
      summary: expect.stringMatching(/\S/),
      provides: expect.arrayContaining(['messages']),
      needs: expect.arrayContaining(['subagents']),
      events: expect.arrayContaining(['board.sent']),
    })
    expect(
      server.extensions.info().find((entry) => entry.name === 'messages')?.server?.tools,
    ).toContainEqual({ name: 'agent_message', description: expect.stringMatching(/\S/) })
    await expect(
      post(server, '/api/extensions/onboarding/actions/details', { args: { name: 'nope' } }),
    ).resolves.toMatchObject({ status: 500 })

    const instructions = 'Focus on the API.\nKeep this verbatim.'
    const start = () =>
      post(server, '/api/extensions/onboarding/actions/start', {
        args: { root: 1, instructions },
      })
    const [a, b] = await Promise.all([start(), start()])
    expect(a.status).toBe(200)
    expect(b.data.result).toEqual(a.data.result)
    const id = a.data.result.id as ConversationId
    const conversation = (await server.harness.conversation(id, context))!
    const entries = async () => (await conversation.context(context)).entries
    await server.harness.waitForIdle(context)
    const starts = (await entries()).filter((entry) => entry.kind === 'onboarding.start')
    expect(starts).toHaveLength(1)
    expect(starts[0].data).toMatchObject({
      root: 1,
      instructions,
      facts: {
        project: { name: 'project', path: project },
        firstRun: true,
        projectUndecided: true,
        root: 1,
        rootEmpty: true,
        gitReason: expect.any(String),
      },
    })
    expect(JSON.stringify(starts[0].model)).toContain('Keep this verbatim.')
    expect(await server.harness.snapshot(Starts, ROOT_CONVERSATION_ID, context)).toMatchObject({
      roots: { '1': id },
    })

    // The user answers each setup card: the extensions to add, this project's setup, and no Git.
    for (const card of ['extensions', 'project', 'git']) {
      expect(JSON.stringify(await entries())).toContain(`"card":"${card}"`)
      const choice = await post(server, '/api/extensions/onboarding/actions/choose', {
        args: {
          card,
          toolCallId: `onboarding-${card}`,
          ...(card === 'extensions'
            ? { extensions: { activity: true } }
            : card === 'project'
              ? { local: true }
              : { initialize: false }),
        },
        conversationId: id,
      })
      expect(choice.status).toBe(200)
      await server.harness.waitForIdle(context)
    }
    // The choices reached the running system: this project's extension, agent and skill are live, and what it
    // disables is gone.
    expect(
      JSON.parse(await readFile(join(home, '.ultimate/settings.json'), 'utf8')).extensions,
    ).toMatchObject({ enable: ['activity'] })
    expect(enabled('x')).toBe(true)
    expect(enabled('automations')).toBe(false)
    expect(await tools()).not.toContain('automation')
    expect((await web()).some((path) => path.endsWith('/x/web.tsx'))).toBe(true)
    expect(server.system.current().skills.some((skill) => skill.name === 'local-skill')).toBe(true)
    expect(server.system.current().project).toMatchObject({
      decision: true,
      settings: { defaultSurface: 'workbench', custom: { keep: 1 } },
    })
    // A change made from the Extensions panel applies live, in the scope it names.
    await action('setExtension', { name: 'diagrams', enabled: false, scope: 'project' })
    expect(enabled('diagrams')).toBe(false)
    expect((await web()).some((path) => path.endsWith('/diagrams/web.tsx'))).toBe(false)
    await action('setExtension', { name: 'diagrams', enabled: true, scope: 'project' })
    expect(enabled('diagrams')).toBe(true)
    expect((await web()).some((path) => path.endsWith('/diagrams/web.tsx'))).toBe(true)

    const completed = JSON.stringify(await entries())
    expect(completed).toContain('README.md')
    expect(completed).toContain('What should we do first?')
    // The first memories land in the still-empty root, the user's instructions verbatim among them.
    const memories = (await server.harness.snapshot(Memory, ROOT_CONVERSATION_ID, context))!
      .memories
    expect(Object.keys(memories).toSorted()).toEqual(['project-overview', 'user-instructions'])
    expect(memories['user-instructions'].body).toBe(instructions)
    expect((await server.root.context(context)).entries).toEqual([])
    expect((await start()).data.result).toEqual({ id })

    await conversation.submit({ type: 'input', content: 'Explore a first feature' }, context)
    const branchMessage = async () =>
      (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages.find(
        (message) => message.from === id && message.text === 'Explore a first feature',
      )
    await until(async () => (await branchMessage())?.state === 'delivered')
    // The first branch makes the root a tally and starts from the memory brief.
    const task = (await branchMessage())!
    expect(task.reply).toBe(false)
    const branch = task.to as ConversationId
    expect(
      (await server.harness.snapshot(Tally, ROOT_CONVERSATION_ID, context))?.since,
    ).toBeDefined()
    const branchConversation = (await server.harness.conversation(branch, context))!
    const brief = (await branchConversation.context(context)).messages.find(
      (message) => message.role === 'user',
    )
    expect(JSON.stringify(brief)).toContain('<project_memory root=\\"#1\\">')
    expect(JSON.stringify(brief)).toContain('user-instructions')
    await branchConversation.waitForIdle(context)

    expect(await tools()).not.toContain('setup')
    await mkdir(join(home, '.ultimate/agents'), { recursive: true })
    await writeFile(
      join(home, '.ultimate/agents/setup-guide.md'),
      '---\nname: setup-guide\ndescription: Setup guide\nresident: true\ntools: [setup, codemode]\n---\nHelp with setup.\n',
    )
    const guide = await post(server, '/api/extensions/subagents/actions/standing', {
      args: { name: 'setup-guide' },
    })
    expect(guide.status).toBe(200)
    const setup = (await server.harness.conversation(guide.data.result, context))!
    expect((await setup.agent(context)).tools.map((tool) => tool.name)).toContain('setup')
    for (const [ext, name, args] of [
      ['onboarding', 'choose', { card: 'project', local: true }],
      ['onboarding', 'start', { root: 1 }],
      ['workspaces', 'setupGit', {}],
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
      ? call('branch', { root: 1, prompt: 'Build it', isolated: false })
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
