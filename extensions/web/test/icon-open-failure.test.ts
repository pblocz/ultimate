/**
 * An icon that the check resolves but cannot open, such as one whose permissions changed: the stock icons stay
 * instead of an error. Every other test in this folder lets `open` run.
 */
import { fileURLToPath } from 'node:url'
import { expect, it, vi } from 'vitest'

const opens = vi.hoisted(() => ({ open: async (): Promise<unknown> => ({}) }))

vi.mock('node:fs/promises', async (original) => ({
  ...(await original<typeof import('node:fs/promises')>()),
  open: () => opens.open(),
}))

const { appIdentity } = await import('../identity.ts')

/** This extension's folder, which holds `identity.ts`: a file the containment check resolves. */
const root = fileURLToPath(new URL('..', import.meta.url))

it('keeps the stock icons for an icon the process cannot open', async () => {
  opens.open = async () => {
    throw new Error('EACCES')
  }
  expect(await appIdentity(root, { app: { icon: 'identity.ts' } })).toEqual({})
})

it('keeps the stock icons when the open file has no metadata, and closes it', async () => {
  const close = vi.fn<() => Promise<void>>(async () => {})
  opens.open = async () => ({
    stat: async () => {
      throw new Error('EIO')
    },
    readFile: async () => Buffer.alloc(0),
    close,
  })
  expect(await appIdentity(root, { app: { icon: 'identity.ts' } })).toEqual({})
  expect(close).toHaveBeenCalledOnce()
})

it('keeps the stock icons for a handle that is no file', async () => {
  // A directory or a device opens, and is no icon: it must not be read.
  opens.open = async () => ({
    stat: async () => ({ isFile: () => false, ino: 1, dev: 1 }),
    readFile: async () => Buffer.alloc(0),
    close: async () => {},
  })
  expect(await appIdentity(root, { app: { icon: 'identity.ts' } })).toEqual({})
})
