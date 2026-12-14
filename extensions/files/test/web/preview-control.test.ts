/**
 * Replay a card's path control without a DOM: record the controls each render makes, press the path's, render again,
 * and check the path the preview asked the read for.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

type Element = { type: unknown; props: Record<string, unknown> }
const state = vi.hoisted(() => ({
  records: [] as Element[],
  hooks: { index: 0, values: new Map<number, unknown>() },
  asked: [] as { path?: string }[],
  copied: [] as string[],
  read: undefined as { state: 'text'; path: string; text: string; size: number } | undefined,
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
// State survives the renders, so pressing a control shows what the next render draws.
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
vi.mock('@/sdk', async () => ({
  cn: (await import('cn')).cn,
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (extension: unknown) => extension,
  errorMessage: (await import('@/sdk/format.ts')).errorMessage,
  formatBytes: (await import('@/sdk/format.ts')).formatBytes,
  useAction: (_ref: unknown, args: { path: string }) => {
    state.asked.push(args)
    return { data: state.read, error: undefined, loading: state.read === undefined }
  },
  useCopy: () => ({
    copied: false,
    copy: (text: string) => {
      state.copied.push(text)
    },
  }),
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: unknown; open: boolean }) => (open ? children : null),
  DialogContent: ({ children }: { children: unknown }) => children,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))

const { PathControl, PathInlineCode } = await import('../../preview.tsx')

beforeEach(() => {
  state.hooks.values.clear()
  state.hooks.index = 0
  state.records.length = 0
  state.asked = []
  state.copied = []
  state.read = undefined
})

const render = () => {
  state.records.length = 0
  state.hooks.index = 0
  state.asked = []
  renderToStaticMarkup(h(PathControl, { label: 'a.ts', path: '/repo/src/a.ts' }))
}

it('opens the preview of the real path, not of the shortened label', () => {
  render()
  // The control names the real path, and draws the label the card shortened it to.
  const control = state.records.find((item) => item.props.title === 'Preview /repo/src/a.ts')
  expect(control, 'control for /repo/src/a.ts').toBeDefined()
  const label = state.records.find((item) => item.type === 'span' && item.props.children === 'a.ts')
  expect(label, 'shortened label').toBeDefined()
  // Before the click nothing is open, so nothing has asked for a file.
  expect(state.asked).toEqual([])

  ;(control!.props.onClick as () => void)()
  render()

  // The dialog reads the path the tool call holds, never the shortened label.
  expect(state.asked).toEqual([{ path: '/repo/src/a.ts' }])
})

it('closes the preview again from its own close control and its dialog', () => {
  render()
  const control = state.records.find((item) => item.props.title === 'Preview /repo/src/a.ts')
  ;(control!.props.onClick as () => void)()
  render()
  expect(state.asked).toHaveLength(1)

  // The close control of the dialog asks the control to close it.
  const close = state.records.find((item) => item.props['aria-label'] === 'Close the preview')
  expect(close, 'close control').toBeDefined()
  ;(close!.props.onClick as () => void)()
  render()
  expect(state.asked).toEqual([])

  // So does the dialog itself, as Escape and a click outside it do.
  ;(
    state.records.find((item) => item.props.title === 'Preview /repo/src/a.ts')!.props
      .onClick as () => void
  )()
  render()
  expect(state.asked).toHaveLength(1)
  const dialog = state.records.find((item) => item.props.open === true)
  expect(dialog, 'open dialog').toBeDefined()
  ;(dialog!.props.onOpenChange as (open: boolean) => void)(false)
  render()
  expect(state.asked).toEqual([])

  // Opening keeps it open, and the copy control hands over the text the dialog shows.
  state.read = { state: 'text', path: '/repo/src/a.ts', text: 'one\n', size: 4 }
  ;(
    state.records.find((item) => item.props.title === 'Preview /repo/src/a.ts')!.props
      .onClick as () => void
  )()
  render()
  const dialogOpen = state.records.find((item) => item.props.open === true)
  ;(dialogOpen!.props.onOpenChange as (open: boolean) => void)(true)
  render()
  const copy = state.records.find((item) => item.props['aria-label'] === 'Copy the file')
  expect(copy, 'copy control').toBeDefined()
  ;(copy!.props.onClick as () => void)()
  expect(state.copied).toEqual(['one\n'])
})

it('opens the preview of the path a code span names, and leaves an unrelated span its code', () => {
  const renderCode = (code: string) => {
    state.records.length = 0
    state.hooks.index = 0
    state.asked = []
    renderToStaticMarkup(h(PathInlineCode, { code, core: h('code', null, code) }))
  }
  renderCode('/repo/src/a.ts')
  const control = state.records.find((item) => item.props['data-file-path'] === '/repo/src/a.ts')
  expect(control, 'control for /repo/src/a.ts').toBeDefined()
  expect(control!.props.title).toBe('Preview /repo/src/a.ts')
  expect(state.asked).toEqual([])
  ;(control!.props.onClick as () => void)()
  renderCode('/repo/src/a.ts')
  expect(state.asked).toEqual([{ path: '/repo/src/a.ts' }])

  // Its own close control closes it again.
  const close = state.records.find((item) => item.props['aria-label'] === 'Close the preview')
  expect(close, 'close control of the span').toBeDefined()
  ;(close!.props.onClick as () => void)()
  renderCode('/repo/src/a.ts')
  expect(state.asked).toEqual([])

  // A span that does not name a file keeps the code another renderer made.
  renderCode('application/json')
  expect(state.records.some((item) => item.props['data-file-path'])).toBe(false)
  expect(state.asked).toEqual([])
})
