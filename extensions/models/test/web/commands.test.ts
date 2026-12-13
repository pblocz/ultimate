/**
 * ⌘K **Model families…**: the command that shows the families and who runs on them, in the Settings page.
 */
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
}))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('@/sdk', () => ({
  api: { action: async () => null, configure: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => String(error),
  getConversation: () => ({}),
  getState: () => ({ models: undefined }),
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  Provided: () => null,
  useConversation: () => ({ id: 1 }),
  useDialog: () => [false, () => undefined],
  useDocOf: () => undefined,
  useModels: () => undefined,
  useStore: () => undefined,
  useTranscript: () => [],
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
}))
vi.mock('../../login.tsx', () => ({ LoginDialog: () => null }))
vi.mock('../../picker.tsx', () => ({ ModelPicker: () => null }))
vi.mock('../../section.tsx', () => ({ useLoginsSection: () => ({ id: 'models' }) }))

const facet = (await import('../../web.tsx')).default

it('shows the Settings page with the Agents & model families section open', async () => {
  const command = (facet.commands ?? []).find((item) => item.title === 'Model families…')
  expect(command, 'no Model families… command').toBeDefined()
  await command!.run({ showSurface: (id: string) => state.surfaces.push(id) } as never)
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get('ext.settings.open')).toEqual(['agents'])
})

it('adds the Models & logins section to the Settings page', () => {
  expect((facet.provides ?? []).map((provision) => provision.point)).toEqual(['settings.section'])
})
