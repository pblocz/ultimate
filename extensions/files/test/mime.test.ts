import { expect, it } from 'vitest'
import { mimeTypeFromName, sniffInlineMime, typeForFile } from '../mime.ts'

const inline: [string, Buffer][] = [
  ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])],
  ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0])],
  ['image/gif', Buffer.from('GIF87a....')],
  ['image/gif', Buffer.from('GIF89a....')],
  ['image/webp', Buffer.from('RIFF\0\0\0\0WEBPVP8 ')],
  ['video/mp4', Buffer.from('\0\0\0\x18ftypisom')],
  ['video/webm', Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from('webm')])],
]

it('sniffs the six inline types from bytes and makes only those inline', () => {
  for (const [type, bytes] of inline) {
    expect(sniffInlineMime(bytes)).toBe(type)
    expect(typeForFile(bytes, 'a.bin')).toEqual({ mimeType: type, inline: true })
  }
  for (const bytes of [
    Buffer.from('plain text'),
    Buffer.from('<html>'),
    Buffer.from('RIFFxxxxAAAA'),
    Buffer.from('xxxxxxxWEBP'),
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
    Buffer.from('xxxxwebmxxxx'),
  ]) {
    expect(sniffInlineMime(bytes)).toBeUndefined()
  }
})

it('uses the name for other types and refuses to label an inline name whose bytes do not match', () => {
  expect(mimeTypeFromName('doc.pdf')).toBe('application/pdf')
  expect(mimeTypeFromName('.pdf')).toBe('application/pdf')
  expect(mimeTypeFromName('PAGE.HTML')).toBe('text/html')
  expect(mimeTypeFromName('README')).toBeUndefined()
  expect(typeForFile(Buffer.from('<html>'), 'a.png')).toEqual({
    mimeType: 'application/octet-stream',
    inline: false,
  })
  expect(typeForFile(Buffer.from('%PDF-1.4'), 'a.pdf')).toEqual({
    mimeType: 'application/pdf',
    inline: false,
  })
})
