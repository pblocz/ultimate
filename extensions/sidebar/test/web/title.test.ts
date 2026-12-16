/** The sidebar title row: the project swatch, name, path and the title actions slot. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  system: undefined as
    | { project: { name: string; root?: string }; machine?: { home: string } }
    | undefined,
  slot: undefined as string | undefined,
}))

vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format.ts')
  return {
    ...format,
    Slot: ({ name }: { name: string }) => {
      state.slot = name
      return h('span', { 'data-slot': name })
    },
    useSystem: () => state.system,
  }
})

import { ProjectTitle } from '../../title.tsx'

beforeEach(() => {
  state.system = {
    project: { name: 'app', root: '/home/node/app' },
    machine: { home: '/home/node' },
  }
  state.slot = undefined
})

it('shows the project swatch, name, path and the title actions slot', () => {
  const html = renderToStaticMarkup(h(ProjectTitle))
  expect(html).toContain('aria-label="Project"')
  expect(html).toContain('role="group"')
  expect(html).toContain(
    'mx-2 mt-1 mb-[3px] flex min-w-0 items-center gap-2.5 border-b border-border/70 pb-2',
  )
  expect(html).toContain('data-project-swatch')
  expect(html).toContain('style="background-color:hsl(241 55% 58%)"')
  expect(html).toContain('h-8 w-[3px] shrink-0 rounded-full')
  expect(html).toContain('>app<')
  expect(html).toContain('title="/home/node/app"')
  expect(html).toContain('>~/app<')
  expect(html).toContain('data-slot="sidebar.title.actions"')
  expect(state.slot).toBe('sidebar.title.actions')
})

it('shows an empty swatch and no path while the system is unknown or a project has no root', () => {
  state.system = undefined
  const unknown = renderToStaticMarkup(h(ProjectTitle))
  expect(unknown).toContain('style="background-color:hsl(190 55% 58%)"')
  expect(unknown).not.toContain('title=')
  expect(unknown).toContain('data-project-swatch')

  state.system = { project: { name: 'other' } }
  const noRoot = renderToStaticMarkup(h(ProjectTitle))
  expect(noRoot).toContain('>other<')
  expect(noRoot).not.toContain('~/')
  state.system = { project: { name: 'other', root: '/srv/other' } }
  const noMachine = renderToStaticMarkup(h(ProjectTitle))
  expect(noMachine).toContain('title="/srv/other"')
  expect(noMachine).toContain('>/srv/other<')
  expect(noRoot).not.toContain('title=')
})
