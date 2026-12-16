import { expect, it } from 'vitest'
// @ts-expect-error The Stryker config is plain ESM and has no declaration file.
import config from '../stryker.config.mjs'

it('ignores static mutants, keeps type checks off the copy, and runs the tests in forks', () => {
  expect(config.ignoreStatic).toBe(true)
  expect(config.disableTypeChecks).toBe(false)
  expect(config.vitest.pool).toBe('forks')
})
