/**
 * The ways an icon is opened and refused without ever being read: an open that fails, a handle that is no file, a
 * handle whose metadata cannot be read, and a path outside the project, which is not opened at all. `open` and
 * `readlink` answer through doubles; the paths and the project are real.
 */
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

const files = vi.hoisted(() => ({
  open: async (_path: string): Promise<unknown> => ({}),
  readlink: null as null | ((link: string) => Promise<Buffer | undefined>),
}))

vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return {
    ...fs,
    open: (path: string) => files.open(path),
    readlink: (link: string) => files.readlink?.(link) ?? fs.readlink(link, { encoding: 'buffer' }),
  }
})

const { appIdentity } = await import('../identity.ts')

const stock = () => readFile(new URL('../../../web/public/icons/icon-180.png', import.meta.url))

/** A project holding the stock icon, beside a file outside it that an icon path could try to reach. */
async function project() {
  const dir = await mkdtemp(join(tmpdir(), 'ultimate-open-'))
  const root = join(dir, 'project')
  await mkdir(join(root, '.ultimate'), { recursive: true })
  await writeFile(join(root, '.ultimate/icon.png'), await stock())
  await writeFile(join(dir, 'outside.png'), await stock())
  return root
}

/** The handle a test's `open` answers with: bytes and a close, unless the test says otherwise. */
const handle = (fields: Record<string, unknown> = {}) => ({
  fd: 3,
  stat: async () => ({ isFile: () => true, ino: 1, dev: 1 }),
  readFile: async () => stock(),
  close: async () => {},
  ...fields,
})

it('keeps the stock icons for an icon the process cannot open', async () => {
  files.open = async () => {
    throw new Error('EACCES')
  }
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})

it('keeps the stock icons for a handle that is no file', async () => {
  files.open = async () => handle({ stat: async () => ({ isFile: () => false, ino: 1, dev: 1 }) })
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
})

it('keeps the stock icons when the open file has no metadata, and closes it without reading', async () => {
  const close = vi.fn<() => Promise<void>>(async () => {})
  const read = vi.fn<() => Promise<Buffer>>(stock)
  files.open = async () =>
    handle({
      stat: async () => {
        throw new Error('EIO')
      },
      readFile: read,
      close,
    })
  expect(await appIdentity(await project(), { app: { icon: '.ultimate/icon.png' } })).toEqual({})
  expect(read).not.toHaveBeenCalled()
  expect(close).toHaveBeenCalledOnce()
})

it('does not open an icon whose path is outside the project', async () => {
  const opened = vi.fn<(path: string) => Promise<unknown>>(async () => handle())
  files.open = opened
  const root = await project()
  // The file exists beside the project: only the containment check keeps it from being opened.
  expect(await appIdentity(root, { app: { icon: '../outside.png' } })).toEqual({})
  expect(opened).not.toHaveBeenCalled()
})
