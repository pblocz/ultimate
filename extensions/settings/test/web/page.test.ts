/**
 * The Settings page as the browser draws it: the rows of the sections other extensions supply, in the scope's order,
 * the open set it keeps in durable UI state, and the row a command asks it to scroll to.
 *
 * The suite has no DOM. It renders the page to a string and drives it as a browser would: every element a click could
 * reach is recorded as it is created, so its handler can be called, and the open set is the page's own `uiState`.
 */
import { createElement as h } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import { defineWebExtension, provide } from '@/sdk/types.ts'
import { OPEN_KEY, openSettings, openedBy, sectionRequest, SettingsSection } from '../../ui.tsx'
import type { Section } from '../../ui.tsx'

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  /** Durable UI state, as the shell keeps it: the open rows outlive a render. */
  ui: new Map<string, unknown>(),
  listeners: new Set<() => void>(),
  /** The installed facets, which are what provide the sections. */
  facets: [] as unknown[],
}))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // A server render takes the value as it stands; the subscription is the page's own store.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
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
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => {
      state.ui.set(key, value)
      for (const listener of state.listeners) listener()
    },
    subscribe: (listener: () => void) => {
      state.listeners.add(listener)
      return () => void state.listeners.delete(listener)
    },
  },
}))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useExtensions: () => state.facets,
  useSystem: () => undefined,
}))
vi.mock('@/sdk', async () => {
  const { AllProvided } = await import('@/app/boundary.tsx')
  const { useUiState } = await import('@/sdk/hooks.ts')
  return {
    AllProvided,
    cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    Header: ({ children }: { children: ReactNode }) => children,
    StatusLine: () => null,
    useUiState,
  }
})

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const { SettingsPage, needsScroll } = await import('../../page.tsx')

const body =
  (text: string): ComponentType =>
  () =>
    h('p', null, text)
const section = (id: string, title: string, summary?: string, text?: string): Section => ({
  id,
  title,
  ...(summary === undefined ? {} : { summary }),
  body: body(text ?? `${title} body`),
})
/** One facet providing one section, as `extensions/models` and its neighbours do. */
const facet = (name: string, value: Section): ExtensionRecord => ({
  name,
  version: 1,
  loading: false,
  extension: defineWebExtension({ provides: [provide(SettingsSection, () => value)] }),
})
const render = () => {
  state.records.length = 0
  return renderToStaticMarkup(h(SettingsPage))
}

function textOf(children: unknown): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  const element = children as { props?: { children?: unknown } } | null | undefined
  return element?.props ? textOf(element.props.children) : ''
}
/** The one row control that reads this title, as a click reaches it. */
function row(title: string) {
  const found = state.records.filter(
    (item) => item.type === 'button' && textOf(item.props.children).includes(title),
  )
  expect(found, `no single row titled ${title}`).toHaveLength(1)
  return found[0].props as { 'aria-expanded': boolean; children: unknown[]; onClick: () => void }
}

it('names no section before a command asks for one', () => {
  expect(sectionRequest()).toEqual({ count: 0 })
  // The key the open set is kept under: the page reads the same one after a reload.
  expect(OPEN_KEY).toBe('ext.settings.open')
  expect(SettingsSection.point).toBe('settings.section')
})

it('draws one row per supplied section in the scope order, each with its title and summary', () => {
  state.facets = [
    facet('extensions', section('extensions', 'Extensions', '47 on · 8 available')),
    facet('subagents', section('agents', 'Agents & model families', '9 definitions')),
    facet('secrets', section('secrets', 'Secrets', '2 keys')),
    facet('models', section('models', 'Models & logins', '3 logins')),
  ]
  const markup = render()
  // The page's own title, then the rows in the scope order whatever order the facets load in; a section outside
  // the scope follows them.
  expect(markup).toContain('Settings')
  const drawn = () =>
    state.records.flatMap((item) => {
      const id = item.props['data-section']
      return typeof id === 'string' ? [id] : []
    })
  expect(drawn()).toEqual(['models', 'agents', 'extensions', 'secrets'])
  // Each row carries its summary at the right; a section without one shows only its title.
  expect(markup).toContain('3 logins')
  expect(markup).toContain('9 definitions')
  expect(markup).toContain('47 on · 8 available')
  // A section without a summary: the row holds its chevron and its title, and no third line.
  state.facets = [facet('models', section('models', 'Models & logins'))]
  render()
  expect(row('Models & logins').children.filter(Boolean)).toHaveLength(2)
})

