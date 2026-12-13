/**
 * The Settings facet as the shell installs it: the surface it adds, where the switcher sorts it, and what ⌘K **Open
 * settings** shows.
 */
import type { ComponentType } from 'react'
import { expect, it, vi } from 'vitest'
import { surfaceItems } from '@/sdk/registry.ts'
import type { ExtensionRecord } from '@/sdk/registry.ts'

const state = vi.hoisted(() => ({
  /** Durable UI state, as the shell keeps it: a command opens a row through it. */
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
}))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('@/sdk', async () => ({
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (extension: unknown) => extension,
}))
// The page itself has its own file: this check is what the shell installs.
vi.mock('../../page.tsx', () => ({ SettingsPage: () => null }))

const facet = (await import('../../web.tsx')).default
const Memory = (() => null) as ComponentType

it('adds the Settings surface after the built-in surfaces, and ⌘K Open settings shows it with no section open', async () => {
  const [surface] = facet.surfaces ?? []
  expect({ id: surface.id, title: surface.title }).toEqual({ id: 'settings', title: 'Settings' })
  // The switcher sorts it after Memory, the last surface the shell ships, so no existing mod+<n> key moves.
  const memory: ExtensionRecord = {
    name: 'lineage',
    version: 1,
    loading: false,
    extension: {
      surfaces: [{ id: 'memory', title: 'Memory', icon: Memory, order: 70, component: Memory }],
    },
  }
  const settings: ExtensionRecord = {
    name: 'settings',
    version: 1,
    loading: false,
    extension: facet,
  }
  expect(surfaceItems([memory, settings]).map((item) => item.id)).toEqual(['memory', 'settings'])

  const command = (facet.commands ?? []).find((item) => item.title === 'Open settings')
  expect(command, 'no Open settings command').toBeDefined()
  await command?.run({ showSurface: (id: string) => state.surfaces.push(id) } as never)
  expect(state.surfaces).toEqual(['settings'])
  // It names no section: nothing opens by itself.
  expect(state.ui.get('ext.settings.open')).toBeUndefined()
})
