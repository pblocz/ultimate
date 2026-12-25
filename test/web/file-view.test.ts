/**
 * The shared file view without a browser: render each part to static markup, record the elements it draws and call a
 * media element's error handler to see the failed state.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import {
  FileDownload,
  FileImage,
  FileView,
  FileVideo,
  fileTypeLabel,
} from '../../web/src/components/ai/file-view.tsx'

type Element = { type: unknown; props: Record<string, unknown> }
const state = vi.hoisted(() => ({
  records: [] as Element[],
  hooks: { index: 0, values: new Map<number, unknown>() },
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}
vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const jsx = real.jsx as unknown as (...args: unknown[]) => unknown
  const jsxs = real.jsxs as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsx: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsx(type, props, key)
    },
    jsxs: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsxs(type, props, key)
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-dev-runtime')>()
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key?: unknown, ...rest: unknown[]) => {
      record(type, props)
      return (real.jsxDEV as unknown as (...args: unknown[]) => unknown)(type, props, key, ...rest)
    },
  }
})
// State survives the renders, so a media element's error handler shows the failed state on the next render.
vi.mock('react', async (original) => {
  const real = await original<typeof import('react')>()
  return {
    ...real,
    useState: (initial: unknown) => {
      const index = state.hooks.index++
      if (!state.hooks.values.has(index)) state.hooks.values.set(index, initial)
      return [
        state.hooks.values.get(index),
        (value: unknown) => state.hooks.values.set(index, value),
      ]
    },
  }
})

const HANDLE = 'a'.repeat(32)
const URL = `/api/files/${HANDLE}`
const DOWNLOAD = `${URL}?download=1`

beforeEach(() => {
  state.hooks.values.clear()
  state.hooks.index = 0
  state.records.length = 0
})

const render = (element: ReturnType<typeof h>) => {
  state.records = []
  state.hooks.index = 0
  return renderToStaticMarkup(element)
}

it('draws the shared image view from its URL with a full view', () => {
  const html = render(h(FileImage, { url: URL, name: 'shot.png' }))
  expect(html).toContain(`src="${URL}"`)
  expect(html).toContain('alt="shot.png"')
  // The image sits in a dialog trigger: a click opens the full view.
  const trigger = state.records.find(
    (item) => item.type === 'button' && item.props['aria-label'] === 'View shot.png full size',
  )
  expect(trigger, 'full view trigger').toBeDefined()
  expect(trigger?.props.title).toBe('View shot.png full size')
  expect(String(trigger?.props.className)).toContain('cursor-zoom-in')
  expect(html).toContain('data-slot="dialog-trigger"')
  // The full view dialog names the image for assistive technology.
  const description = state.records.find(
    (item) =>
      typeof item.props.children === 'string' &&
      item.props.children.includes('Full view of shot.png'),
  )
  expect(description, 'full view description').toBeDefined()
})

it('draws the video view with controls and metadata preload from its URL', () => {
  const html = render(h(FileVideo, { url: URL, name: 'clip.mp4' }))
  expect(html).toContain('<video')
  expect(html).toContain('controls')
  expect(html).toContain('preload="metadata"')
  expect(html).toContain(`src="${URL}"`)
  expect(html).toContain('aria-label="clip.mp4"')
  const video = state.records.find((item) => item.type === 'video')
  expect(String(video?.props.className)).toContain('bg-black')
})

it('draws the download panel with the file icon, name, type label, size and download link', () => {
  const html = render(
    h(FileDownload, {
      url: DOWNLOAD,
      name: 'report.pdf',
      mimeType: 'application/pdf',
      size: 2_516_582,
    }),
  )
  expect(html).toContain('data-ui="file-download"')
  // The file icon: a document icon for a PDF.
  expect(html).toContain('<svg')
  expect(html).toContain('lucide-file-text')
  expect(html).toContain('report.pdf')
  expect(html).toContain('PDF document · 2.4 MB')
  const link = state.records.find((item) => item.type === 'a' && item.props.href === DOWNLOAD)
  expect(link, 'download link').toBeDefined()
  expect(link?.props.download).toBe(true)
  expect(html).toContain('Download report.pdf')
  const panel = state.records.find(
    (item) => item.type === 'div' && item.props['data-ui'] === 'file-download',
  )
  expect(String(panel?.props.className)).toContain('items-center')
})

it('draws the file icon for the type in the download panel', () => {
  const icons: [string, string][] = [
    ['image/png', 'lucide-file-image'],
    ['video/mp4', 'lucide-file-video'],
    ['application/zip', 'lucide-file-archive'],
    ['application/pdf', 'lucide-file-text'],
    ['text/plain', 'lucide-file-text'],
    ['application/octet-stream', 'lucide-file'],
  ]
  for (const [mimeType, icon] of icons) {
    const html = render(h(FileDownload, { url: DOWNLOAD, name: 'file', mimeType, size: 1 }))
    expect(html).toContain(icon)
  }
})

it('labels the known types from their MIME type and any other type as File', () => {
  const labels: [string, string][] = [
    ['image/png', 'PNG image'],
    ['image/jpeg', 'JPEG image'],
    ['image/gif', 'GIF image'],
    ['image/webp', 'WebP image'],
    ['video/mp4', 'MP4 video'],
    ['video/webm', 'WebM video'],
    ['application/pdf', 'PDF document'],
    ['application/zip', 'ZIP archive'],
    ['text/plain', 'File'],
    ['application/octet-stream', 'File'],
    ['image/svg+xml', 'File'],
  ]
  for (const [mimeType, label] of labels) expect(fileTypeLabel(mimeType)).toBe(label)
})

it('shows File no longer available and no media element when an image or a video reports a load error', () => {
  const media: [typeof FileImage | typeof FileVideo, string, string][] = [
    [FileImage, URL, 'img'],
    [FileVideo, URL, 'video'],
  ]
  for (const [component, url, tag] of media) {
    state.hooks.values.clear()
    state.hooks.index = 0
    const element = h(component, { url, name: `file.${tag}` })
    const before = render(element)
    expect(before).toContain(`<${tag}`)
    const found = state.records.find((item) => item.type === tag)
    expect(found, `${tag} element`).toBeDefined()
    ;(found!.props.onError as () => void)()
    const after = render(element)
    expect(after).toContain('File no longer available')
    expect(after).toContain('text-muted-foreground')
    expect(after).not.toContain(`<${tag}`)
  }
})

it('draws an image, a video or the download panel from the file view by its MIME type', () => {
  const base = { inlineUrl: URL, downloadUrl: DOWNLOAD, name: 'file', size: 5 }
  const image = render(h(FileView, { ...base, name: 'shot.png', mimeType: 'image/png' }))
  expect(image).toContain(`src="${URL}"`)
  const video = render(h(FileView, { ...base, name: 'clip.mp4', mimeType: 'video/mp4' }))
  expect(video).toContain('<video')
  expect(video).toContain(`src="${URL}"`)
  const pdf = render(h(FileView, { ...base, name: 'report.pdf', mimeType: 'application/pdf' }))
  expect(pdf).toContain('data-ui="file-download"')
  expect(pdf).toContain('Download report.pdf')
  expect(pdf).toContain(`href="${DOWNLOAD}"`)
})
