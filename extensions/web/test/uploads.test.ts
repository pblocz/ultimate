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
  expect(first).toEqual({ ref: expect.any(String) })
  expect(second).toEqual({ ref: expect.any(String) })
  const one = 'ref' in first ? first.ref : ''
  const two = 'ref' in second ? second.ref : ''
  expect(uploads.resolve([two, one])).toEqual({
    images: [image('d29ybGQ='), image('aGVsbG8=')],
  })
  expect(uploads.resolve([one])).toEqual({ images: [image('aGVsbG8=')] })
  uploads.consume([one, two, 'missing'])
  expect(uploads.resolve([one])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('refuses a reference at expiry, removes it, and reports it unknown afterwards', () => {
  let now = 1_000
  const uploads = createUploads({ now: () => now })
  const added = uploads.add(image('aGVsbG8='))
  const ref = 'ref' in added ? added.ref : ''
  now += 10 * 60 * 1000
  expect(uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
  expect(uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('prunes expired uploads on their timers without a request', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  const first = uploads.add(image('YQ=='))
  const firstRef = 'ref' in first ? first.ref : ''
  vi.advanceTimersByTime(500)
  const second = uploads.add(image('Yg=='))
  const secondRef = 'ref' in second ? second.ref : ''
  vi.advanceTimersByTime(500)
  expect(uploads.resolve([firstRef])).toEqual({ error: 'Unknown image upload' })
  expect(uploads.resolve([secondRef])).toEqual({ images: [image('Yg==')] })
  vi.advanceTimersByTime(500)
  expect(uploads.resolve([secondRef])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('keeps an upload for ten minutes by default and expires it then', () => {
  vi.useFakeTimers()
  const uploads = createUploads()
  const added = uploads.add(image('YQ=='))
  const ref = 'ref' in added ? added.ref : ''
  vi.advanceTimersByTime(10 * 60 * 1000 - 1)
  expect(uploads.resolve([ref])).toEqual({ images: [image('YQ==')] })
  vi.advanceTimersByTime(1)
  expect(uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  uploads.close()
})

it('refuses new uploads at the storage cap without dropping admitted references', () => {
  const uploads = createUploads({ maxChars: 26 })
  const one = uploads.add(image('aaaa', 'image/png')) // 13 chars
  const two = uploads.add(image('bbbb', 'image/png')) // 26 chars together: both fit
  const third = uploads.add(image('cccc', 'image/png'))
  expect(third).toEqual({ error: 'Staged image storage is full' })
  const oneRef = 'ref' in one ? one.ref : ''
  const twoRef = 'ref' in two ? two.ref : ''
  expect(uploads.resolve([oneRef, twoRef])).toEqual({
    images: [image('aaaa', 'image/png'), image('bbbb', 'image/png')],
  })
  uploads.consume([oneRef])
  const fourth = uploads.add(image('cccc', 'image/png'))
  expect(fourth).toEqual({ ref: expect.any(String) })
  const fourthRef = 'ref' in fourth ? fourth.ref : ''
  expect(uploads.resolve([twoRef, fourthRef])).toEqual({
    images: [image('bbbb', 'image/png'), image('cccc', 'image/png')],
  })
  uploads.close()
})

it('refuses new uploads at the entry count cap without dropping admitted references', () => {
  const uploads = createUploads({ maxEntries: 2 })
  const one = uploads.add(image('YQ=='))
  const two = uploads.add(image('Yg=='))
  expect(uploads.add(image('Yw=='))).toEqual({ error: 'Staged image storage is full' })
  const oneRef = 'ref' in one ? one.ref : ''
  const twoRef = 'ref' in two ? two.ref : ''
  expect(uploads.resolve([oneRef, twoRef])).toEqual({
    images: [image('YQ=='), image('Yg==')],
  })
  uploads.consume([oneRef])
  expect(uploads.add(image('Yw=='))).toEqual({ ref: expect.any(String) })
  uploads.close()
})

it('cancels an upload timer when the upload is consumed', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  const added = uploads.add(image('YQ=='))
  const ref = 'ref' in added ? added.ref : ''
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  uploads.consume([ref])
  expect(clear).toHaveBeenCalledTimes(1)
  clear.mockClear()
  uploads.close()
  expect(clear).not.toHaveBeenCalled()
  clear.mockRestore()
})

it('stops its expiry timers on close', () => {
  vi.useFakeTimers()
  const uploads = createUploads({ ttlMs: 1_000 })
  const added = uploads.add(image('YQ=='))
  const ref = 'ref' in added ? added.ref : ''
  uploads.close()
  vi.advanceTimersByTime(1_000)
  // The closed store no longer prunes by timer, so the reference still exists as expired when resolved.
  expect(uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
})
