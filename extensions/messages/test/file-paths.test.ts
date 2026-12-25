import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { checkFileCount, maxFiles, resolveFilePaths } from '../file-paths.ts'

it('resolves relative paths against the conversation folder, ~/ against home, absolute as written, and limits a message to 20 files', () => {
  const folder = '/work/project'
  const home = '/home/user'
  expect(resolveFilePaths(['out/demo.mp4', '~/notes/a.txt', '/etc/hosts'], folder, home)).toEqual([
    resolve(folder, 'out/demo.mp4'),
    join(home, 'notes/a.txt'),
    '/etc/hosts',
  ])
  const twenty = Array.from({ length: maxFiles }, (_, index) => `file-${index}.txt`)
  expect(maxFiles).toBe(20)
  expect(resolveFilePaths(twenty, folder, home)).toHaveLength(maxFiles)
  const twentyOne = [...twenty, 'file-20.txt']
  expect(() => resolveFilePaths(twentyOne, folder, home)).toThrow(
    'files: at most 20 files go along',
  )
  expect(() => checkFileCount(twentyOne)).toThrow('files: at most 20 files go along')
  expect(() => checkFileCount(twenty)).not.toThrow()
})
