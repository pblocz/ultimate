/**
 * The `branch-work` skill: it comes with `lineage`, and goes when `lineage` is off, whatever the coding workflow does.
 */
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { projectSkills } from '@ultimate/server/skills.ts'
import { managerList, removeTemp, temp } from '@ultimate/test/helpers.ts'

let home: string
afterEach(async () => {
  await removeTemp(home)
})

/** The skills the enabled extensions of this checkout offer a project at `projectRoot`, without the coding workflow. */
async function skills(disabled: string[]) {
  home = await temp('ultimate-lineage-skills-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const roots = {
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: join(home, 'user'),
    home: join(home, 'runtime'),
  }
  const owners = (await managerList(roots)).map((owner) => ({
    name: owner.name,
    path: owner.path,
    enabled: owner.enabled && !disabled.includes(owner.name),
    source: owner.source,
  }))
  return projectSkills(roots, projectRoot, owners).skills
}

it('offers `branch-work` from lineage alone, and with the coding workflow off', async () => {
  const found = await skills(['coding-workflow'])
  expect(found.find((skill) => skill.name === 'branch-work')).toMatchObject({
    scope: 'extension',
    extension: 'lineage',
  })
})

it('offers no `branch-work` while lineage is off', async () => {
  const found = await skills(['lineage'])
  expect(found.map((skill) => skill.name)).not.toContain('branch-work')
  // The coding workflow keeps its own skills: the move took one skill, not the rest.
  expect(found.map((skill) => skill.name)).toContain('coding-execution')
})