it('shows an open section and hides a closed one, following the durable open set', () => {
  state.facets = [
    facet('models', section('models', 'Models & logins', '3 logins', 'Models body')),
    facet(
      'subagents',
      section('agents', 'Agents & model families', '9 definitions', 'Agents body'),
    ),
  ]
  state.ui.set(OPEN_KEY, ['models'])
  const first = render()
  expect(first).toContain('Models body')
  expect(first).not.toContain('Agents body')
  expect(row('Agents & model families')['aria-expanded']).toBe(false)
  expect(row('Models & logins')['aria-expanded']).toBe(true)
  // The chevron turns where the row is open, and only there.
  const chevrons = () =>
    state.records.filter(
      (item) =>
        typeof item.props.className === 'string' &&
        item.props.className.includes('transition-transform'),
    )
  expect(chevrons().map((item) => String(item.props.className).includes('rotate-90'))).toEqual([
    true,
    false,
  ])
  // The click a person gives the closed row: its body shows on the next render, from what the page stored.
  row('Agents & model families').onClick()
  expect(state.ui.get(OPEN_KEY)).toEqual(['models', 'agents'])
  const second = render()
  expect(second).toContain('Agents body')
  expect(second).toContain('Models body')
  // The click on an open row closes it: its body goes, and stays away from what the page stored.
  row('Models & logins').onClick()
  expect(state.ui.get(OPEN_KEY)).toEqual(['agents'])
  expect(render()).not.toContain('Models body')
})

it('opens a closed section a command asks for, and only scrolls to one that is open', () => {
  const shell = { showSurface: vi.fn<(id: string) => void>() }
  state.ui.set(OPEN_KEY, ['models'])
  state.facets = [
    facet('models', section('models', 'Models & logins', '3 logins', 'Models body')),
    facet(
      'subagents',
      section('agents', 'Agents & model families', '9 definitions', 'Agents body'),
    ),
  ]
  openSettings(shell, 'agents')
  expect(shell.showSurface).toHaveBeenCalledWith('settings')
  // A closed row joins the open set; a request for an open one leaves it as it is.
  expect(openedBy(['models'], 'agents')).toEqual(['models', 'agents'])
  expect(openedBy(['models', 'agents'], 'models')).toEqual(['models', 'agents'])
  expect(state.ui.get('ext.settings.open')).toEqual(['models', 'agents'])
  // The request reaches the page, which passes it to its own row: that row is the one it moved to.
  expect(render()).toContain('data-scroll="1"')
  const scrolled = () =>
    state.records.filter((item) => typeof item.props['data-scroll'] === 'number')
  expect(scrolled()).toHaveLength(1)
  expect(textOf(scrolled()[0].props.children)).toContain('Agents & model families')
  // A request for a row that is open already scrolls to it, and changes nothing in the open set.
  openSettings(shell, 'models')
  expect(state.ui.get('ext.settings.open')).toEqual(['models', 'agents'])
  expect(render()).toContain('data-scroll="2"')
  expect(scrolled()).toHaveLength(1)
  expect(textOf(scrolled()[0].props.children)).toContain('Models & logins')
  // It moves a row once per request, and not again for the same one.
  expect(needsScroll(undefined, undefined)).toBe(false)
  expect(needsScroll(2, undefined)).toBe(true)
  expect(needsScroll(2, 2)).toBe(false)
})
