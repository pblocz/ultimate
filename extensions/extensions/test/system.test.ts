/**
 * The project decision applied to the running system: its settings, its skills and its own extension, live.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { projectSkills } from '@ultimate/server/skills.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { removeTemp, temp, until } from '@ultimate/test/helpers.ts'

/** A project whose own settings, extension, agent and skill wait for the user's choice. */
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

it('applies the choice to the running system: its setup, its skills and its own extension', async () => {
  const home = await temp('ultimate-extensions-system-')
  const projectRoot = join(home, 'project')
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
      { projectRoot, userHome: home, home: join(home, 'state') },
      projectRoot,
      server.extensions.info(),
    ).skills.some((entry) => entry.name === 'local-skill')
  try {
    // Undecided: the project's settings, skills and extension are not live.
    expect(server.system().project).toMatchObject({ config: true, decision: null, settings: {} })
    expect(skill()).toBe(false)
    expect(enabled('x')).toBe(false)
    expect(enabled('automations')).toBe(true)
    // The section's own action: the system reports the choice it wrote, and applies what the project holds.
    await server.extensions.invoke(
      'extensions',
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
