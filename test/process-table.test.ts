// fast-test-reason: process inspection is mocked; no process is started or signalled.
import childProcess from 'node:child_process'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { afterEach, expect, it, vi } from 'vitest'
import { processTable } from '../lib/process-group.ts'

const platform = process.platform
afterEach(() => {
  Object.defineProperty(process, 'platform', { value: platform })
  vi.restoreAllMocks()
  syncBuiltinESMExports()
})

/** One `/proc/<pid>/stat` line with the fields `processTable` reads in their places. */
const stat = (
  pid: number,
  name: string,
  ppid: number | string,
  pgid: number | string,
  sid: number | string = 1,
  start = 123,
) => `${pid} (${name}) S ${ppid} ${pgid} ${sid} ${'0 '.repeat(15)}${start} 0 0`

it('reads the Linux process table from /proc', () => {
  Object.defineProperty(process, 'platform', { value: 'linux' })
  const files = new Map<string, string>([
    ['/proc/sys/kernel/random/boot_id', 'boot\n'],
    ['/proc/42/stat', stat(42, 'odd ) name', 1, 10, 42, 111)],
    ['/proc/42abc/stat', stat(999, 'prefix', 1, 1)],
    ['/proc/x42/stat', stat(998, 'suffix', 1, 1)],
    ['/proc/77/stat', '77 (short) R 1'],
    ['/proc/78/stat', stat(78, 'nosid', 1, 2, 'abc')],
    ['/proc/79/stat', stat(79, 'badppid', 'abc', 2, 2)],
    ['/proc/99/stat', stat(99, 'sh', 42, 99, 42, 222)],
  ])
  const readdir = vi
    .spyOn(fs, 'readdirSync')
    .mockReturnValue(['1', '42', '42abc', 'x42', '77', '78', '79', '88', '99'] as never)
  const read = vi.spyOn(fs, 'readFileSync').mockImplementation(((path: string) => {
    const found = files.get(path)
    if (found === undefined) throw Object.assign(new Error('gone'), { code: 'ENOENT' })
    return found
  }) as never)
  syncBuiltinESMExports()
  expect(processTable()).toEqual([
    { pid: 42, ppid: 1, pgid: 10, sid: 42, start: 'boot:111' },
    { pid: 99, ppid: 42, pgid: 99, sid: 42, start: 'boot:222' },
  ])
  expect(readdir).toHaveBeenCalledWith('/proc')
  expect(read).toHaveBeenCalledWith('/proc/sys/kernel/random/boot_id', 'utf8')
  expect(read).toHaveBeenCalledWith('/proc/42/stat', 'utf8')
  const link = vi.spyOn(fs, 'readlinkSync').mockImplementation(((path: string) => {
    if (path === '/proc/42/fd/3') return '/marker'
    throw Object.assign(new Error('gone'), { code: 'ENOENT' })
  }) as never)
  syncBuiltinESMExports()
  expect(processTable('/marker')).toEqual([
    { pid: 42, ppid: 1, pgid: 10, sid: 42, start: 'boot:111', owner: true },
    { pid: 99, ppid: 42, pgid: 99, sid: 42, start: 'boot:222' },
  ])
  expect(link).toHaveBeenCalledWith('/proc/42/fd/3')
})

it('reads the Darwin process table from ps', () => {
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  const inspect = vi
    .spyOn(childProcess, 'execFileSync')
    .mockReturnValue(
      '   10     1    10 Mon Dec 15 10:00:00 2025\n   11    10    11 Sun Dec  7 10:01:00 2025\n    0     1     1 Mon Dec 15 09:00:00 2025\n   12\n   13   1\n   14   abc   14 Mon Dec 15 10:02:00 2025\nx   18    1    18 Mon Dec 15 10:03:00 2025\n   15    1    15\n   16    1    16    Mon Dec  7 10:04:00 2025   \n   17    1    17   \n',
    )
  syncBuiltinESMExports()
  expect(processTable()).toEqual([
    { pid: 10, ppid: 1, pgid: 10, start: 'Mon Dec 15 10:00:00 2025' },
    { pid: 11, ppid: 10, pgid: 11, start: 'Sun Dec  7 10:01:00 2025' },
    { pid: 15, ppid: 1, pgid: 15 },
    { pid: 16, ppid: 1, pgid: 16, start: 'Mon Dec  7 10:04:00 2025' },
    { pid: 17, ppid: 1, pgid: 17 },
  ])
  expect(inspect).toHaveBeenCalledWith('ps', ['-A', '-o', 'pid=,ppid=,pgid=,lstart='], {
    encoding: 'utf8',
  })
})
