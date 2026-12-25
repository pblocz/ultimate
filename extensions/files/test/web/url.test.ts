import { expect, it } from 'vitest'
import { fileUrl } from '../../ui.tsx'

it('builds the handle URL and its download form', () => {
  const handle = 'a'.repeat(32)
  expect(fileUrl(handle)).toBe(`/api/files/${handle}`)
  expect(fileUrl(handle, {})).toBe(`/api/files/${handle}`)
  expect(fileUrl(handle, { download: false })).toBe(`/api/files/${handle}`)
  expect(fileUrl(handle, { download: true })).toBe(`/api/files/${handle}?download=1`)
})
