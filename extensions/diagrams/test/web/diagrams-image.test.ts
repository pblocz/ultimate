import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  defineWebExtension: (facet: unknown) => facet,
  // The real one (web/src/sdk/format.ts) reads an error's message the same way.
  errorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
  useAction: () => ({ data: undefined }),
  useStore: () => 'dark',
  useSystem: () => undefined,
}))

const initialized: Record<string, unknown>[] = []

// A renderer that draws every diagram, the way mermaid answers with the SVG of a flowchart.
vi.mock('mermaid', () => ({
  default: {
    initialize: (config: Record<string, unknown>) => {
      initialized.push(config)
    },
    render: async (id: string) => ({ svg: `<svg id="${id}" viewBox="0 0 10 10"></svg>` }),
    mermaidAPI: {
      defaultConfig: {
        theme: 'default',
        flowchart: { useMaxWidth: true },
        sequence: { useMaxWidth: true },
      },
    },
  },
}))

const { drawingOf, mermaidBlock } = await import('../../web.tsx')

const flowchart = 'flowchart LR\n  Start --> Done'

it('shows the image in place of the art, inside the block frame', async () => {
  const drawing = await drawingOf(flowchart, 'dark')
  expect(drawing).toEqual({ image: '<svg id="ultimate-mermaid-1" viewBox="0 0 10 10"></svg>' })
  const html = renderToStaticMarkup(
    mermaidBlock({
      art: '│ Start ├───▶│ Done │',
      core: h('code', null, 'Highlighted source'),
      drawing,
      incomplete: false,
      mode: 'image',
    }),
  )
  expect(html).toBe(
    '<div class="w-full overflow-x-auto rounded-md border bg-terminal p-3"><svg id="ultimate-mermaid-1" viewBox="0 0 10 10"></svg></div>',
  )
})

it('draws in the palette of the theme, on no background, in the app font, at the natural width', async () => {
  await drawingOf(flowchart, 'dark')
  expect(initialized.at(-1)).toMatchObject({
    theme: 'dark',
    themeVariables: { background: 'transparent', fontFamily: 'var(--font-sans)' },
    // Every diagram type that mermaid scales to the block keeps its own size, so a wide diagram scrolls instead.
    flowchart: { useMaxWidth: false },
    sequence: { useMaxWidth: false },
  })
  await drawingOf(flowchart, 'light')
  expect(initialized.at(-1)).toMatchObject({ theme: 'default' })
})
