import { expect, it } from 'vitest'
import { parseImage } from '../server/image-validation.ts'
import { maxImageBytes } from '../shared/protocol.ts'

it('accepts one canonical supported image within 2 MiB', () => {
  expect(parseImage({ data: 'aGVsbG8=', mimeType: 'image/png' })).toEqual({
    ok: true,
    image: { mimeType: 'image/png', data: 'aGVsbG8=' },
  })
})

it('refuses a value that is not an image object as Invalid image', () => {
  for (const value of [null, undefined, 'image', 7, []])
    expect(parseImage(value)).toEqual({ ok: false, message: 'Invalid image' })
})

it('refuses an unsupported MIME type or malformed base64 data', () => {
  for (const value of [
    { data: 'aGVsbG8=', mimeType: 'image/svg+xml' },
    { data: 'aGVsbG8=', mimeType: 'IMAGE/PNG' },
    { data: 'aGVsbG8=', mimeType: 7 },
    { data: 'aGVsbG8=' },
    { data: 7, mimeType: 'image/png' },
    { data: 'abc', mimeType: 'image/png' },
    { data: 'abc!', mimeType: 'image/png' },
    { data: 'a b=', mimeType: 'image/png' },
    { mimeType: 'image/png' },
  ])
    expect(parseImage(value)).toEqual({
      ok: false,
      message: 'Expected supported image MIME type and base64 data',
    })
})

it('refuses an image over 2 MiB decoded with the limit marker', () => {
  expect(
    parseImage({
      data: Buffer.alloc(maxImageBytes + 1).toString('base64'),
      mimeType: 'image/png',
    }),
  ).toEqual({ ok: false, message: 'Image exceeds 2 MiB', limit: true })
})

it('refuses base64 that does not round-trip canonically', () => {
  expect(parseImage({ data: 'aGVsbG9=', mimeType: 'image/png' })).toEqual({
    ok: false,
    message: 'Invalid image base64 data',
  })
})
