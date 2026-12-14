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
    return { data: undefined, error: undefined, loading: true }
  },
  useCopy: () => ({ copied: false, copy: () => {} }),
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
})

const render = () => {
  state.records.length = 0
  state.hooks.index = 0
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
  expect(state.asked).toEqual([])
  ;(control!.props.onClick as () => void)()
  renderCode('/repo/src/a.ts')
  expect(state.asked).toEqual([{ path: '/repo/src/a.ts' }])

  // A span that does not name a file keeps the code another renderer made.
  renderCode('application/json')
  expect(state.records.some((item) => item.props['data-file-path'])).toBe(false)
  expect(state.asked).toEqual([])
})
