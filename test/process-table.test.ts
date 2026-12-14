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
) => `${pid} (${name}) S ${ppid} ${pgid} ${sid} 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 123 0 0`

it('reads the Linux process table from /proc', () => {
  Object.defineProperty(process, 'platform', { value: 'linux' })
  const files = new Map<string, string>([
    ['/proc/42/stat', stat(42, 'odd ) name', 1, 10, 42)],
    ['/proc/42abc/stat', stat(999, 'prefix', 1, 1)],
    ['/proc/x42/stat', stat(998, 'suffix', 1, 1)],
    ['/proc/77/stat', '77 (short) R 1'],
    ['/proc/78/stat', stat(78, 'nosid', 1, 2, 'abc')],
    ['/proc/79/stat', stat(79, 'badppid', 'abc', 2, 2)],
    ['/proc/99/stat', stat(99, 'sh', 42, 99, 42)],
  ])
  const readdir = vi.spyOn(fs, 'readdirSync').mockReturnValue(['1', '42', '42abc', 'x42', '77', '78', '79', '88', '99'] as never)
  const read = vi.spyOn(fs, 'readFileSync').mockImplementation(((path: string) => {
    const found = files.get(path)
    if (found === undefined) throw Object.assign(new Error('gone'), { code: 'ENOENT' })
    return found
  }) as never)
  syncBuiltinESMExports()
  expect(processTable()).toEqual([
    { pid: 42, ppid: 1, pgid: 10, sid: 42 },
    { pid: 99, ppid: 42, pgid: 99, sid: 42 },
  ])
  expect(readdir).toHaveBeenCalledWith('/proc')
  expect(read).toHaveBeenCalledWith('/proc/42/stat', 'utf8')
})

it('reads the Darwin process table from ps', () => {
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  const inspect = vi
    .spyOn(childProcess, 'execFileSync')
    .mockReturnValue(
      '   10     1    10 Mon Dec 15 10:00:00 2025\n   11    10    11 Mon Dec 15 10:01:00 2025\n    0     1     1 Mon Dec 15 09:00:00 2025\n   12\n   13   1\n   14   abc   14 Mon Dec 15 10:02:00 2025\n',
    )
  syncBuiltinESMExports()
  expect(processTable()).toEqual([
    { pid: 10, ppid: 1, pgid: 10, start: 'Mon Dec 15 10:00:00 2025' },
    { pid: 11, ppid: 10, pgid: 11, start: 'Mon Dec 15 10:01:00 2025' },
  ])
  expect(inspect).toHaveBeenCalledWith('ps', ['-A', '-o', 'pid=,ppid=,pgid=,lstart='], {
    encoding: 'utf8',
  })
})
