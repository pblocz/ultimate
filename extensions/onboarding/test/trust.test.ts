/**
 * The project choice and what it gates, read from the user's trust store and the project's `.ultimate/` folder: the
 * readers the server runs at each start, over real files. No server, and no action: an action's own check is in
 * `onboarding.test.ts`.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { expect, it } from 'vitest'
import {
  createProjectAccess,
  loadProjectIdentity,
  projectDecision,
  projectSettings,
  projectSetup,
} from '@ultimate/server/project-setup.ts'
import { git } from '@ultimate/test/git.ts'
import { onboardingHome } from './fixture.ts'

it.concurrent("keeps an undecided project's settings out, and does not inherit a parent's choice", async () => {
  const home = await onboardingHome({
    files: {
      '.ultimate/settings.json': JSON.stringify({ defaultSurface: 'workbench' }),
      '.ultimate/README.md': 'Project setup.\n',
    },
  })
  try {
    const access = createProjectAccess(home.projectRoot, home.userHome)
    expect(access.decision()).toBe(null)
    expect(await projectSettings(home.projectRoot, home.userHome, () => {}, access)).toEqual({})
    // The setup still shows what the project holds, so the user can choose it.
    expect(await projectSetup(home.projectRoot, home.userHome, access)).toEqual({
      config: true,
      decision: null,
      readme: 'Project setup.\n',
    })
    access.setDecision(true)
    expect(access.decision()).toBe(true)
    expect(await projectSettings(home.projectRoot, home.userHome, () => {}, access)).toEqual({
      defaultSurface: 'workbench',
    })
    // A folder inside a chosen checkout is not chosen by it.
    const child = join(home.projectRoot, 'packages/child')
    await mkdir(child, { recursive: true })
    expect(projectDecision(child, home.userHome)).toBe(null)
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
    access.setDecision(false)
    expect(projectDecision(main, home.userHome)).toBe(false)
  } finally {
    await home.close()
  }
})

it.concurrent('reads a corrupt trust store as undecided with a diagnostic, and recovers when repaired', async () => {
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
    // An unreadable store is a diagnostic, not a failed start.
    const access = createProjectAccess(home.projectRoot, home.userHome)
    expect(access.decision()).toBe(null)
    expect(access.diagnostics().join(' ')).toContain('Failed to read trust store')
    // The project setup still shows its README, capped so a huge one cannot flood the page.
    expect(await projectSetup(home.projectRoot, home.userHome, access)).toMatchObject({
      config: true,
      decision: null,
      readme: 'x'.repeat(16383) + '😀',
    })
    // Repairing the store lets the project be chosen; a fresh reader finds the choice in it.
    await writeFile(store, '{}')
    const repaired = createProjectAccess(home.projectRoot, home.userHome)
    expect(repaired.diagnostics()).toEqual([])
    repaired.setDecision(true)
    expect(repaired.decision()).toBe(true)
    expect(createProjectAccess(home.projectRoot, home.userHome).decision()).toBe(true)
  } finally {
    await home.close()
  }
})
