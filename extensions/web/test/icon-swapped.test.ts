/**
 * An icon that another writer replaces between the containment check and the open: the opened file must still be the
 * file its path names, or the stock icons stay. `fs.stat` answers for the path here; the open file is real.
 */
import { statSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

const named = vi.hoisted(() => ({ stat: async () => ({ ino: 0, dev: 0 }) }))

vi.mock('node:fs/promises', async (original) => ({
  ...(await original<typeof import('node:fs/promises')>()),
  stat: () => named.stat(),
}))

const { appIdentity } = await import('../identity.ts')

/** A project holding the stock icon, which the containment check accepts and the process opens. */
async function project() {
  const root = join(await mkdtemp(join(tmpdir(), 'ultimate-swapped-')), 'project')
  await mkdir(join(root, '.ultimate'), { recursive: true })
  await writeFile(
    join(root, '.ultimate/icon.png'),
    await readFile(new URL('../../../web/public/icons/icon-180.png', import.meta.url)),
  )
  return root
}

it('keeps the stock icons when another file took the icon path', async () => {
  // The same device as the file the process opened, and a different inode.
  const root = await project()
  const file = statSync(join(root, '.ultimate/icon.png'))
  named.stat = async () => ({ ino: 1, dev: file.dev })
  expect(await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})

it('keeps the stock icons when the icon path names another device', async () => {
  // The same inode as the file the process opened, and a different device.
  const root = await project()
  const file = statSync(join(root, '.ultimate/icon.png'))
  named.stat = async () => ({ ino: file.ino, dev: 1 })
  expect(await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})

it('keeps the stock icons when the icon path is gone after the open', async () => {
  named.stat = async () => {
    throw new Error('ENOENT')
  }
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})
