import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ToolImage } from '../../web/src/components/ai/tool.tsx'
import { ImagePreviews } from '../../web/src/components/image-paste.tsx'

const png = {
  data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wH/9s0AAAAASUVORK5CYII=',
  mimeType: 'image/png',
}

const source = (image: { data: string; mimeType: string }) => `data:${image.mimeType};base64,${image.data}`

/** The markup of the `tag` element that holds `at`, from its opening tag to its close. */
function element(html: string, at: number, tag: string): string {
  return html.slice(html.lastIndexOf(`<${tag}`, at), html.indexOf(`</${tag}>`, at))
}

const render = (image: { data: string; mimeType: string }) =>
  renderToStaticMarkup(createElement(ToolImage, { image }))

/** The control that opens the image in a new tab, or `undefined` where the image shows none. */
function openControl(html: string): string | undefined {
  const at = html.indexOf('aria-label="Open the image in a new tab"')
  return at < 0 ? undefined : element(html, at, 'button')
}

it('puts a control that opens the image in a new tab beside the thumbnail of the same image', () => {
  const html = render(png)
  // The control and the thumbnail share one wrapper, which places the control (`relative`) and reveals it on hover
  // (`group/image`, the group the control's own reveal rule names).
  const wrapper = html.slice(0, html.indexOf('>') + 1)
  expect(wrapper).toContain('group/image')
  expect(wrapper).toContain('relative')
  expect(html).toContain(`src="${source(png)}"`)
  expect(openControl(html)).toContain('Open the image in a new tab')
})

it('shows the control only for the four image types the app accepts', () => {
  for (const mimeType of ['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
    expect(openControl(render({ ...png, mimeType }))).toBeDefined()
  // A type that can run script stays plain: a blob URL carries the app's origin.
  expect(openControl(render({ ...png, mimeType: 'image/svg+xml' }))).toBeUndefined()
})

it('keeps the thumbnail itself as the dialog trigger, carrying the same image', () => {
  const html = render(png)
  const trigger = element(html, html.indexOf('data-slot="dialog-trigger"'), 'button')
  expect(trigger).toContain('cursor-zoom-in')
  expect(trigger).toContain(`src="${source(png)}"`)
})

it('keeps the composer’s draft thumbnail as it was, with no control over the image', () => {
  const html = renderToStaticMarkup(
    createElement(ImagePreviews, { disabled: false, images: [png], remove: () => {} }),
  )
  expect(html).toContain(`src="${source(png)}"`)
  expect(html).toContain('aria-label="Remove image 1"')
  expect(openControl(html)).toBeUndefined()
})
