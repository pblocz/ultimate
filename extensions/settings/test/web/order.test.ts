/**
 * The page's own decisions, at their smallest boundary: the order of the rows, the open set a command writes, and the
 * one scroll a request asks for.
 */
import { expect, it, vi } from 'vitest'
import type { Section } from '../../ui.tsx'

const state = vi.hoisted(() => ({ ui: new Map<string, unknown>() }))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('@/sdk', () => ({
  AllProvided: () => null,
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  Header: () => null,
  StatusLine: () => null,
  useUiState: () => [[], () => undefined],
}))

const { inOrder, needsScroll } = await import('../../page.tsx')
const { OPEN_KEY, openedBy, openSections, openSettings, sectionRequest, tookRequest } =
  await import('../../ui.tsx')

const section = (id: string, title = id): Section => ({ id, title, body: () => null })

it('orders the rows by the scope, then any other section by title', () => {
  const ordered = inOrder([
    section('extensions', 'Extensions'),
    section('secrets', 'Secrets'),
    section('agents', 'Agents & model families'),
    section('automations', 'Automations'),
    section('models', 'Models & logins'),
  ])
  expect(ordered.map((item) => item.id)).toEqual([
    'models',
    'agents',
    'extensions',
    'automations',
    'secrets',
  ])
})

it('keeps the open set as a command asks for it: one entry per row', () => {
  state.ui.set(OPEN_KEY, ['models'])
  expect(openedBy(openSections(), 'agents')).toEqual(['models', 'agents'])
  expect(openedBy(openSections(), 'models')).toEqual(['models'])
  // A value that is not a list of names reads as nothing open.
  state.ui.set(OPEN_KEY, 'models')
  expect(openSections()).toEqual([])
})

it('takes the request the page handled, keeping its count', () => {
  expect(sectionRequest()).toEqual({ count: 0 })
  openSettings({ showSurface: () => undefined }, 'agents')
  expect(sectionRequest()).toEqual({ id: 'agents', count: 1 })
  // The page has scrolled to it: the next visit opens nothing by itself, and the count keeps rising.
  tookRequest()
  expect(sectionRequest()).toEqual({ count: 1 })
  openSettings({ showSurface: () => undefined })
  expect(sectionRequest()).toEqual({ count: 2 })
})

it('scrolls to a request once and not again for the same one', () => {
  expect(needsScroll(undefined, undefined)).toBe(false)
  expect(needsScroll(1, undefined)).toBe(true)
  expect(needsScroll(1, 1)).toBe(false)
  expect(needsScroll(2, 1)).toBe(true)
})
