import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import web, { Details } from '../../web.tsx'
import type { RepoReading, UpstreamState } from '../../refs.ts'

// The answers the chip polls and the clock of every render: one state object, so a test sets both before it renders.
const state = vi.hoisted(() => ({ data: undefined as UpstreamState | undefined, now: 0 }))

vi.mock('@/sdk', async () => ({
  api: { action: async () => undefined },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  // The real ago formatter, read against the fixed clock that `useNow` answers.
  formatAgo: (await import('@ultimate/lib/ago.ts')).formatAgo,
  useAction: () => ({ data: state.data }),
  useNow: () => state.now,
}))

const now = Date.parse('2026-10-19T08:00:00Z')

/** One repository with every field it does not give of its own. */
const repo = (fields: Partial<RepoReading>): RepoReading => ({
  name: 'alpha',
  path: '/home/u/x',
  ...fields,
})

/** The text of each `data-git-repo` row, in the order of the rows. */
const rows = (html: string) =>
  [...html.matchAll(/<div[^>]*data-git-repo[^>]*>([\s\S]*?)<\/div>/g)].map(([, row]) =>
    row
      .replaceAll(/<[^>]+>/g, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim(),
  )

const details = (repos: RepoReading[]) => {
  state.now = now
  return renderToStaticMarkup(createElement(Details, { state: { repos } }))
}

/** The chip that the web facet puts in the status line. */
const chip = () => {
  const items = web.slots?.['statusline.right'] as
    | { component: ComponentType; order?: number; phone?: boolean }[]
    | undefined
  const component = items?.[0]?.component
  if (!component) throw new Error('the facet puts no component in statusline.right')
  return component
}

const renderChip = (data?: UpstreamState) => {
  state.now = now
  state.data = data
  return renderToStaticMarkup(createElement(chip()))
}

it('shows one row per repository: its name, short path, refs, counts and fetch age', () => {
  const html = details([
    repo({ name: 'alpha', path: '/home/u/x', upstream: 'origin/main', ahead: 2, behind: 3 }),
    repo({
      name: 'beta',
      path: '/home/u/beta',
      branch: 'main',
      ahead: 0,
      behind: 0,
      fetchedAt: now - 5 * 60_000,
    }),
  ])
  expect(rows(html)).toEqual([
    'alpha ~/x origin/main 2 ahead · 3 behind',
    'beta ~/beta main in sync fetched 5m ago',
  ])
})

it('shows the branch and the upstream it tracks as an arrow', () => {
  const html = details([
    repo({ name: 'alpha', path: '/Users/u/dev/alpha', branch: 'main', upstream: 'origin/main' }),
  ])
  expect(rows(html)[0]).toContain('main → origin/main')
  expect(rows(html)[0]).toContain('~/dev/alpha')
})

it('shows a repository that is only behind', () => {
  const html = details([repo({ branch: 'main', ahead: 0, behind: 3, fetchedAt: now - 5 * 60_000 })])
  expect(rows(html)[0]).toContain('3 behind')
  expect(rows(html)[0]).toContain('fetched 5m ago')
})

it('shows why a fetch failed instead of its age, and keeps its counts', () => {
  const html = details([
    repo({ branch: 'main', ahead: 1, behind: 2, error: 'could not read from remote' }),
  ])
  expect(rows(html)[0]).toContain('could not read from remote')
  expect(rows(html)[0]).toContain('1 ahead · 2 behind')
  expect(rows(html)[0]).not.toContain('fetched')
})

it('shows a note in place of a count when the repository has none', () => {
  const html = details([repo({ note: 'detached' })])
  expect(rows(html)[0]).toContain('detached')
  expect(rows(html)[0]).not.toMatch(/ahead|behind|in sync/)
})

it('names trackedRepos and the settings file, with no row, when nothing is tracked', () => {
  const html = details([])
  expect(rows(html)).toEqual([])
  expect(html).not.toContain('data-git-repo')
  expect(html).toContain('trackedRepos')
  expect(html).toContain('.ultimate/settings.json')
})

it('offers the fetch button, with a repository tracked or not', () => {
  expect(details([repo({ branch: 'main', ahead: 1, behind: 0 })])).toContain('Fetch now')
  expect(details([])).toContain('Fetch now')
})

it('puts one item before the others in statusline.right, in the popover on a phone', () => {
  const items = web.slots?.['statusline.right'] as
    | { component: ComponentType; order?: number; phone?: boolean }[]
    | undefined
  expect(items).toHaveLength(1)
  expect(items?.[0]?.order).toBe(-1)
  expect(items?.[0]?.phone).not.toBe(true)
})

it('labels the chip with the sum of the counted repositories and a summary on its mouse-over', () => {
  const html = renderChip({
    repos: [
      repo({ name: 'alpha', ahead: 2, behind: 3 }),
      repo({ name: 'beta', path: '/home/u/beta', ahead: 1, behind: 0 }),
    ],
  })
  expect(html).toContain('<span>3 ahead · 3 behind</span>')
  expect(html).toContain('title="Git: 3 ahead · 3 behind · 2 repositories"')
})

it('renders no chip when nothing is tracked', () => {
  expect(renderChip({ repos: [] })).toBe('')
  expect(renderChip()).toBe('')
})
