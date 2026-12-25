import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { candidatePaths } from '../server.ts'

it('resolves candidate paths in order, each once, and leaves out paths already tried', () => {
  expect(candidatePaths('src/a.ts', ['/x/one', '/x/two', '/x/one'])).toEqual([
    resolve('/x/one', 'src/a.ts'),
    resolve('/x/two', 'src/a.ts'),
  ])
  // Two listed folders can resolve a relative path to the same file.
  expect(candidatePaths('../file', ['/x/a', '/x/b'])).toEqual([resolve('/x', 'file')])
  expect(candidatePaths('src/a.ts', ['/x/one'], [resolve('/x/one', 'src/a.ts')])).toEqual([])
})
