import { afterEach, expect, it, vi } from 'vitest'
import { createUploads } from '../uploads.ts'

afterEach(() => {
  vi.useRealTimers()
})

const image = (data: string, mimeType = 'image/png') => ({ data, mimeType })

it('resolves staged images in order, ignores unknown refs, and consumes them', () => {
  const uploads = createUploads()
  const first = uploads.add(image('aGVsbG8='))
  const second = uploads.add(image('d29ybGQ='))
  expect(uploads.resolve([second, first])).toEqual({
    images: [image('d29ybGQ='), image('aGVsbG8=')],
  })
  expect(uploads.resolve([first])).toEqual({ images: [image('aGVsbG8=')] })
  uploads.consume([first, second, 'missing'])
  expect(uploads.resolve([first])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('refuses a reference at expiry, removes it, and reports it unknown afterwards', () => {
  let now = 1_000
  const uploads = createUploads({ now: () => now })
  const ref = uploads.add(image('aGVsbG8='))
  now += 10 * 60 * 1000
  expect(uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
  expect(uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('prunes expired uploads on their timers without a request', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  const first = uploads.add(image('YQ=='))
  vi.advanceTimersByTime(500)
  const second = uploads.add(image('Yg=='))
  vi.advanceTimersByTime(500)
  expect(uploads.resolve([first])).toEqual({ error: 'Unknown image upload' })
  expect(uploads.resolve([second])).toEqual({ images: [image('Yg==')] })
  vi.advanceTimersByTime(500)
  expect(uploads.resolve([second])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('keeps an upload for ten minutes by default and expires it then', () => {
  vi.useFakeTimers()
  const uploads = createUploads()
  const ref = uploads.add(image('YQ=='))
  vi.advanceTimersByTime(10 * 60 * 1000 - 1)
  expect(uploads.resolve([ref])).toEqual({ images: [image('YQ==')] })
  vi.advanceTimersByTime(1)
  expect(uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('keeps entries exactly at the storage cap and evicts the oldest over it', () => {
  const uploads = createUploads({ maxChars: 26 })
  const one = uploads.add(image('aaaa', 'image/png')) // 13 chars
  const two = uploads.add(image('bbbb', 'image/png')) // 26 chars together: both fit
  expect(uploads.resolve([one])).toEqual({ images: [image('aaaa', 'image/png')] })
  uploads.consume([one])
  const three = uploads.add(image('cccc', 'image/png'))
  expect(uploads.resolve([two, three])).toEqual({
    images: [image('bbbb', 'image/png'), image('cccc', 'image/png')],
  })
  uploads.consume([two, three])
  const four = uploads.add(image('dddd', 'image/png'))
  const five = uploads.add(image('eeee', 'image/png'))
  const six = uploads.add(image('ffff', 'image/png')) // over cap: four evicted
  expect(uploads.resolve([four])).toEqual({ error: 'Unknown image upload' })
  expect(uploads.resolve([five, six])).toEqual({
    images: [image('eeee', 'image/png'), image('ffff', 'image/png')],
  })
  uploads.close()
})

it('ignores a consumed upload when its timer later fires', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  const ref = uploads.add(image('YQ=='))
  const kept = uploads.add(image('Yg=='))
  uploads.consume([ref])
  vi.advanceTimersByTime(1_000)
  expect(uploads.resolve([kept])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('stops its expiry timers on close and forgets the timers it cleared', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  const ref = uploads.add(image('YQ=='))
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  uploads.close()
  expect(clear).toHaveBeenCalledTimes(1)
  clear.mockClear()
  uploads.close()
  expect(clear).not.toHaveBeenCalled()
  clear.mockRestore()
  vi.advanceTimersByTime(1_000)
  // The closed store no longer prunes by timer, so the reference still exists as expired when resolved.
  expect(uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
})

it('forgets a timer once it fires', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  uploads.add(image('YQ=='))
  vi.advanceTimersByTime(1_000)
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  uploads.close()
  expect(clear).not.toHaveBeenCalled()
  clear.mockRestore()
})
