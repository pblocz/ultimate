/**
 * Where the icon's open file is: the kernel's own path for the descriptor on Linux, and where a platform publishes no
 * such path, the canonical path that still names the opened file. `fs.readlink` and `fs.stat` answer through doubles
 * here; the open, its metadata and its bytes are real.
 */
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

const named = vi.hoisted(() => ({
  /** The answer to give instead of the real link, and `null` for the real one. */
  readlink: null as null | ((link: string) => Promise<Buffer | undefined>),
  /** The answer to give for `stat` when there is no kernel path, and `null` for the real one. */
  stat: null as null | (() => Promise<{ ino: number; dev: number }>),
}))

vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return {
    ...fs,
    readlink: (link: string, options?: object) =>
      named.readlink?.(link) ?? fs.readlink(link, options),
    stat: (path: string, options?: object) => named.stat?.() ?? fs.stat(path, options),
  }
})

const { appIdentity } = await import('../identity.ts')

const stock = () => readFile(new URL('../../../web/public/icons/icon-180.png', import.meta.url))

/** A project holding the stock icon, which the containment check accepts and the process opens. */
async function project() {
  const root = join(await mkdtemp(join(tmpdir(), 'ultimate-swapped-')), 'project')
  await mkdir(join(root, '.ultimate'), { recursive: true })
  await writeFile(join(root, '.ultimate/icon.png'), await stock())
  return root
}

const iconOf = async (root: string) =>
  (await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })).icon

afterEach(() => {
  named.readlink = null
  named.stat = null
})

it('serves an icon whose open file the kernel puts inside the project', async () => {
  // No double: the real `/proc/self/fd` path answers here.
  expect((await iconOf(await project()))?.bytes).toEqual(await stock())
})

it('keeps the stock icons when the kernel puts the open file outside the project', async () => {
  // The open followed a directory that another writer swapped for a link to an outside file.
  named.readlink = async () => Buffer.from('/elsewhere/icon.png')
  expect(await iconOf(await project())).toBeUndefined()
})

it('serves the icon where the platform publishes no path but its path still names it', async () => {
  // macOS has no `/proc/self/fd`: the canonical path and the opened inode decide.
  named.readlink = async () => undefined
  expect((await iconOf(await project()))?.bytes).toEqual(await stock())
})

it('keeps the stock icons where the platform publishes no path and the path changed', async () => {
  // A local writer that swapped the file after the open is the case that no platform path exposes.
  named.readlink = async () => undefined
  named.stat = async () => ({ ino: 1, dev: 1 })
  expect(await iconOf(await project())).toBeUndefined()
})

it('reads the second link where the platform has no first one', async () => {
  // macOS publishes `/dev/fd` only, so a missing `/proc/self/fd` must not end the search.
  const root = await project()
  named.readlink = async (link) =>
    link.startsWith('/dev/fd') ? Buffer.from(join(root, '.ultimate/icon.png')) : undefined
  expect((await iconOf(root))?.bytes).toEqual(await stock())
})
