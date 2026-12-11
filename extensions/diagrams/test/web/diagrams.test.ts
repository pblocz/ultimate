import { render as artOf } from 'lovely-mermaid'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { MermaidBlockProps } from '../../web.tsx'

vi.mock('@/sdk', () => ({
  defineWebExtension: (facet: unknown) => facet,
  // The real one (web/src/sdk/format.ts) reads an error's message the same way.
  errorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
  useAction: () => ({ data: undefined }),
  useStore: () => 'dark',
  useSystem: () => undefined,
}))

// A renderer that refuses the diagram, the way mermaid rejects one it cannot parse.
vi.mock('mermaid', () => ({
  default: {
    initialize: () => {},
    render: () =>
      Promise.reject(new Error('Parse error on line 1:\n... A -->\n----------^\nExpecting')),
    mermaidAPI: { defaultConfig: { flowchart: { useMaxWidth: true } } },
  },
}))

const { drawingOf, mermaidBlock } = await import('../../web.tsx')

const flowchart = 'flowchart LR\n  Start --> Done'
const art = artOf(flowchart)!.plain.join('\n')
const core = h('code', null, 'Highlighted source')

const block = (props: Partial<MermaidBlockProps>) => {
  const all: MermaidBlockProps = { art, core, incomplete: false, mode: 'image', ...props }
  return renderToStaticMarkup(mermaidBlock(all))
}

it('draws the art while the image is not ready', () => {
  const html = block({ drawing: undefined })
  expect(html).toContain('│ Start ├───▶│ Done │')
  expect(html).not.toContain('Highlighted source')
})

it('draws the art and no image in the text mode, whatever the image', () => {
  const html = block({ mode: 'text', drawing: { image: '<svg id="drawn" />' } })
  expect(html).toContain('│ Start ├───▶│ Done │')
  expect(html).not.toContain('<svg')
})

it('keeps the art and names why mermaid did not draw the image', async () => {
  const drawing = await drawingOf(flowchart, 'dark')
  const html = block({ drawing })
  expect(html).toContain('│ Start ├───▶│ Done │')
  expect(html).toContain(
    'Could not draw the diagram as an image: Parse error on line 1: ... A --&gt; ----------^ Expecting',
  )
})

it('keeps the source while a Mermaid fence is still streaming, and names no reason', () => {
  expect(block({ incomplete: true, art: undefined, drawing: undefined })).toBe(
    '<code>Highlighted source</code>',
  )
})

it('shows no control while a fence streams, in the text mode, or without a drawing', async () => {
  const failed = await drawingOf('not a diagram', 'dark')
  for (const html of [
    block({ incomplete: true }),
    block({ mode: 'text' }),
    block({ drawing: undefined }),
    block({ drawing: failed }),
    block({ drawing: failed, art: undefined }),
    block({ drawing: failed, mode: 'text' }),
  ])
    expect(html).not.toContain('<button')
})

it('keeps the source when no drawing can draw the diagram, and names the last reason', async () => {
  const drawing = await drawingOf('not a diagram', 'dark')
  expect(block({ art: undefined, drawing })).toContain(
    'Could not draw the diagram as an image: Parse error on line 1',
  )
  expect(block({ art: undefined, drawing, mode: 'text' })).toContain(
    '<code>Highlighted source</code><p class="mt-2 line-clamp-2 text-xs break-words text-destructive"',
  )
  expect(block({ art: undefined, drawing, mode: 'text' })).toContain(
    'Could not draw the diagram as text.',
  )
})
