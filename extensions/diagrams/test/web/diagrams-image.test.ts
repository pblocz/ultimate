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

const { drawingOf, mermaidBlock, pageOf, pictureBlock } = await import('../../web.tsx')
type PictureProps = import('../../web.tsx').PictureProps

const flowchart = 'flowchart LR\n  Start --> Done'
const image = '<svg width="600" height="300" viewBox="0 0 600 300"></svg>'
const noop = () => {}

/** The block of one drawing, as the renderer draws it. */
const picture = (props: Partial<PictureProps>) =>
  renderToStaticMarkup(
    pictureBlock({ image, wide: false, fitted: true, onToggle: noop, onOpen: noop, ...props }),
  )

it('shows the image in place of the art, fitted to the block, inside the block frame', async () => {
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
  expect(html).toContain(
    '<div class="w-full overflow-x-auto rounded-md border bg-terminal p-3 [&amp;&gt;svg]:h-auto [&amp;&gt;svg]:max-w-full"><svg id="ultimate-mermaid-1" viewBox="0 0 10 10"></svg></div>',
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

it("offers the fit control for a drawing wider than the block, and keeps it at the drawing's own size", () => {
  expect(picture({})).not.toContain('Show the diagram at its own size')
  expect(picture({ wide: true })).toContain('aria-label="Show the diagram at its own size"')
  // Once the drawing shows at its own size, the same control fits it again, even if the block grew since.
  expect(picture({ wide: true, fitted: false })).toContain(
    'aria-label="Fit the diagram to the block"',
  )
  expect(picture({ fitted: false })).toContain('aria-label="Fit the diagram to the block"')
})

it('shows the open button on every drawing, whatever its size and mode', () => {
  for (const wide of [false, true])
    for (const fitted of [false, true])
      expect(picture({ wide, fitted })).toContain('aria-label="Open the diagram in a new tab"')
})

it('keeps the drawing at its own size, with a sideways scroll, when it is not fitted', () => {
  expect(picture({ wide: true })).toContain('[&amp;&gt;svg]:max-w-full')
  expect(picture({ wide: true, fitted: false })).not.toContain('max-w-full')
  expect(picture({ wide: true, fitted: false })).toContain('overflow-x-auto')
})

it("sizes the block's own drawing, and no icon a diagram embeds", () => {
  for (const fitted of [true, false]) {
    const html = picture({ wide: true, fitted, natural: 700 })
    const frame = /class="(w-full[^"]*)"/.exec(html)?.[1] ?? ''
    expect(frame).toContain('&gt;svg')
    expect(frame).not.toContain('_svg')
  }
})

it('builds the page the open button shows: the drawing, the block colour, the app font and its faces', () => {
  const faces =
    '@font-face { font-family: "Inter Variable"; src: url("http://host/assets/inter.woff2"); }'
  const page = pageOf(image, 'oklch(0.155 0.003 270)', "'Inter Variable', Inter, sans-serif", faces)
  expect(page).toContain(`<body>${image}</body>`)
  expect(page).toContain('background: oklch(0.155 0.003 270)')
  // The drawing asks for `var(--font-sans)`, which a document of its own does not define.
  expect(page).toContain("--font-sans: 'Inter Variable', Inter, sans-serif;")
  // The face itself, because a page of its own loads none of the app's.
  expect(page).toContain(faces)
  expect(page).toContain("content=\"script-src 'none'; object-src 'none'; base-uri 'none'\"")
  expect(page).toContain('body > svg { height: auto; max-width: 100%; }')
})

it('states the width a diagram mermaid fits to the page asks for, when it shows at its own size', () => {
  const own = renderToStaticMarkup(
    pictureBlock({
      image: '<svg width="100%" style="max-width: 700px;"></svg>',
      natural: 700,
      wide: true,
      fitted: false,
      onToggle: noop,
      onOpen: noop,
    }),
  )
  // Its `width="100%"` says nothing about the size it wants, so the frame states it for the drawing.
  expect(own).toContain('style="--diagram-width:700px"')
  expect(own).toContain('[&amp;&gt;svg]:w-[var(--diagram-width)]')
  expect(picture({ wide: true })).not.toContain('--diagram-width')
  expect(picture({ wide: true })).not.toContain('w-[var(--diagram-width)]')
})
