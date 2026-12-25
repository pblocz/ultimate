import { createElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { isFilePath } from '../../path.ts'
import type { FileRead } from '../../refs.ts'

const HANDLE = 'a'.repeat(32)
const INLINE = `/api/files/${HANDLE}`
const DOWNLOAD = `${INLINE}?download=1`

/** The opening tag of the element with `aria-label` `label`, from its `<` to its `>`. */
function controlTag(html: string, label: string) {
  const at = html.indexOf(`aria-label="${label}"`)
  if (at < 0) return undefined
  return html.slice(html.lastIndexOf('<', at), html.indexOf('>', at) + 1)
}

/** The opening tag of the link whose text is `text`. */
function linkTag(html: string, text: string) {
  const at = html.indexOf(text)
  if (at < 0) return undefined
  const start = html.lastIndexOf('<a ', at)
  return html.slice(start, html.indexOf('>', start) + 1)
}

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

it('shows a file with line numbers, its path, its line count, its size, a copy and a download control', () => {
  const html = panel({
    state: 'text',
    path: '/repo/src/a.ts',
    text: 'one\ntwo\nthree\n',
    size: 1536,
    handle: HANDLE,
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
  // The header download control points at the attachment form of the handle URL.
  const download = controlTag(html, 'Download the file')
  expect(download).toContain(`href="${DOWNLOAD}"`)
  expect(download).toContain('download')
  // A text within the cap shows no cut note.
  expect(html).not.toContain('Showing the first 256 KB')
})

it('counts the lines of a file: one line is a line, and an empty file has none', () => {
  expect(
    panel({ state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4, handle: HANDLE }),
  ).toContain('>1 line<')
  // A last line without its newline still counts.
  expect(
    panel({ state: 'text', path: '/repo/src/a.ts', text: 'one\ntwo', size: 7, handle: HANDLE }),
  ).toContain('>2 lines<')
  expect(
    panel({ state: 'text', path: '/repo/src/a.ts', text: '', size: 0, handle: HANDLE }),
  ).toContain('>0 lines<')
})

it('shows the failure instead of the text a read returned before it failed', () => {
  state.read = { state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4, handle: HANDLE }
  state.error = new Error('the file went away')
  const html = renderToStaticMarkup(
    createElement(PreviewPanel, { onClose: () => {}, path: '/repo/src/a.ts' }),
  )
  expect(html).toContain('Could not read /repo/src/a.ts · the file went away')
  expect(html).not.toContain('aria-label="Copy the file"')
  expect(html).not.toContain('aria-label="Download the file"')
  expect(html).not.toContain('1 line')
  state.error = undefined
})

it('shows one line instead of content when the read has no file, and the protected line with no download control', () => {
  const missing = panel({ state: 'missing', path: '/repo/src/a.ts' })
  expect(missing).toContain('No file at /repo/src/a.ts')
  // A file that is not there has no size, no line count and nothing to copy or download.
  expect(missing).not.toMatch(/NaN|\d+(?:\.\d+)? (?:B|KB|MB|GB)/)
  expect(missing).not.toContain('Copy the file')
  expect(missing).not.toContain('Download the file')

  const protectedRead = panel({ state: 'protected', path: '/repo/src/.env' })
  expect(protectedRead).toContain('This file is protected')
  expect(protectedRead).not.toMatch(/NaN|\d+(?:\.\d+)? (?:B|KB|MB|GB)/)
  expect(protectedRead).not.toContain('Copy the file')
  expect(protectedRead).not.toContain('Download the file')
  expect(protectedRead).not.toContain('<pre')
  expect(protectedRead).not.toContain('<img')
  expect(protectedRead).not.toContain('<video')
  expect(protectedRead).not.toContain('data-ui="file-download"')
})

it('draws a PDF as the download panel and not Not a text file', () => {
  const html = panel({
    state: 'binary',
    path: '/repo/src/report.pdf',
    handle: HANDLE,
    name: 'report.pdf',
    size: 2_516_582,
    mimeType: 'application/pdf',
  })
  expect(html).toContain('data-ui="file-download"')
  expect(html).toContain('report.pdf')
  expect(html).toContain('PDF document · 2.4 MB')
  expect(html).toContain('Download report.pdf')
  expect(linkTag(html, 'Download report.pdf')).toContain(`href="${DOWNLOAD}"`)
  expect(linkTag(html, 'Download report.pdf')).toContain('download')
  expect(html).not.toContain('Not a text file')
  expect(html).not.toContain('Copy the file')
  expect(controlTag(html, 'Download the file')).toContain(`href="${DOWNLOAD}"`)
})

it('names the path the card draws while it reads the path the tool call holds', () => {
  state.read = { state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4, handle: HANDLE }
  const html = renderToStaticMarkup(
    createElement(PreviewPanel, { onClose: () => {}, path: '/repo/src/a.ts', shown: 'src/a.ts' }),
  )
  expect(html).toContain('>src/a.ts<')
  expect(html).not.toContain('>/repo/src/a.ts<')
})

it('draws an image from the inline URL, with a new-tab link and a download control, and no data URL', () => {
  const html = panel({
    state: 'binary',
    path: '/repo/src/shot.png',
    handle: HANDLE,
    name: 'shot.png',
    mimeType: 'image/png',
    size: 493_568,
  })
  expect(html).toContain(`src="${INLINE}"`)
  expect(html).not.toContain('data:')
  expect(html).toContain('/repo/src/shot.png')
  expect(html).toContain('482.0 KB')
  const open = controlTag(html, 'Open the image in a new tab')
  expect(open, 'new-tab link').toBeDefined()
  expect(open).toContain(`href="${INLINE}"`)
  expect(open).toContain('target="_blank"')
  expect(open).toContain('rel="noopener"')
  const download = controlTag(html, 'Download the file')
  expect(download, 'download control').toBeDefined()
  expect(download).toContain(`href="${DOWNLOAD}"`)
  expect(download).toContain('download')
  expect(html).not.toContain('Not a text file')
  expect(html).not.toContain('<pre')
  expect(html).not.toContain('Copy the file')
})

it('draws a video from the inline URL with controls and the download control', () => {
  const html = panel({
    state: 'binary',
    path: '/repo/src/clip.mp4',
    handle: HANDLE,
    name: 'clip.mp4',
    mimeType: 'video/mp4',
    size: 19_294_618,
  })
  expect(html).toContain('<video')
  expect(html).toContain('controls')
  expect(html).toContain(`src="${INLINE}"`)
  expect(html).toContain('18.4 MB')
  expect(controlTag(html, 'Download the file')).toContain(`href="${DOWNLOAD}"`)
  expect(controlTag(html, 'Open the image in a new tab')).toBeUndefined()
  expect(html).not.toContain('data-ui="file-download"')
  expect(html).not.toContain('Download clip.mp4')
})

it('names the full size of a text it cut, and copies only what it shows', () => {
  const html = panel({
    state: 'cut',
    path: '/repo/src/a.ts',
    text: 'one\n',
    size: 4_832_870,
    handle: HANDLE,
  })
  expect(html).toContain('Showing the first 256 KB of 4.6 MB')
  // The count continues past the cut, and the copy control names what it copies: the preview, not the whole file.
  expect(html).toContain('>1 line+<')
  expect(html).toContain('aria-label="Copy the preview"')
  expect(html).toContain('Copy the 256 KB the preview shows')
  expect(html).not.toContain('Copy the whole file')
  expect(controlTag(html, 'Download the file')).toContain(`href="${DOWNLOAD}"`)
})
