/** The project memory button of the sidebar title row: its count, its current-page mark and opening Memory. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  shown: [] as string[],
  surface: 'agent',
  memories: {} as Record<string, unknown> | undefined,
  buttons: [] as Record<string, unknown>[],
}))

vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const jsx = real.jsx as unknown as (...args: unknown[]) => unknown
  const jsxs = real.jsxs as unknown as (...args: unknown[]) => unknown
  const record = (type: unknown, props: unknown) => {
    if (type === 'button' && props && typeof props === 'object' && 'data-project-memory' in props)
      state.buttons.push(props)
  }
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
  const jsxDEV = real.jsxDEV as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key: unknown, dev: unknown, ...rest: unknown[]) => {
      if (type === 'button' && props && typeof props === 'object' && 'data-project-memory' in props)
        state.buttons.push(props)
      return jsxDEV(type, props, key, dev, ...rest)
    },
  }
})
vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'lineage.memory' && state.memories !== undefined
      ? { memories: state.memories }
      : undefined,
  useUiState: (_key: string, initial: unknown) => [initial, () => {}],
  useUltimate: () => ({
    surface: state.surface,
    showSurface: (surface: string) => state.shown.push(surface),
  }),
}))

import { MemoryButton } from '../../button.tsx'

beforeEach(() => {
  state.shown = []
  state.surface = 'agent'
  state.memories = {}
  state.buttons = []
})

it('shows the project memory count and opens the Memory surface on click', () => {
  state.memories = {
    one: { kind: 'fact', line: 'One', body: 'One', updated: 1 },
    two: { kind: 'decision', line: 'Two', body: 'Two', updated: 2 },
  }
  const html = renderToStaticMarkup(h(MemoryButton))
  expect(html).toContain('aria-label="Open the project memory, 2 memories"')
  expect(html).toContain('data-project-memory="1"')
  expect(html).toContain('>2</button>')
  expect(html).toContain('flex h-6 shrink-0')
  expect(html).toContain('hover:bg-sidebar-accent/50')
  expect(html).not.toContain('aria-current="page"')
  expect(html).not.toContain('ring-ring bg-sidebar-accent')
  expect(state.buttons.at(-1)?.onClick).toBeTypeOf('function')
  ;(state.buttons.at(-1)!.onClick as () => void)()
  expect(state.shown).toEqual(['memory'])

  // A missing memory document shows a count of zero.
  state.memories = undefined
  const empty = renderToStaticMarkup(h(MemoryButton))
  expect(empty).toContain('aria-label="Open the project memory, 0 memories"')
  expect(empty).toContain('>0</button>')
})

it('marks the button as the current page while the Memory surface shows', () => {
  state.surface = 'memory'
  const html = renderToStaticMarkup(h(MemoryButton))
  expect(html).toContain('aria-current="page"')
  expect(html).toContain(
    'bg-sidebar-accent text-foreground hover:bg-sidebar-accent hover:text-foreground',
  )
})
