import { mkdir, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import {
  extensionFolderPath,
  extensionFolders,
  isCoreExtension,
} from '../lib/extension-folders.ts'
import { temp } from './helpers.ts'

it('lists direct child folders and symlinked folders, and marks the core tier from api.ts', async () => {
  const root = await temp()
  const extensions = join(root, 'extensions')
  await mkdir(join(extensions, 'core-ext'), { recursive: true })
  await writeFile(join(extensions, 'core-ext/api.ts'), "export const tier = 'core'\n")
  await mkdir(join(extensions, 'plain'), { recursive: true })
  await writeFile(join(extensions, 'plain/server.ts'), "export default { name: 'plain' }\n")
  await symlink(join(extensions, 'plain'), join(extensions, 'linked'))
  await writeFile(join(extensions, 'README.md'), 'not an extension\n')
  await symlink(join(extensions, 'README.md'), join(extensions, 'linked-file'))
  expect(extensionFolders(extensions)).toStrictEqual([
    { name: 'core-ext', path: join(extensions, 'core-ext'), core: true },
    { name: 'linked', path: join(extensions, 'linked'), core: false },
    { name: 'plain', path: join(extensions, 'plain'), core: false },
  ])
  expect(extensionFolderPath(extensions, 'missing')).toBeUndefined()
  expect(extensionFolderPath(extensions, 'README.md')).toBeUndefined()
})

it('returns no folders for a missing directory and throws for a path that is no directory', async () => {
  const root = await temp()
  const file = join(root, 'README.md')
  await writeFile(file, 'not a directory\n')
  expect(extensionFolders(join(root, 'missing'))).toEqual([])
  expect(() => extensionFolders(file)).toThrow(/ENOTDIR/)
})

it('throws when api.ts cannot be read for a reason other than absence', async () => {
  const root = await temp()
  const invalid = join(root, 'invalid-api')
  await mkdir(join(invalid, 'api.ts'), { recursive: true })
  expect(() => isCoreExtension(invalid)).toThrow(/EISDIR/)
})

it('records a folder whose api.ts cannot be read and a link loop as error entries', async () => {
  const root = await temp()
  const extensions = join(root, 'extensions')
  await mkdir(join(extensions, 'bad/api.ts'), { recursive: true })
  await mkdir(join(extensions, 'good'), { recursive: true })
  await symlink(join(extensions, 'loop'), join(extensions, 'loop'))
  expect(extensionFolders(extensions)).toStrictEqual([
    {
      name: 'bad',
      path: join(extensions, 'bad'),
      core: false,
      error: expect.stringContaining('EISDIR'),
    },
    { name: 'good', path: join(extensions, 'good'), core: false },
    {
      name: 'loop',
      path: join(extensions, 'loop'),
      core: false,
      error: expect.stringContaining('ELOOP'),
    },
  ])
})
