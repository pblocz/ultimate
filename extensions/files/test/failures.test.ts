/**
 * Failure paths of the registry with a fake file system: an unreadable path, failed descriptor operations and the
 * refusal paths of `openRecord` each close their descriptor.
 */
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import type { FileRecord } from '@ultimate/ext/files/api.ts'
import { inspectFile, openRecord } from '../registry.ts'

const state = vi.hoisted(() => ({
  open: undefined as ((...args: unknown[]) => Promise<unknown>) | undefined,
  stat: undefined as ((...args: unknown[]) => Promise<unknown>) | undefined,
  realpath: undefined as ((...args: unknown[]) => Promise<unknown>) | undefined,
}))

vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  // The fixed private files of the deny list do not exist in these fixtures; every other path uses the scenario's mock.
  const absent = (path: unknown) => String(path).includes('/.ultimate/')
  const missing = () =>
    Promise.reject(Object.assign(new Error('missing'), { code: 'ENOENT' })) as never
  return {
    ...actual,
    open: (...args: Parameters<typeof actual.open>) =>
      state.open ? (state.open(...args) as ReturnType<typeof actual.open>) : actual.open(...args),
    stat: (...args: Parameters<typeof actual.stat>) =>
      absent(args[0])
        ? missing()
        : state.stat
          ? (state.stat(...args) as ReturnType<typeof actual.stat>)
          : actual.stat(...args),
    realpath: (...args: Parameters<typeof actual.realpath>) =>
      absent(args[0])
        ? missing()
        : state.realpath
          ? (state.realpath(...args) as ReturnType<typeof actual.realpath>)
          : actual.realpath(...args),
  }
})

afterEach(() => {
  state.open = undefined
  state.stat = undefined
  state.realpath = undefined
})

const roots = { userHome: '/home/u', projectRoot: '/project' }

const record = (overrides: Partial<FileRecord> = {}): FileRecord => ({
  path: '/project/file.txt',
  device: 1,
  inode: 2,
  size: 5,
  mtimeMs: 10,
  name: 'file.txt',
  mimeType: 'text/plain',
  conversation: ROOT_CONVERSATION_ID,
  kind: 'preview',
  createdAt: 1,
  firstReadAt: 1,
  lastReadAt: 1,
  ...overrides,
})

function stats(overrides: Record<string, unknown> = {}) {
  return { isFile: () => true, dev: 1, ino: 2, size: 5, mtimeMs: 10, ...overrides }
}

function fakeHandle(
  overrides: {
    stat?: () => Promise<unknown>
    read?: (buffer: Buffer, offset: number, length: number, position: number) => Promise<unknown>
    close?: () => Promise<void>
  } = {},
) {
  const calls = { close: 0 }
  return {
    calls,
    handle: {
      stat: overrides.stat ?? (async () => stats()),
      read:
        overrides.read ??
        (async (buffer: Buffer, offset: number, length: number) => {
          buffer.fill(0x61, offset, offset + length)
          return { bytesRead: length }
        }),
      close: async () => {
        calls.close += 1
        await overrides.close?.()
      },
    },
  }
}

