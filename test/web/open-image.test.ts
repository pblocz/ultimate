import { expect, it, vi } from 'vitest'
import { openImageInNewTab } from '../../web/src/components/ai/tool.tsx'

it('opens the image as a blob of its own type and bytes, in a new tab with noopener', async () => {
  const jpeg = { data: '/9j/4AAQSkZJRg==', mimeType: 'image/jpeg' }
  const opened: { url: string; target?: string; features?: string }[] = []
  let created = 0
  let blob: Blob | undefined
  // The browser's own `createObjectURL` answers, so the URL handed to the tab is a real one and a non-Blob argument
  // throws.
  const create = URL.createObjectURL.bind(URL)
  const spy = vi.spyOn(URL, 'createObjectURL').mockImplementation((value) => {
    created++
    blob = value as Blob
    return create(value)
  })
  vi.stubGlobal('window', {
    open: (url: string, target?: string, features?: string) => {
      opened.push({ url, target, features })
    },
  })
  try {
    openImageInNewTab(jpeg)
  } finally {
    spy.mockRestore()
    vi.unstubAllGlobals()
  }
  expect(created).toBe(1)
  expect(opened).toHaveLength(1)
  expect(opened[0].url).toMatch(/^blob:/)
  expect(opened[0].target).toBe('_blank')
  expect(opened[0].features).toContain('noopener')
  expect(blob?.type).toBe('image/jpeg')
  expect(new Uint8Array((await blob?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(
    Uint8Array.from(atob(jpeg.data), (char) => char.charCodeAt(0)),
  )
})
