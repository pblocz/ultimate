import { expect, it } from 'vitest'
import { settles, track } from '../server.ts'

it('does not wait on a file response on reload, and waits on API requests', () => {
  const handle = 'a'.repeat(32)
  expect(settles(`/api/files/${handle}`)).toBe(false)
  expect(settles(`/api/files/${handle}?download=1`)).toBe(false)
  expect(settles('/api/models')).toBe(true)
  expect(settles('/api/extensions/web/actions/x')).toBe(false)
  expect(settles('/api/restart')).toBe(false)
  expect(settles('/api/restarts')).toBe(true)
  expect(settles('/x/api/models')).toBe(false)
  expect(settles(undefined)).toBe(false)
})

it('adds API work to the settling set and leaves file work out', () => {
  const settling = new Set<Promise<void>>()
  const work = Promise.resolve()
  track('/api/files/abc', work, settling)
  expect(settling.size).toBe(0)
  track('/api/models', work, settling)
  expect(settling.has(work)).toBe(true)
  expect(settling.size).toBe(1)
})
