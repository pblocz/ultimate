/**
 * The status line's project-setup reminder, which the Extensions section owns: when it shows, and what its click
 * opens.
 */
import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  project: { config: true, decision: null } as
    | { config: boolean; decision: boolean | null }
    | undefined,
  /** Every element the last render created, so a test can reach the control it clicks. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  /** The durable open set a command writes. */
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
}))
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
vi.mock('@/sdk', () => ({
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  provide: () => ({}),
  useSystem: () => (state.project ? { project: state.project } : undefined),
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
}))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('../../panel.tsx', () => ({ ExtensionsSection: () => null }))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

async function statusLine(project: { config: boolean; decision: boolean | null }) {
  state.project = project
  state.records.length = 0
  state.surfaces.length = 0
  const facet = (await import('../../web.tsx')).default as unknown as {
    slots: {
      'statusline.right': { id?: string; component: ComponentType; phone?: boolean }[]
    }
  }
  return facet.slots['statusline.right']
    .map(({ component }) => renderToStaticMarkup(createElement(component)))
    .join('')
}
const reminder = () => state.records.find((item) => item.type === 'button')

it('keeps the undecided project reminder until the project is decided', async () => {
  // A project with its own `.ultimate/` and no decision.
  expect(await statusLine({ config: true, decision: null })).toContain('project setup')
  const facet = (await import('../../web.tsx')).default as unknown as {
    slots: { 'statusline.right': { id?: string; phone?: boolean }[] }
  }
  expect(facet.slots['statusline.right']).toMatchObject([
    { id: 'extensions.undecided', phone: true },
  ])
  // Decided either way: the Extensions section no longer needs the reminder.
  expect(await statusLine({ config: true, decision: true })).toBe('')
  expect(await statusLine({ config: true, decision: false })).toBe('')
  // No `.ultimate/` of its own: nothing to decide.
  expect(await statusLine({ config: false, decision: null })).toBe('')
})

it('shows no reminder before system info arrives', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as {
    slots: { 'statusline.right': { component: ComponentType }[] }
  }
  const system = state.project
  state.project = undefined as never
  try {
    expect(
      facet.slots['statusline.right']
        .map(({ component }) => renderToStaticMarkup(createElement(component)))
        .join(''),
    ).toBe('')
  } finally {
    state.project = system
  }
})

it('opens the Settings page at the Extensions section when the reminder is clicked', async () => {
  await statusLine({ config: true, decision: null })
  expect(reminder()!.props).toMatchObject({
    type: 'button',
    title: "Decide on this project's setup.",
  })
  ;(reminder()!.props.onClick as () => void)()
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get('ext.settings.open')).toEqual(['extensions'])
})
