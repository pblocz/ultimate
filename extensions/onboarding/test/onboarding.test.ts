/**
 * Onboarding's actions and settings, checked where they run: over real files and a real harness. The trust readers
 * have their own file (`trust.test.ts`), and `onboarding-flow.test.ts` keeps the suite's full start.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { projectDecision } from '@ultimate/server/project-setup.ts'
import { projectSkills } from '@ultimate/server/skills.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { removeTemp, temp, until } from '@ultimate/test/helpers.ts'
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

it.concurrent('rejects malformed project and extension choices without writing settings or trust', async () => {
  const home = await onboardingHome({ files: projectFiles })
  const { host, calls } = fakeHost(home)
  const ctx = actionContext(host, 1)
  try {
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
    const status = await actions.status(null, ctx)
    expect(status).toEqual({
      firstRun: true,
      off: false,
      project: { config: true, decision: null, readme: 'Project setup.\n' },
      adds: {
        agents: ['y'],
        skills: ['local-skill'],
        extensions: ['x'],
        replaces: ['codemode'],
        enable: [],
        disable: ['automations'],
      },
    })
    // Only what the first run and the Extensions panel read: no first-run extension lists.
    expect(Object.keys(status as object)).toEqual(['firstRun', 'off', 'project', 'adds'])
    expect(await actions.firstRunDone(null, ctx)).toEqual({ firstRun: false })
    expect(await actions.status(null, actionContext(host))).toMatchObject({ firstRun: false })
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

it.concurrent('writes extension choices in the scope asked, and adopts the project lists once chosen', async () => {
  const home = await onboardingHome({ files: projectFiles, userSettings: { custom: 'user' } })
  const { host, calls } = fakeHost(home)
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
    // Letting the project go is recorded too.
    await actions.decide({ local: false }, ctx)
    expect(calls.decisions).toEqual([true, false])
  } finally {
    await home.close()
  }
})

it.concurrent('shows the project replacement and takes a choice over an unreadable trust store', async () => {
  const home = await onboardingHome({
    files: { '.ultimate/extensions/codemode/server.ts': 'export default {}' },
  })
  const store = join(home.userHome, '.ultimate/trust.json')
  await mkdir(join(home.userHome, '.ultimate'), { recursive: true })
  await writeFile(store, '{bad')
  // The first run's panel works with the unreadable store, and shows the project's replacement.
  const { host } = fakeHost(home, {
    project: [
      projectInfo('codemode', join(home.projectRoot, '.ultimate/extensions'), {
        replaces: 'builtin',
      }),
    ],
  })
  const ctx = actionContext(host)
  try {
    expect(await actions.status(null, ctx)).toMatchObject({
      firstRun: true,
      adds: { replaces: ['codemode'] },
    })
    expect(
      ((await actions.extensions(null, ctx)) as { name: string; replaces?: string }[]).find(
        (row) => row.name === 'codemode',
      ),
    ).toMatchObject({ source: 'project', replaces: 'builtin', enabled: false })
    // Repairing the store lets the project be chosen.
    await writeFile(store, '{}')
    expect(await actions.decide({ local: true }, ctx)).toMatchObject({
      project: { decision: true },
    })
  } finally {
    await home.close()
  }
})

it('applies the choice to the running system: its setup, its skills and its own extension', async () => {
  const home = await temp('ultimate-onboarding-system-')
  const projectRoot = join(home, 'project')
  // The project's own settings, extension, agent and skill wait for the user's choice.
  for (const [path, content] of Object.entries(projectFiles)) {
    await mkdir(dirname(join(projectRoot, path)), { recursive: true })
    await writeFile(join(projectRoot, path), content)
  }
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
    localSetup: false,
  })
  const enabled = (name: string) =>
    server.extensions.info().find((entry) => entry.name === name)?.enabled
  const skill = () =>
    projectSkills(
      { projectRoot, userHome: home },
      projectRoot,
      server.extensions.info(),
    ).skills.some((entry) => entry.name === 'local-skill')
  try {
    // Undecided: the project's settings, skills and extension are not live.
    expect(server.system().project).toMatchObject({ config: true, decision: null, settings: {} })
    expect(skill()).toBe(false)
    expect(enabled('x')).toBe(false)
    expect(enabled('automations')).toBe(true)
    // The page's own action: the system reports the choice it wrote, and applies what the project holds.
    await server.extensions.invoke(
      'onboarding',
      'decide',
      { local: true },
      new AbortController().signal,
    )
    await until(() => server.system().project.decision === true)
    expect(server.system().project).toMatchObject({
      settings: { defaultSurface: 'workbench', custom: { keep: 1 } },
    })
    expect(skill()).toBe(true)
    expect(enabled('x')).toBe(true)
    expect(enabled('automations')).toBe(false)
  } finally {
    await server.close()
    await removeTemp(home)
  }
})

it.concurrent('keeps the choices only the user makes away from the agent', () => {
  // The server refuses these to an agent's call (server/extensions.ts); this list is onboarding's side of it.
  expect(userActions).toEqual(['decide', 'setExtension', 'adoptProjectSetup', 'firstRunDone'])
})

it.concurrent('registers no coding onboarding: no setup flow action and no setup tool', () => {
  const tools = onboarding({} as never).tools ?? []
  // A deferred `setup` tool drew the setup cards; without it no agent can show one.
  expect(tools.map(({ name }) => name)).toEqual([])
  // The actions of the coding flow are gone, and the generic ones stay.
  expect(Object.keys(actions).toSorted()).toEqual([
    'adoptProjectSetup',
    'decide',
    'details',
    'extensions',
    'firstRunDone',
    'setExtension',
    'status',
  ])
})
