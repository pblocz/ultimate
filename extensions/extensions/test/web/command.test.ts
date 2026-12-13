/**
 * ⌘K **Extensions…** and the section the page shows: the command names the section, and the page opens it.
 */
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
}))
vi.mock('@/sdk', () => ({
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  useSystem: () => undefined,
  useUltimate: () => ({}),
}))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('../../panel.tsx', () => ({ ExtensionsSection: () => null }))

const facet = (await import('../../web.tsx')).default
const button = { showSurface: (id: string) => state.surfaces.push(id) }

it('opens the Settings page with the Extensions section open', async () => {
  const command = (facet.commands ?? []).find((item) => item.title === 'Extensions…')
  expect(command, 'no Extensions… command').toBeDefined()
  await command!.run(button as never)
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get('ext.settings.open')).toEqual(['extensions'])
})

it('declares no panel for the extension list', () => {
  expect(facet.panels ?? []).toEqual([])
})

it('adds the Extensions section to the Settings page, and the reminder to the status line', () => {
  expect((facet.provides ?? []).map((provision) => provision.point)).toEqual(['settings.section'])
  expect(facet.slots?.['statusline.right']).toHaveLength(1)
  expect((facet.commands ?? []).map((command) => [command.id, command.title])).toEqual([
    ['extensions.open', 'Extensions…'],
  ])
})
