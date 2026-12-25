import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { MessageFile } from '../../refs.ts'

type Recorded = { type: unknown; props: Record<string, unknown> }
const state = vi.hoisted(() => ({
  records: [] as Recorded[],
  /** Component state by hook call order: one render is the only commit this suite has. */
  hooks: { index: 0, values: new Map<number, unknown>() },
  action: async (_ref: unknown, _args: unknown): Promise<{ available: boolean }> => ({
    available: false,
  }),
  calls: [] as { ref: unknown; args: unknown }[],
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
// State survives the renders, so a control's handler shows what the next render draws.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const index = state.hooks.index++
    if (!state.hooks.values.has(index))
      state.hooks.values.set(index, typeof initial === 'function' ? initial() : initial)
    return [
      state.hooks.values.get(index),
      (next: unknown) => {
        const previous = state.hooks.values.get(index)
        state.hooks.values.set(
          index,
          typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next,
        )
      },
    ]
  },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: unknown, args: unknown) => {
      state.calls.push({ ref, args })
      return state.action(ref, args)
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  formatBytes: (bytes: number) => `${bytes} B`,
}))
vi.mock('@/components/ai/file-view', () => ({
  FileImage: () => null,
  FileTypeIcon: () => h('svg', { 'data-file-type-icon': '' }),
  FileVideo: () => null,
  fileMediaKind: (mimeType: string) =>
    mimeType.startsWith('image/') ? 'image' : mimeType.startsWith('video/') ? 'video' : undefined,
  fileTypeLabel: (mimeType: string) => (mimeType === 'application/pdf' ? 'PDF document' : 'File'),
}))

const { MessageFiles } = await import('../../files.tsx')

const file: MessageFile = {
  handle: 'a'.repeat(32),
  name: 'report.pdf',
  size: 2048,
  mimeType: 'application/pdf',
}

function render() {
  state.records.length = 0
  state.hooks.index = 0
  return renderToStaticMarkup(h(MessageFiles, { files: [file] }))
}

function downloadControl(name: string) {
  const found = state.records.filter(
    (item) => item.props['aria-label'] === `Download ${name}` && item.props.onClick,
  )
  expect(found, `one download control for ${name}`).toHaveLength(1)
  return found[0].props as { onClick: () => Promise<void> }
}

beforeEach(() => {
  state.hooks.values.clear()
  state.hooks.index = 0
  state.records.length = 0
  state.calls.length = 0
  vi.unstubAllGlobals()
})

it("a row's download control checks the file: a gone file turns the row to File no longer available without a control, and an available one clicks its download link without fetching the route", async () => {
  state.action = async () => ({ available: false })
  const noLinks: { href: string }[] = []
  vi.stubGlobal('document', {
    createElement: () => {
      const link = { href: '', download: '', clicked: false, click: () => undefined }
      noLinks.push(link)
      return link
    },
  })
  const first = render()
  expect(first).toContain('report.pdf')
  expect(first).toContain('data-file-row=""')
  expect(first).not.toContain('data-file-gone')
  expect(first).toContain('title="PDF document · 2048 B"')
  expect(first).toContain('>PDF document · 2048 B</span>')
  expect(first).toContain(
    'class="truncate text-[12.5px] leading-4 font-medium text-foreground" title="report.pdf">report.pdf</span>',
  )
  expect(first).toContain('title="Download report.pdf"')
  expect(
    state.records.find((item) => item.props['aria-label'] === 'Download report.pdf')?.props
      .className,
  ).toBe(
    'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring',
  )
  expect(downloadControl('report.pdf')).toBeDefined()
  await downloadControl('report.pdf').onClick()
  expect(state.calls).toEqual([
    { ref: { extension: 'files', name: 'check' }, args: { handle: file.handle } },
  ])
  expect(noLinks).toEqual([])
  const gone = render()
  expect(gone).toContain('File no longer available')
  expect(gone).toContain('data-file-gone=""')
  expect(gone).toContain(
    'class="truncate text-[12.5px] leading-4 font-medium text-muted-foreground" title="report.pdf">report.pdf</span>',
  )
  expect(gone).toContain('title="File no longer available">File no longer available</span>')
  expect(gone).not.toContain('title="Download report.pdf"')
  expect(
    state.records.filter((item) => item.props['aria-label'] === 'Download report.pdf'),
  ).toHaveLength(0)

  state.hooks.values.clear()
  state.hooks.index = 0
  state.calls.length = 0
  state.action = async () => ({ available: true })
  const links: { href: string; download: string; clicks: number; click: () => void }[] = []
  vi.stubGlobal('document', {
    createElement: (tag: string) => {
      expect(tag).toBe('a')
      const link = {
        href: '',
        download: '',
        clicks: 0,
        click() {
          this.clicks++
        },
      }
      links.push(link)
      return link
    },
  })
  const fetchSpy = vi.fn<() => void>(() => {
    throw new Error('the file route must not be fetched')
  })
  vi.stubGlobal('fetch', fetchSpy)
  render()
  await downloadControl('report.pdf').onClick()
  expect(links).toHaveLength(1)
  expect(links[0].href).toBe(`/api/files/${file.handle}?download=1`)
  expect(links[0].download).toBe('')
  expect(links[0].clicks).toBe(1)
  expect(fetchSpy).not.toHaveBeenCalled()
  expect(render()).not.toContain('File no longer available')

  state.hooks.values.clear()
  state.hooks.index = 0
  state.action = async () => {
    throw new Error('offline')
  }
  render()
  await downloadControl('report.pdf').onClick()
  expect(render()).toContain('File no longer available')
})
