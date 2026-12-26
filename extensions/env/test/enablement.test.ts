/**
 * The env extension as the manager discovers it: a built-in optional extension, on by default and outside the core
 * tier. Its web facet is checked in `test/web/section.test.ts`, under the web project.
 */
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { discoverExtensions } from '@ultimate/server/discovery.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'

it('ships as a built-in optional extension, on by default and outside the core tier', async () => {
  const home = await temp('ultimate-env-info-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  try {
    const entry = (await discoverExtensions(resolve('.'), projectRoot, home)).find(
      (each) => each.name === 'env',
    )
    expect(entry).toMatchObject({ source: 'builtin', enabled: true })
    expect(entry?.core).toBeUndefined()
  } finally {
    await removeTemp(home)
  }
})
