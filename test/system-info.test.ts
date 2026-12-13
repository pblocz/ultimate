/**
 * The system event describes this host, not what a conversation loads: the instruction files and skills of a folder are
 * the prompt extension's answers, for the folder the shown conversation works in.
 */
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { extensionHarness } from './extension-harness.ts'
import { removeTemp, temp } from './helpers.ts'

it('carries no project-wide context files or skills', async () => {
  const home = await temp('ultimate-system-info-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
  })
  try {
    const info = server.system()
    // The real event over this fixture, so an empty object cannot pass for it.
    expect(info.project.root).toBe(projectRoot)
    expect(info.extensions.length).toBeGreaterThan(0)
    expect(info).not.toHaveProperty('contextFiles')
    expect(info).not.toHaveProperty('skills')
    expect(info).not.toHaveProperty('skillDiagnostics')
  } finally {
    await server.close()
    await removeTemp(home)
  }
})
