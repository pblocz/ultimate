/**
 * Onboarding's actions, settings, trust and setup cards, checked where they run: over real files and a real harness,
 * without the full server start that only `onboarding-flow.test.ts` keeps. What needs a restart is in `test/e2e/`.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { JsonObject } from '@earendil-works/pi-durable'
import { expect, it, vi } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import {
  createProjectAccess,
  loadProjectIdentity,
  projectDecision,
  projectSetup,
} from '@ultimate/server/project-setup.ts'
import { git } from '@ultimate/test/git.ts'
import { OnboardingWorkflow } from '../api.ts'
import type { OnboardingWorkflowService } from '../api.ts'
import onboarding, { actions, userActions } from '../server.ts'
import { actionContext, fakeHost, info, onboardingHome, projectInfo } from './fixture.ts'

/** A project with a local extension, a project agent and skill, and settings the first run can offer. */
const projectFiles = {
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

/** The workflow onboarding provides to the coding workflow; a test overrides what it checks. */
const workflow = (
  overrides: Partial<OnboardingWorkflowService> = {},
): OnboardingWorkflowService => ({
  start: async () => ({ id: 7 }),
  walkthrough: async () => ({ id: 7 }),
  help: async () => ({ id: 7 }),
  gitReason: async () => 'Not a Git repository',
  setupGit: async () => {},
  ...overrides,
})

it.concurrent('rejects malformed setup choices without writing settings or trust', async () => {
  const home = await onboardingHome({ files: projectFiles })
  const { host, calls } = fakeHost(home)
  const ctx = actionContext(host, 1)
  try {
    const badFirstRun: unknown[] = [
      {},
      { extensions: { activity: 'yes' } },
      { extensions: {}, local: 1 },
      { extensions: { '': true } },
      { extensions: { ' ': false } },
    ]
    for (const args of badFirstRun)
      await expect(actions.applyFirstRun(args as JsonObject, ctx)).rejects.toThrow(
        'Expected extensions as non-empty names to booleans, and local as a boolean if given',
      )
    await expect(actions.decide({ local: 'yes' }, ctx)).rejects.toThrow('local must be a boolean')
    const badExtensions: unknown[] = [
      { name: 'diagrams', enabled: false, scope: 'universal' },
      { name: ' ', enabled: false, scope: 'project' },
      { name: 'diagrams', enabled: 'no', scope: 'project' },
      {},
    ]
    for (const args of badExtensions)
      await expect(actions.setExtension(args as JsonObject, ctx)).rejects.toThrow(
        'Expected name, enabled boolean, and scope project or user',
      )
    const badCards: unknown[] = [{}, { card: 'arbitrary' }, { card: ['project'] }]
    for (const args of badCards)
      await expect(actions.help(args as JsonObject, ctx)).rejects.toThrow(
        'Expected project or git card',
      )
    await expect(actions.start({ root: 0 }, ctx)).rejects.toThrow('Expected root id')
    await expect(actions.start({ instructions: 4 }, ctx)).rejects.toThrow('Expected root id')
    await expect(
      actions.choose({ card: 'extensions', toolCallId: ' ', extensions: { activity: true } }, ctx),
    ).rejects.toThrow('Expected card and toolCallId')
    await expect(
      actions.choose({ card: 'extensions', toolCallId: 'a', extensions: { ' ': true } }, ctx),
    ).rejects.toThrow('Expected extensions as names to booleans')
    await expect(
      actions.choose({ card: 'project', toolCallId: 'a', local: 'yes' }, ctx),
    ).rejects.toThrow('Expected extensions, project with local, or git with initialize')
    // Nothing was written, and the settings the project declared are untouched.
    expect(calls).toEqual({ enabled: [], decisions: [], reloads: 0 })
    expect(await readFile(join(home.projectRoot, '.ultimate/settings.json'), 'utf8')).toContain(
      '"extra":"keep"',
    )
    await expect(readFile(join(home.userHome, '.ultimate/onboarding.json'))).rejects.toMatchObject({
      code: 'ENOENT',
    })
  } finally {
    await home.close()
  }
})

it.concurrent("shows an undecided project's setup, and takes the first run from the settings and the marker", async () => {
  const home = await onboardingHome({ files: projectFiles, userSettings: { custom: 'user' } })
  const projectDir = join(home.projectRoot, '.ultimate/extensions')
  const { host } = fakeHost(home, {
    project: [
      projectInfo('x', projectDir),
      projectInfo('codemode', projectDir, { replaces: 'builtin' }),
    ],
  })
  const ctx = actionContext(host)
  try {
    // Undecided: the project's own folders show, but nothing of it is applied.
    expect(await actions.status(null, ctx)).toEqual({
      firstRun: true,
      off: false,
      project: { config: true, decision: null, readme: 'Project setup.\n' },
      user: { enable: [], disable: [] },
      adds: {
        agents: ['y'],
        skills: ['local-skill'],
        extensions: ['x'],
        replaces: ['codemode'],
        enable: [],
        disable: ['automations'],
      },
    })
    expect(await actions.firstRunDone(null, ctx)).toEqual({ firstRun: false })
    expect(await actions.status(null, ctx)).toMatchObject({ firstRun: false })
    // `"onboarding": false` in the user's settings skips the first run with no marker at all.
    const other = await onboardingHome({ userSettings: { onboarding: false } })
    const off = fakeHost(other)
    try {
      expect(await actions.status(null, actionContext(off.host))).toMatchObject({
        firstRun: false,
        off: true,
      })
      await writeFile(join(other.userHome, '.ultimate/settings.json'), '{}')
      expect(await actions.status(null, actionContext(off.host))).toMatchObject({
        firstRun: true,
        off: false,
      })
    } finally {
      await other.close()
    }
  } finally {
    await home.close()
  }
})

it.concurrent('lists each extension with its first README sentence, source, layer and replacement', async () => {
  const projectDir = '.ultimate/extensions'
  const home = await onboardingHome({
    files: {
      [`${projectDir}/x/README.md`]: '# X\n\nA local extension. Another sentence.\n',
      [`${projectDir}/codemode/README.md`]: '# Codemode\n\nRun code in this project.\n',
    },
  })
  const user = join(home.dir, 'user-extensions/tools')
  await mkdir(user, { recursive: true })
  await mkdir(join(home.dir, 'user-extensions/quiet'), { recursive: true })
  await writeFile(join(user, 'README.md'), '# Tools\n\nUser tools without a sentence')
  const { host } = fakeHost(home, {
    extensions: [
      info('messages'),
      info('tools', { source: 'user', layer: 'user', path: user }),
      info('quiet', { path: join(home.dir, 'user-extensions/quiet') }),
    ],
    project: [
      projectInfo('x', join(home.projectRoot, projectDir)),
      projectInfo('codemode', join(home.projectRoot, projectDir), { replaces: 'builtin' }),
    ],
  })
  const rows = (await actions.extensions(null, actionContext(host))) as {
    name: string
    source: string
    layer: string
    enabled: boolean
    readme: string
    replaces?: string
  }[]
  const row = (name: string) => rows.find((entry) => entry.name === name)!
  expect(row('tools')).toEqual({
    name: 'tools',
    source: 'user',
    layer: 'user',
    enabled: true,
    readme: 'User tools without a sentence',
  })
  // A folder without a README lists no paragraph; a local one is off until the project is chosen.
  expect(row('quiet').readme).toBe('')
  expect(row('x')).toMatchObject({
    source: 'project',
    layer: 'folder',
    enabled: false,
    readme: 'A local extension.',
  })
  expect(row('codemode')).toMatchObject({
    replaces: 'builtin',
    readme: 'Run code in this project.',
  })
  // Installed first, then the project's own folders.
  expect(rows.map((entry) => entry.name)).toEqual(['messages', 'tools', 'quiet', 'x', 'codemode'])
  await home.close()
})

it.concurrent('reports a contract summary and its edges to the details panel', async () => {
  const home = await onboardingHome()
  const folder = join(home.dir, 'extensions/panel')
  await mkdir(folder, { recursive: true })
  await writeFile(
    join(folder, 'api.ts'),
    "/**\n * Panel: cards the browser draws. A second sentence.\n */\nexport const tier = 'core'\n",
  )
  await writeFile(
    join(folder, 'refs.ts'),
    "defineEvent('panel.opened')\ndefineEvent('panel.closed')\n",
  )
  const { host } = fakeHost(home, {
    extensions: [
      info('panel', { path: folder }),
      info('viewer'),
      info('board'),
      info('editor'),
      info('notes'),
    ],
    catalogue: {
      apis: [
        { name: 'panel', owner: 'panel', provider: 'panel', needs: [], wants: [] },
        { name: 'viewer', provider: 'board', needs: [], wants: [] },
        { name: 'editor', owner: 'editor', provider: 'viewer', needs: [], wants: [] },
        { name: 'panel.more', owner: 'panel', provider: 'notes', needs: [], wants: [] },
        { name: 'tools', provider: 'editor', needs: ['panel'], wants: ['editor'] },
      ],
      missing: [],
      cycles: [],
    },
  })
  const ctx = actionContext(host)
  expect(await actions.details({ name: 'panel' }, ctx)).toEqual({
    summary: 'Panel: cards the browser draws.',
    events: ['panel.opened', 'panel.closed'],
    provides: ['panel'],
    declares: ['panel.more'],
    needs: ['tools'],
    wants: [],
  })
  await expect(actions.details({ name: 'nope' }, ctx)).rejects.toThrow('Unknown extension "nope"')
  await home.close()
})

it.concurrent('applies one setup card once and tells the agent once, even after an interrupted call', async () => {
  const home = await onboardingHome({ files: projectFiles })
  const opened = await home.open()
  const record = await opened.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const conversation = (await opened.harness.conversation(record.id, context))!
  const answer: FauxResponseFactory = () => {
    home.faux.appendResponses([answer])
    return fauxAssistantMessage('Noted.')
  }
  home.faux.setResponses([answer])
  const { host, calls } = fakeHost(home, { services: { [OnboardingWorkflow.name]: workflow() } })
  const ctx = actionContext(host, conversation.id)
  const entries = async () =>
    (await conversation.context(context)).entries.filter(
      (entry) => entry.kind === 'onboarding.choice',
    )
  try {
    const choice = {
      card: 'extensions',
      extensions: { messages: true, faux: false },
      toolCallId: 'setup-1',
    }
    const receipts = await Promise.all([actions.choose(choice, ctx), actions.choose(choice, ctx)])
    expect(receipts).toEqual([{ sent: true }, { sent: true }])
    await opened.harness.waitForIdle(context)
    const sent = await entries()
    expect(sent).toHaveLength(1)
    expect(sent[0].data).toEqual({
      card: 'extensions',
      toolCallId: choice.toolCallId,
      summary: 'enabled messages; disabled faux',
    })
    expect(JSON.stringify(sent[0].model)).toContain(
      'Setup choice (extensions): enabled messages; disabled faux',
    )
    // The same card, a different choice: a second tab loses.
    await expect(
      actions.choose({ ...choice, extensions: { messages: false, faux: true } }, ctx),
    ).rejects.toThrow('already has a different choice')
    expect(
      JSON.parse(await readFile(join(home.userHome, '.ultimate/settings.json'), 'utf8')).extensions,
    ).toMatchObject({ enable: ['messages'], disable: ['faux'] })
    // The card applied the user's first run once.
    expect(calls.enabled.filter((call) => call.scope === 'user')).toEqual([
      { changes: { messages: true, faux: false }, scope: 'user' },
    ])

    // A call that fails after applying its setting and before admission is retried: one notification, not two.
    const retry = { card: 'project', local: true, toolCallId: 'retry-project' }
    const lookup = vi.spyOn(opened.harness, 'conversation').mockResolvedValueOnce(conversation)
    const submit = vi
      .spyOn(conversation, 'submit')
      .mockRejectedValueOnce(new Error('Interrupted before notification'))
    try {
      await expect(actions.choose(retry, ctx)).rejects.toThrow('Interrupted before notification')
    } finally {
      submit.mockRestore()
      lookup.mockRestore()
    }
    expect(projectDecision(home.projectRoot, home.userHome)).toBe(true)
    expect(
      (await entries()).filter(
        (entry) =>
          (entry.data as { toolCallId?: string } | undefined)?.toolCallId === retry.toolCallId,
      ),
    ).toHaveLength(0)
    for (let attempt = 0; attempt < 2; attempt++)
      expect(await actions.choose(retry as JsonObject, ctx)).toEqual({ sent: true })
    await opened.harness.waitForIdle(context)
    expect(
      (await entries()).filter(
        (entry) =>
          (entry.data as { toolCallId?: string } | undefined)?.toolCallId === retry.toolCallId,
      ),
    ).toHaveLength(1)
  } finally {
    await home.close()
  }
})

it.concurrent('writes extension choices in the scope asked, and adopts the project lists once chosen', async () => {
  const home = await onboardingHome({ files: projectFiles, userSettings: { custom: 'user' } })
  const { host, calls } = fakeHost(home, { services: { [OnboardingWorkflow.name]: workflow() } })
  const ctx = actionContext(host, 1)
  const userFile = join(home.userHome, '.ultimate/settings.json')
  const projectFile = join(home.projectRoot, '.ultimate/settings.json')
  const read = async (path: string) => JSON.parse(await readFile(path, 'utf8'))
  try {
    // Before the project is chosen, its own settings cannot be changed.
    await expect(
      actions.setExtension({ name: 'diagrams', enabled: false, scope: 'project' }, ctx),
    ).rejects.toThrow('local setup')
    await expect(actions.adoptProjectSetup(null, ctx)).rejects.toThrow(
      "Choose this project's local setup before adopting project extensions",
    )
    expect(await actions.decide({ local: true }, ctx)).toMatchObject({
      project: { config: true, decision: true },
    })
    expect(calls.decisions).toEqual([true])
    // A fresh reader sees the choice: it is written where the host reads it.
    expect(projectDecision(home.projectRoot, home.userHome)).toBe(true)
    expect(
      await actions.setExtension({ name: 'diagrams', enabled: false, scope: 'project' }, ctx),
    ).toEqual({ ok: true })
    expect(await read(projectFile)).toMatchObject({
      custom: { keep: 1 },
      defaultSurface: 'workbench',
      extensions: { extra: 'keep', disable: ['automations', 'diagrams'] },
    })
    await actions.setExtension({ name: 'diagrams', enabled: true, scope: 'project' }, ctx)
    expect((await read(projectFile)).extensions).toMatchObject({
      extra: 'keep',
      enable: ['diagrams'],
      disable: ['automations'],
    })
    await Promise.all(
      ['info', 'documents'].map(async (name) =>
        actions.setExtension({ name, enabled: true, scope: 'user' }, ctx),
      ),
    )
    await actions.setExtension({ name: 'sounds', enabled: false, scope: 'user' }, ctx)
    expect((await read(userFile)).extensions).toMatchObject({
      enable: ['info', 'documents'],
      disable: ['sounds'],
    })
    // A settings file the user edited meanwhile keeps its own values.
    await writeFile(
      userFile + '.tmp',
      JSON.stringify({ custom: 'user', extensions: { disable: ['sounds'], extra: 2 } }),
    )
    await rename(userFile + '.tmp', userFile)
    await actions.setExtension({ name: 'sounds', enabled: true, scope: 'user' }, ctx)
    expect((await read(userFile)).extensions).toMatchObject({ enable: ['sounds'], disable: [] })
    // Adopting the project's lists writes them into the user's settings.
    await writeFile(
      projectFile,
      JSON.stringify({
        extensions: {
          enable: ['diagrams', 'sounds', 'documents'],
          disable: ['automations', 'documents'],
        },
      }),
    )
    expect(await actions.adoptProjectSetup(null, ctx)).toEqual({ ok: true })
    // A name in both of the project's lists ends disabled.
    expect((await read(userFile)).extensions).toMatchObject({
      enable: expect.arrayContaining(['diagrams', 'sounds']),
      disable: expect.arrayContaining(['automations', 'documents']),
    })
    expect((await read(userFile)).extensions.enable).not.toContain('documents')
    // Nothing left to adopt: no write at all.
    await writeFile(projectFile, '{}')
    const before = await readFile(userFile, 'utf8')
    expect(await actions.adoptProjectSetup(null, ctx)).toEqual({ ok: true })
    expect(await readFile(userFile, 'utf8')).toBe(before)
    // The first run's choices in one step: extensions and the project decision, applied in one reload.
    expect(
      await actions.applyFirstRun({ extensions: { info: false, activity: true } }, ctx),
    ).toEqual({
      firstRun: false,
    })
    expect((await read(userFile)).extensions).toMatchObject({
      enable: expect.arrayContaining(['activity']),
      disable: expect.arrayContaining(['info']),
    })
    // Letting the project go is recorded too.
    await actions.decide({ local: false }, ctx)
    expect(calls.decisions).toEqual([true, false])
  } finally {
    await home.close()
  }
})

it.concurrent('shares one choice between a checkout and its linked worktrees', async () => {
  const home = await onboardingHome()
  try {
    const main = join(home.dir, 'main')
    const worktree = join(home.dir, 'worktree')
    await mkdir(join(main, '.ultimate/agents'), { recursive: true })
    await writeFile(join(main, '.ultimate/agents/y.md'), '---\nname: y\ndescription: Y\n---\nY.')
    await git(main, 'init', '-b', 'main')
    await git(main, 'add', '.')
    await git(main, '-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-m', 'base')
    await git(main, 'worktree', 'add', worktree, '-b', 'branch')
    const identity = await loadProjectIdentity(resolve('.'))
    const access = createProjectAccess(worktree, home.userHome, identity)
    expect(access.decision()).toBe(null)
    new ProjectTrustStore(join(home.userHome, '.ultimate')).set(main, true)
    expect(access.decision()).toBe(true)
    // A worktree's own entry is not consulted, and choosing from it decides for the checkout.
    new ProjectTrustStore(join(home.userHome, '.ultimate')).set(worktree, false)
    expect(access.decision()).toBe(true)
    const { host } = fakeHost(
      { projectRoot: worktree, userHome: home.userHome, harness: () => home.harness() },
      { identity },
    )
    await actions.decide({ local: false }, actionContext(host))
    expect(projectDecision(main, home.userHome)).toBe(false)
  } finally {
    await home.close()
  }
})

it.concurrent('boots past a corrupt trust store and recovers when it is repaired', async () => {
  const home = await onboardingHome({
    files: {
      '.ultimate/extensions/codemode/server.ts': 'export default {}',
      '.ultimate/README.md': 'x'.repeat(16383) + '😀',
    },
  })
  const store = join(home.userHome, '.ultimate/trust.json')
  await mkdir(join(home.userHome, '.ultimate'), { recursive: true })
  await writeFile(store, '{bad')
  try {
    const access = createProjectAccess(home.projectRoot, home.userHome)
    expect(access.decision()).toBe(null)
    expect(access.diagnostics().join(' ')).toContain('Failed to read trust store')
    // The project setup still shows its README, capped so a huge one cannot flood the page.
    expect(await projectSetup(home.projectRoot, home.userHome, access)).toMatchObject({
      config: true,
      decision: null,
      readme: 'x'.repeat(16383) + '😀',
    })
    // The first run's panel works with the unreadable store, and shows the project's replacement.
    const { host } = fakeHost(home, {
      project: [
        projectInfo('codemode', join(home.projectRoot, '.ultimate/extensions'), {
          replaces: 'builtin',
        }),
      ],
      services: { [OnboardingWorkflow.name]: workflow() },
    })
    const ctx = actionContext(host)
    expect(await actions.status(null, ctx)).toMatchObject({
      firstRun: true,
      adds: { replaces: ['codemode'] },
    })
    expect(
      ((await actions.extensions(null, ctx)) as { name: string; replaces?: string }[]).find(
        (row) => row.name === 'codemode',
      ),
    ).toMatchObject({ source: 'project', replaces: 'builtin', enabled: false })
    // Repairing the store drops the diagnostic and lets the project be chosen.
    await writeFile(store, '{}')
    const repaired = createProjectAccess(home.projectRoot, home.userHome)
    expect(repaired.diagnostics()).toEqual([])
    expect(await actions.decide({ local: true }, ctx)).toMatchObject({
      project: { decision: true },
    })
    // A fresh reader finds the recovered store and the choice in it.
    expect(createProjectAccess(home.projectRoot, home.userHome).decision()).toBe(true)
  } finally {
    await home.close()
  }
})

it.concurrent('does not inherit a parent project choice', async () => {
  const home = await onboardingHome()
  try {
    const project = join(home.dir, 'parent/child')
    await mkdir(project, { recursive: true })
    new ProjectTrustStore(join(home.userHome, '.ultimate')).set(join(home.dir, 'parent'), true)
    expect(projectDecision(project, home.userHome)).toBe(null)
  } finally {
    await home.close()
  }
})

it.concurrent('offers each setup card only where it applies', async () => {
  const home = await onboardingHome({ files: projectFiles })
  const { host } = fakeHost(home, {
    services: {
      [OnboardingWorkflow.name]: workflow({ gitReason: async () => undefined }),
    },
  })
  const tool = onboarding(host).tools!.find((candidate) => candidate.name === 'setup')!
  // Deferred: only a definition that names `setup` in its tools gets it, so an ordinary chat cannot show a card.
  expect(tool.deferred).toBe(true)
  const run = (card: 'extensions' | 'project' | 'git') =>
    tool.execute({ card }, {} as never, undefined as never)
  try {
    // An undecided project with a `.ultimate/` folder is offered, with the names it would add.
    expect(JSON.stringify(await run('project'))).toContain('undecided')
    // A folder it can isolate needs no Git card; one it cannot gets the reason to show.
    await expect(run('git')).rejects.toThrow('already isolatable')
    const stuck = onboarding(
      fakeHost(home, { services: { [OnboardingWorkflow.name]: workflow() } }).host,
    ).tools!.find((candidate) => candidate.name === 'setup')!
    expect(
      JSON.stringify(await stuck.execute({ card: 'git' }, {} as never, undefined as never)),
    ).toContain('Not a Git repository')
    expect(JSON.stringify(await run('extensions'))).toContain('Choose recommended extensions')
    await actions.decide({ local: false }, actionContext(host))
    await expect(run('project')).rejects.toThrow('already decided')
    // Absence is checked independently of the remembered project decision.
    await rename(join(home.projectRoot, '.ultimate'), join(home.dir, 'setup-backup'))
    await expect(run('project')).rejects.toThrow('no .ultimate/ setup')
  } finally {
    await home.close()
  }
})

it.concurrent('keeps the choices only the user makes away from the agent', () => {
  // The server refuses these to an agent's call (server/extensions.ts); this list is onboarding's side of it.
  expect(userActions).toEqual([
    'start',
    'dismiss',
    'walkthrough',
    'help',
    'choose',
    'decide',
    'setExtension',
    'adoptProjectSetup',
    'applyFirstRun',
    'firstRunDone',
  ])
})
