import { createElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { isFilePath } from '../../path.ts'
import type { FileRead } from '../../refs.ts'

/** What the read action answers, and what the panel asked for it; the panel reads it through `useAction`. */
const state = vi.hoisted(() => ({
  read: undefined as FileRead | undefined,
  error: undefined as Error | undefined,
  asked: undefined as unknown,
}))

vi.mock('@/sdk', async () => {
  const types = await import('@/sdk/types.ts')
  return {
    cn: (await import('cn')).cn,
    definePoint: types.definePoint,
    defineWebExtension: types.defineWebExtension,
    errorMessage: (await import('@/sdk/format.ts')).errorMessage,
    formatBytes: (await import('@/sdk/format.ts')).formatBytes,
    provide: types.provide,
    useAction: (_ref: unknown, args: unknown) => {
      state.asked = args
      return { data: state.read, error: state.error, loading: state.read === undefined }
    },
    useCopy: () => ({ copied: false, copy: () => {} }),
  }
})

const { PathControl, PathInlineCode, PreviewPanel } = await import('../../preview.tsx')
const { default: files } = await import('../../web.tsx')

it('names a file only for a span shaped like a path', () => {
  for (const path of ['web/src/a.ts', '/etc/hosts', '~/notes', 'src/a.tsx'])
    expect(isFilePath(path)).toBe(true)
  for (const other of [
    'application/json',
    'ULT-19',
    '',
    'a.ts',
    'pnpm test',
    'a b/c.ts',
    'web/src/',
    'src/~/',
    'a.b/c',
  ])
    expect(isFilePath(other)).toBe(false)
})

const renderCode = (text: string, core: ReactNode = createElement('code', null, text)) =>
  renderToStaticMarkup(createElement(PathInlineCode, { code: text, core }))

it('makes a path-shaped code span a file path, and leaves every other span its code', () => {
  const path = renderCode('web/src/a.ts')
  expect(path).toContain('data-file-path="web/src/a.ts"')
  // The span keeps the code it was written with, underlined with dots as a clickable path.
  expect(path).toContain('<code>web/src/a.ts</code>')
  expect(path).toContain('decoration-dotted')
  expect(renderCode('application/json')).toBe('<code>application/json</code>')
  // A task ID keeps the chip the earlier renderer drew for it.
  const chip = createElement('a', { 'data-task-mention': 'ULT-19', href: 'ULT-19' }, 'ULT-19')
  expect(renderCode('ULT-19', chip)).toBe(renderToStaticMarkup(chip))
})

it('leaves a URL code span with a scheme as plain code', () => {
  for (const code of [
    'https://github.com/a/b.md',
    'https://docs.example.com/guide.html',
    'https://api.example.com/v1/items.json',
    'ftp://example.com/a.txt',
  ]) {
    const html = renderCode(code)
    expect(html).toContain(`<code>${code}</code>`)
    expect(html).not.toContain('data-file-path')
    expect(html).not.toContain('decoration-dotted')
  }
})

it('leaves a host-shaped code span with no scheme as plain code', () => {
  for (const code of ['example.com/a.html', 'example.com:8080/a.html', 'a.b/c.ts']) {
    const html = renderCode(code)
    expect(html).toContain(`<code>${code}</code>`)
    expect(html).not.toContain('data-file-path')
  }
})

it('keeps making a file path code span a clickable path', () => {
  for (const code of [
    'web/src/a.ts',
    '/etc/hosts',
    '~/notes',
    './a/b.ts',
    '../a/b.ts',
    '.github/workflows/ci.yml',
  ]) {
    const html = renderCode(code)
    expect(html).toContain('<button')
    expect(html).toContain(`data-file-path="${code}"`)
    expect(html).toContain('decoration-dotted')
    expect(html).toContain(`<code>${code}</code>`)
  }
})

it('fills the coding-tools point with the control of a card, and renders paths in messages', () => {
  expect(files.inlineCode).toBe(PathInlineCode)
  const [provision] = files.provides ?? []
  expect(provision?.point).toBe('coding-tools.file-preview')
  const use = provision?.use as (input: { label: string; path: string }) => ReactElement
  const control = renderToStaticMarkup(use({ label: 'a.ts', path: '/repo/src/a.ts' }))
  expect(control).toContain('a.ts')
  expect(control).toContain('title="Preview /repo/src/a.ts"')
})

const panel = (read: FileRead) => {
  state.read = read
  return renderToStaticMarkup(createElement(PreviewPanel, { onClose: () => {}, path: read.path }))
}

it('names the real path on the control of a card while it draws the shortened one', () => {
  const html = renderToStaticMarkup(
    createElement(PathControl, { label: 'a.ts', path: '/repo/src/a.ts' }),
  )
  expect(html).toContain('title="Preview /repo/src/a.ts"')
  expect(html).toContain('>a.ts<')
  expect(html).not.toContain('>/repo/src/a.ts<')
  // It takes the row's whole height, so no part of its column is dead space for the control.
  expect(html).toContain('h-8')
})

it('shows a file with line numbers, its path, its line count, its size and a copy control', () => {
  const html = panel({
    state: 'text',
    path: '/repo/src/a.ts',
    text: 'one\ntwo\nthree\n',
    size: 1536,
  })
  // The panel reads the path it was opened for.
  expect(state.asked).toEqual({ path: '/repo/src/a.ts' })
  expect(html).toContain('/repo/src/a.ts')
  expect(html).toContain('one')
  expect(html).toContain('three')
  for (const number of [1, 2, 3]) expect(html).toContain(`>${number}</span>`)
  expect(html).toContain('3 lines')
  expect(html).toContain('1.5 KB')
  expect(html).toContain('aria-label="Copy the file"')
  expect(html).toContain('Copy the whole file')
  // A text within the cap shows no cut note.
  expect(html).not.toContain('Showing the first 256 KB')
})

it('counts the lines of a file: one line is a line, and an empty file has none', () => {
  expect(panel({ state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4 })).toContain(
    '>1 line<',
  )
  // A last line without its newline still counts.
  expect(panel({ state: 'text', path: '/repo/src/a.ts', text: 'one\ntwo', size: 7 })).toContain(
    '>2 lines<',
  )
  expect(panel({ state: 'text', path: '/repo/src/a.ts', text: '', size: 0 })).toContain('>0 lines<')
})

it('shows the failure instead of the text a read returned before it failed', () => {
  state.read = { state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4 }
  state.error = new Error('the file went away')
  const html = renderToStaticMarkup(
    createElement(PreviewPanel, { onClose: () => {}, path: '/repo/src/a.ts' }),
  )
  expect(html).toContain('Could not read /repo/src/a.ts · the file went away')
  expect(html).not.toContain('aria-label="Copy the file"')
  state.error = undefined
})

it('shows one line instead of text when the read has none', () => {
  const missing = panel({ state: 'missing', path: '/repo/src/a.ts' })
  expect(missing).toContain('No file at /repo/src/a.ts')
  // A file that is not there has no size, no line count and nothing to copy.
  expect(missing).not.toContain('KB')
  expect(missing).not.toContain('Copy the file')
  const binary = panel({ state: 'binary', path: '/repo/src/a.ts', size: 493_568 })
  expect(binary).toContain('Not a text file · 482.0 KB')
  expect(binary).not.toContain('Copy the file')
})

it('names the path the card draws while it reads the path the tool call holds', () => {
  state.read = { state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4 }
  const html = renderToStaticMarkup(
    createElement(PreviewPanel, { onClose: () => {}, path: '/repo/src/a.ts', shown: 'src/a.ts' }),
  )
  expect(html).toContain('>src/a.ts<')
  expect(html).not.toContain('>/repo/src/a.ts<')
})

it('draws an image with its path, its size and a control to open it in a new tab', () => {
  const data = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]).toString('base64')
  const html = panel({
    state: 'image',
    path: '/repo/src/shot.png',
    data,
    mimeType: 'image/png',
    size: 493_568,
  })
  expect(html).toContain(`src="data:image/png;base64,${data}"`)
  expect(html).toContain('/repo/src/shot.png')
  expect(html).toContain('482.0 KB')
  expect(html).toContain('aria-label="Open the image in a new tab"')
  expect(html).toContain('Open the image in a new tab')
  expect(html).not.toContain('Not a text file')
  expect(html).not.toContain('<pre')
  expect(html).not.toContain('Copy the file')
})

it('says an image above the cap is too large, without drawing it or a new-tab control', () => {
  const html = panel({
    state: 'image-large',
    path: '/repo/src/full.png',
    size: 33_554_433,
  })
  expect(html).toContain('Image larger than 32 MB')
  expect(html).toContain('/repo/src/full.png')
  expect(html).toContain('32.0 MB')
  expect(html).not.toContain('<img')
  expect(html).not.toContain('Open the image in a new tab')
  expect(html).not.toContain('Not a text file')
})

it('names the full size of a text it cut, and copies only what it shows', () => {
  const html = panel({ state: 'cut', path: '/repo/src/a.ts', text: 'one\n', size: 4_832_870 })
  expect(html).toContain('Showing the first 256 KB of 4.6 MB')
  // The count continues past the cut, and the copy control names what it copies: the preview, not the whole file.
  expect(html).toContain('>1 line+<')
  expect(html).toContain('aria-label="Copy the preview"')
  expect(html).toContain('Copy the 256 KB the preview shows')
  expect(html).not.toContain('Copy the whole file')
})
