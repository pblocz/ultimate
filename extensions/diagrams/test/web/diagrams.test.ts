import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import diagrams from '../../web.tsx'

vi.mock('@/sdk', () => ({ defineWebExtension: (facet: unknown) => facet }))

const flowchart = 'flowchart LR\n  Start --> Done'
const core = h('code', null, 'Highlighted source')

function render(code: string, incomplete = false) {
  return renderToStaticMarkup(
    h(diagrams.codeBlocks!.mermaid, { code, incomplete, language: 'mermaid', core }),
  )
}

it('draws a complete Mermaid flowchart as Unicode text', () => {
  const html = render(flowchart)
  expect(html).toContain('│ Start ├───▶│ Done │')
  expect(html).not.toContain('Highlighted source')
})

it('keeps the source while a Mermaid fence is still streaming', () => {
  expect(render(flowchart, true)).toBe('<code>Highlighted source</code>')
})

it('keeps the source when the diagram cannot be drawn', () => {
  expect(render('not a diagram')).toBe('<code>Highlighted source</code>')
})
