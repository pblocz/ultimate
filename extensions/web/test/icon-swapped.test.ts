/**
 * An icon whose open file is not where its path leads, such as a directory swapped for a link between the check and
 * the open: the kernel's path for the open file decides, and the stock icons stay. `fs.readlink` answers for the open
 * file here; the open, its metadata and its bytes are real.
 */
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

const named = vi.hoisted(() => ({
  /** The answer to give instead of the real link, and `null` for the real one. */
  readlink: null as null | ((link: string) => Promise<string | undefined>),
}))

vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return { ...fs, readlink: (link: string) => named.readlink?.(link) ?? fs.readlink(link) }
})

const { appIdentity } = await import('../identity.ts')

afterEach(() => {
  named.readlink = null
})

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

it('serves an icon whose open file the kernel puts inside the project', async () => {
  const root = await project()
  // The real `/proc/self/fd` link: no double is needed for the case that must work.
  expect((await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })).icon?.bytes).toEqual(
    await readFile(new URL('../../../web/public/icons/icon-180.png', import.meta.url)),
  )
})

it('keeps the stock icons when the open file is outside the project', async () => {
  // The open followed a directory that another writer swapped for a link to an outside file.
  named.readlink = async () => '/elsewhere/icon.png'
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})

it('keeps the stock icons where the platform publishes no path for the open file', async () => {
  // Neither `/proc/self/fd` nor `/dev/fd` answers: containment cannot be proven.
  const tried: string[] = []
  named.readlink = async (link) => {
    tried.push(link)
    return undefined
  }
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
  expect(tried).toEqual([
    expect.stringMatching(/^\/proc\/self\/fd\/\d+$/),
    expect.stringMatching(/^\/dev\/fd\/\d+$/),
  ])
})

it('reads the second link where the platform has no first one', async () => {
  // macOS publishes `/dev/fd` only, so a missing `/proc/self/fd` must not end the search.
  const root = await project()
  named.readlink = async (link) =>
    link.startsWith('/dev/fd') ? join(root, '.ultimate/icon.png') : undefined
  expect((await appIdentity(root, { app: { icon: '.ultimate/icon.png' } })).icon).toBeDefined()
})
