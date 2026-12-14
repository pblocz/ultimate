import { createElement, isValidElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { ToolImage } from '../../web/src/components/ai/tool.tsx'
import { ImagePreviews } from '../../web/src/components/image-paste.tsx'

const png = {
  data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wH/9s0AAAAASUVORK5CYII=',
  mimeType: 'image/png',
}

const source = (image: { data: string; mimeType: string }) =>
  `data:${image.mimeType};base64,${image.data}`

/** The markup of the `tag` element that holds `at`, from its opening tag to its close. */
function element(html: string, at: number, tag: string): string {
  return html.slice(html.lastIndexOf(`<${tag}`, at), html.indexOf(`</${tag}>`, at))
}

/** The classes of the element that holds the control, which decides when the control shows. */
function controlHolder(html: string): string {
  const at = html.indexOf('group-hover/image')
  const start = html.lastIndexOf('class="', at) + 'class="'.length
  return html.slice(start, html.indexOf('"', start))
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
  expect(html).toContain(`src="${source(png)}"`)
  // The control names the tab it opens.
  expect(html).toContain('aria-label="Open the image in a new tab"')
  // One wrapper holds the thumbnail and its control, so the control sits on the image. It places the control
  // (`relative`) and reveals it on hover (`group/image`, the group the control's own rule names).
  expect(html.startsWith('<div')).toBe(true)
  expect(html.endsWith('</div>')).toBe(true)
  const trigger = element(html, html.indexOf('data-slot="dialog-trigger"'), 'button')
  // A button cannot hold another button: the control is a sibling of the thumbnail, never inside it.
  expect(trigger).not.toContain('Open the image in a new tab')
  const wrapper = html.slice(0, html.indexOf('>') + 1)
  expect(wrapper).toContain('group/image')
  expect(wrapper).toContain('relative')
  // A frame too small for the control would put it over a neighbouring image, and a frame stretched by a row would
  // move the control off its own image's corner.
  expect(wrapper).toContain('self-start')
  expect(wrapper).toContain('min-w-10')
  expect(wrapper).toContain('min-h-10')
})

it('shows the control only for the four image types the app accepts', () => {
  for (const mimeType of ['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
    expect(openControl(render({ ...png, mimeType }))).toBeDefined()
  // A type that can run script stays plain: a blob URL carries the app's origin.
  expect(openControl(render({ ...png, mimeType: 'image/svg+xml' }))).toBeUndefined()
})

it('shows the control on hover and on focus, at phone width and on a touch screen', () => {
  const classes = controlHolder(render(png))
  expect(classes).toContain('opacity-0')
  expect(classes).toContain('group-hover/image:opacity-100')
  expect(classes).toContain('focus-within:opacity-100')
  expect(classes).toContain('max-sm:opacity-100')
  expect(classes).toContain('pointer-coarse:opacity-100')
  // A patch of the terminal colour behind the icon: an image can be any colour.
  expect(classes).toContain('bg-terminal')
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

/**
 * The elements `ToolImage` returns, for calling the handlers on them. `ToolImage` holds no hook of its own, so it runs
 * as a plain function here; a hook added to it makes this fail on the invalid hook call instead of passing silently.
 */
const treeOf = (image: { data: string; mimeType: string }) => ToolImage({ image })

/** The element in `node` whose label is `label`. */
function findByLabel(
  node: ReactNode,
  label: string,
): ReactElement<{ onClick?: () => void }> | undefined {
  if (Array.isArray(node)) return node.map((child) => findByLabel(child, label)).find(Boolean)
  if (!isValidElement<{ children?: ReactNode; 'aria-label'?: string }>(node)) return undefined
  if (node.props['aria-label'] === label) return node as ReactElement<{ onClick?: () => void }>
  return findByLabel(node.props.children, label)
}

it('opens the image from the control in a new tab, as a blob of its own type and bytes', async () => {
  const jpeg = { data: '/9j/4AAQSkZJRg==', mimeType: 'image/jpeg' }
  const opened: { url: string; target?: string; features?: string }[] = []
  let created = 0
  let made = ''
  let blob: Blob | undefined
  // The browser's own `createObjectURL` answers, so the URL the tab gets is a real one and a non-Blob argument throws.
  const create = URL.createObjectURL.bind(URL)
  const spy = vi.spyOn(URL, 'createObjectURL').mockImplementation((value) => {
    created++
    blob = value as Blob
    made = create(value)
    return made
  })
  vi.stubGlobal('window', {
    open: (url: string, target?: string, features?: string) => {
      opened.push({ url, target, features })
    },
  })
  try {
    findByLabel(treeOf(jpeg), 'Open the image in a new tab')?.props.onClick?.()
  } finally {
    spy.mockRestore()
    vi.unstubAllGlobals()
  }
  expect(created).toBe(1)
  expect(opened).toHaveLength(1)
  // The tab gets the URL made for this image's blob, not another one.
  expect(made).toMatch(/^blob:/)
  expect(opened[0].url).toBe(made)
  expect(opened[0].target).toBe('_blank')
  expect(opened[0].features).toContain('noopener')
  expect(blob?.type).toBe('image/jpeg')
  expect(new Uint8Array((await blob?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(
    Uint8Array.from(atob(jpeg.data), (char) => char.charCodeAt(0)),
  )
})
