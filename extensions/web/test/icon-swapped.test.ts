/**
 * An icon that another writer replaces between the containment check and the open: the opened file must still be the
 * file its path names, or the stock icons stay. `fs.stat` answers for the path here; the open file is real.
 */
import { statSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'

const named = vi.hoisted(() => ({
  stat: async () => ({ ino: 0, dev: 0 }),
  swap: false,
  seen: new Map<string, number>(),
}))

vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return {
    ...fs,
    stat: () => named.stat(),
    realpath: async (path: string) => {
      const found = await fs.realpath(path)
      const seen = (named.seen.get(found) ?? 0) + 1
      named.seen.set(found, seen)
      // The second resolving of the icon is the one after the open: answer as a parent directory swapped for a link.
      return named.swap && seen > 1 ? '/elsewhere/icon.png' : found
    },
  }
})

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

beforeEach(() => {
  named.seen.clear()
  named.swap = false
  named.stat = async () => ({ ino: 0, dev: 0 })
})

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

it('keeps the stock icons when a directory above the icon became a link', async () => {
  // The opened file's device and inode match what the path names; only the path no longer resolves to itself.
  const root = await project()
  const file = statSync(join(root, '.ultimate/icon.png'))
  named.stat = async () => ({ ino: file.ino, dev: file.dev })
  named.swap = true
  expect(await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})

it('keeps the stock icons when the icon path is gone after the open', async () => {
  named.stat = async () => {
    throw new Error('ENOENT')
  }
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})
