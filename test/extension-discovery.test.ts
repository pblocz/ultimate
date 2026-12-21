import { mkdir, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { discoverExtensions } from '../server/discovery.ts'
import { temp } from './helpers.ts'

it('keeps a user package extension that replaces a core built-in core', async () => {
  const home = await temp()
  const ultimateRoot = join(home, 'ultimate')
  const userHome = join(home, 'user')
  const projectRoot = join(home, 'project')
  const builtin = join(ultimateRoot, 'extensions/core')
  const replacement = join(home, 'package/extensions/core')
  await mkdir(builtin, { recursive: true })
  await writeFile(join(builtin, 'api.ts'), "export const tier = 'core'\n")
  await mkdir(replacement, { recursive: true })
  await writeFile(join(replacement, 'api.ts'), "export const tier = 'core'\n")
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  const discovered = await discoverExtensions(
    ultimateRoot,
    projectRoot,
    userHome,
    false,
    undefined,
    undefined,
    [{ scope: 'user', folders: [replacement] }],
  )
  expect(discovered.find((entry) => entry.name === 'core')).toMatchObject({
    source: 'user',
    path: replacement,
    core: true,
  })
})

it('reports no duplicate notice when two packages name the same folder', async () => {
  const home = await temp()
  const ultimateRoot = join(home, 'ultimate')
  const userHome = join(home, 'user')
  const projectRoot = join(home, 'project')
  const folder = join(home, 'package/extensions/tool')
  await mkdir(join(ultimateRoot, 'extensions'), { recursive: true })
  await mkdir(folder, { recursive: true })
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  const discovered = await discoverExtensions(
    ultimateRoot,
    projectRoot,
    userHome,
    false,
    undefined,
    undefined,
    [
      { scope: 'user', folders: [folder] },
      { scope: 'user', folders: [folder] },
    ],
  )
  expect(discovered.find((entry) => entry.name === 'tool')?.path).toBe(folder)
  expect(discovered.diagnostics).toEqual([])
})

it('records a broken symlink in an extensions folder with its error', async () => {
  const home = await temp()
  const ultimateRoot = join(home, 'ultimate')
  const userHome = join(home, 'user')
  const projectRoot = join(home, 'project')
  const extensions = join(userHome, '.ultimate/extensions')
  await mkdir(join(ultimateRoot, 'extensions'), { recursive: true })
  await mkdir(extensions, { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  await symlink(join(home, 'missing'), join(extensions, 'broken-link'))
  await writeFile(join(extensions, 'README.md'), 'Not an extension.\n')
  const discovered = await discoverExtensions(ultimateRoot, projectRoot, userHome)
  expect(discovered.map((entry) => entry.name)).toEqual(['broken-link'])
  expect(discovered[0]?.error).toContain('ENOENT')
})
