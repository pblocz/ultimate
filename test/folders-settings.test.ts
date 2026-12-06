import { mkdir, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { readFolders, withFolder } from '@ultimate/lib/folders-settings.ts'
import { temp } from './helpers.ts'

it('keys folders entries by real path, relative to the project root or absolute, and leaves out missing folders', async () => {
  const root = await realpath(await temp('ultimate-folders-'))
  await mkdir(join(root, 'project/lib'), { recursive: true })
  await mkdir(join(root, 'outside'))
  const folders = await readFolders(
    {
      folders: {
        lib: { lander: { checks: ['pnpm check'] } },
        [join(root, 'outside')]: {},
        gone: {},
      },
    },
    join(root, 'project'),
  )
  expect([...folders]).toEqual([
    [join(root, 'project/lib'), { lander: { checks: ['pnpm check'] } }],
    [join(root, 'outside'), {}],
  ])
})

it('refuses an entry with other keys than isolates and lander', async () => {
  await expect(readFolders({ folders: { lib: { extensions: {} } } }, '/')).rejects.toThrow(
    'folders.lib may hold only isolates and lander, not extensions',
  )
  await expect(readFolders({ folders: ['lib'] }, '/')).rejects.toThrow(
    'folders must map folders to their settings',
  )
})

it("replaces the project's isolates and lander with an entry's, keeping its other settings", () => {
  expect(
    withFolder(
      { isolates: { worktree: { setup: ['cd src'] } }, lander: { push: 'origin' }, other: 1 },
      { lander: { checks: [] } },
    ),
  ).toEqual({ other: 1, lander: { checks: [] } })
})
