import { expect, it } from 'vitest'
import { maxImageBytes } from '@ultimate/shared/protocol.ts'
import { telegramImages } from '../images.ts'

it('takes 20 photos from one message and skips later photos', async () => {
  const fetched: number[] = []
  const attachments = Array.from({ length: 21 }, (_, index) => ({
    type: 'image' as const,
    mimeType: 'image/png',
    fetchData: async () => {
      fetched.push(index)
      return Buffer.from([index, 1, 2, 3])
    },
  }))
  const images = await telegramImages(attachments)
  expect(images).toHaveLength(20)
  expect(images[0]).toEqual({
    mimeType: 'image/png',
    data: Buffer.from([0, 1, 2, 3]).toString('base64'),
  })
  expect(images[19]?.data).toBe(Buffer.from([19, 1, 2, 3]).toString('base64'))
  expect(fetched).toHaveLength(20)
  expect(fetched).not.toContain(20)
})

it('skips unsupported, oversized, missing and failed attachments and defaults photos to JPEG', async () => {
  const skippedFetch: number[] = []
  const largest = Buffer.alloc(maxImageBytes, 1)
  const images = await telegramImages([
    { type: 'image', fetchData: async () => Buffer.from('ok') },
    { type: 'file', mimeType: 'image/png', fetchData: async () => Buffer.from('file') },
    { type: 'file', fetchData: async () => Buffer.from('no mime') },
    { type: 'video', mimeType: 'image/png', fetchData: async () => Buffer.from('video') },
    { type: 'file', mimeType: 'application/pdf', fetchData: async () => Buffer.from('pdf') },
    {
      type: 'image',
      mimeType: 'image/png',
      size: 3,
      fetchData: async () => Buffer.from('small'),
    },
    {
      type: 'image',
      mimeType: 'image/png',
      size: maxImageBytes,
      fetchData: async () => Buffer.from('fsize'),
    },
    {
      type: 'image',
      mimeType: 'image/png',
      size: maxImageBytes + 1,
      fetchData: async () => {
        skippedFetch.push(1)
        return Buffer.from('big')
      },
    },
    {
      type: 'image',
      mimeType: 'image/png',
      fetchData: async () => new Uint8Array(Buffer.from('array')).buffer,
    },
    {
      type: 'image',
      mimeType: 'image/png',
      fetchData: async () => Buffer.alloc(maxImageBytes + 1),
    },
    {
      type: 'image',
      mimeType: 'image/png',
      fetchData: async () => largest,
    },
    { type: 'image', mimeType: 'image/png' },
    {
      type: 'image',
      mimeType: 'image/png',
      fetchData: async () => undefined as never,
    },
    {
      type: 'image',
      mimeType: 'image/png',
      fetchData: async () => {
        skippedFetch.push(2)
        throw new Error('network')
      },
    },
    { type: 'image', mimeType: 'image/png', fetchData: async () => Buffer.from('after') },
  ])
  expect(images).toHaveLength(7)
  expect(images.slice(0, 3)).toEqual([
    { mimeType: 'image/jpeg', data: Buffer.from('ok').toString('base64') },
    { mimeType: 'image/png', data: Buffer.from('file').toString('base64') },
    { mimeType: 'image/png', data: Buffer.from('small').toString('base64') },
  ])
  expect(images[3]).toEqual({
    mimeType: 'image/png',
    data: Buffer.from('fsize').toString('base64'),
  })
  expect(images[4]).toEqual({
    mimeType: 'image/png',
    data: Buffer.from('array').toString('base64'),
  })
  expect(images[5]?.data).toBe(largest.toString('base64'))
  expect(images[6]).toEqual({
    mimeType: 'image/png',
    data: Buffer.from('after').toString('base64'),
  })
  expect(skippedFetch).toEqual([2])
})