it('maps open failures with their cause and closes the descriptor on descriptor failures', async () => {
  state.open = async () => {
    throw Object.assign(new Error('denied'), { code: 'EACCES' })
  }
  await expect(inspectFile('/x', 'preview', roots)).rejects.toMatchObject({
    message: 'Cannot read file: /x',
    code: 'unreadable',
    cause: { code: 'EACCES' },
  })

  state.open = async () => {
    throw Object.assign(new Error('not a folder'), { code: 'ENOTDIR' })
  }
  await expect(inspectFile('/x', 'preview', roots)).rejects.toMatchObject({
    message: 'File not found: /x',
    code: 'not-found',
    cause: { code: 'ENOTDIR' },
  })

  const failedStat = fakeHandle({
    stat: async () => {
      throw new Error('stat')
    },
  })
  state.open = async () => failedStat.handle
  await expect(inspectFile('/x', 'preview', roots)).rejects.toMatchObject({
    message: 'Cannot read file: /x',
    code: 'unreadable',
  })
  expect(failedStat.calls.close).toBe(1)

  const failedRealpath = fakeHandle()
  state.open = async () => failedRealpath.handle
  state.realpath = async () => {
    throw new Error('realpath')
  }
  await expect(inspectFile('/x', 'preview', roots)).rejects.toMatchObject({
    message: 'Cannot read file: /x',
    code: 'unreadable',
  })
  expect(failedRealpath.calls.close).toBe(1)

  const failedRead = fakeHandle({
    read: async () => {
      throw new Error('read')
    },
  })
  state.open = async () => failedRead.handle
  state.realpath = async () => '/x'
  await expect(inspectFile('/x', 'preview', roots)).rejects.toMatchObject({
    message: 'Cannot read file: /x',
    code: 'unreadable',
  })
  expect(failedRead.calls.close).toBe(1)

  const failedClose = fakeHandle({
    close: async () => {
      throw new Error('close')
    },
  })
  state.open = async () => failedClose.handle
  state.realpath = async () => '/x'
  await expect(inspectFile('/x', 'preview', roots)).resolves.toMatchObject({ name: 'x' })
  expect(failedClose.calls.close).toBe(1)
})

it('closes a refused descriptor on each failure path of openRecord and keeps a served one open', async () => {
  state.open = async () => {
    throw new Error('open')
  }
  expect(await openRecord(record(), roots)).toBeUndefined()

  const cases: {
    handle?: ReturnType<typeof fakeHandle>
    stat?: () => Promise<unknown>
    realpath?: () => Promise<string>
  }[] = [
    {
      handle: fakeHandle({
        stat: async () => {
          throw new Error('stat')
        },
      }),
    },
    {
      handle: fakeHandle({ stat: async () => stats({ isFile: () => false }) }),
      realpath: async () => '/project/file.txt',
    },
    {
      handle: fakeHandle(),
      realpath: async () => {
        throw new Error('realpath')
      },
    },
    { handle: fakeHandle(), realpath: async () => '/elsewhere/file.txt' },
    { handle: fakeHandle(), realpath: async () => '/project/file.txt' },
    {
      handle: fakeHandle(),
      realpath: async () => '/project/file.txt',
    },
    {
      handle: fakeHandle(),
      realpath: async () => '/project/file.txt',
    },
    {
      handle: fakeHandle(),
      realpath: async () => '/project/file.txt',
    },
    {
      handle: fakeHandle({
        read: async () => {
          throw new Error('read')
        },
      }),
      realpath: async () => '/project/file.txt',
    },
  ]
  for (const [index, scenario] of cases.entries()) {
    const fake = scenario.handle ?? fakeHandle()
    state.open = async () => fake.handle
    state.realpath = scenario.realpath
    state.stat =
      index === 4
        ? async () => {
            throw new Error('stat path')
          }
        : index === 5
          ? async () => stats({ isFile: () => false })
          : index === 6
            ? async () => stats({ dev: 9 })
            : index === 7
              ? async () => stats({ ino: 9 })
              : async () => stats()
    expect(await openRecord(record(), roots)).toBeUndefined()
    expect(fake.calls.close).toBe(1)
  }

  const refusedClose = fakeHandle({
    stat: async () => {
      throw new Error('stat')
    },
    close: async () => {
      throw new Error('close')
    },
  })
  state.open = async () => refusedClose.handle
  state.realpath = undefined
  expect(await openRecord(record(), roots)).toBeUndefined()
  expect(refusedClose.calls.close).toBe(1)

  const served = fakeHandle()
  state.open = async () => served.handle
  state.realpath = async () => '/project/file.txt'
  state.stat = async () => stats()
  const opened = await openRecord(record(), roots)
  expect(opened).toMatchObject({ size: 5, name: 'file.txt', mimeType: 'text/plain' })
  expect(served.calls.close).toBe(0)
  await opened?.file.close()
  expect(served.calls.close).toBe(1)
})
