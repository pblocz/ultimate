/**
 * ⌘K **Model families…**: the command that shows the families and who runs on them, in the Settings page.
 */
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
  /** What the thinking commands did: the dialog they opened, and what they recorded. */
  dialogs: [] as string[],
  configured: [] as unknown[],
}))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async () => null,
    configure: async (change: unknown, id: number) => {
      state.configured.push(change, id)
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => String(error),
  getConversation: () => ({
    loading: false,
    agent: { model: { provider: 'faux', modelId: 'faux-1' }, thinkingLevel: 'medium' },
  }),
  getState: () => ({
    models: {
      models: [
        {
          provider: 'faux',
          id: 'faux-1',
          reasoning: true,
          thinkingLevels: ['off', 'low', 'medium', 'high'],
        },
      ],
    },
  }),
  open: (id: string) => state.dialogs.push(`open ${id}`),
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  Provided: () => null,
  useConversation: () => ({ id: 1 }),
  useDialog: () => [false, () => undefined],
  useDocOf: () => undefined,
  useModels: () => undefined,
  useStore: () => undefined,
  useTranscript: () => [],
  useUltimate: () => ({
    showSurface: (id: string) => state.surfaces.push(id),
    open: (id: string) => state.dialogs.push(`open ${id}`),
  }),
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

it('keeps the thinking menu where it was: its dialog, and the level it records', async () => {
  const command = (title: string) => (facet.commands ?? []).find((item) => item.title === title)!
  state.dialogs.length = 0
  await command('Set the thinking level').run({
    conversationId: 7,
    open: (id: string) => state.dialogs.push(`open ${id}`),
  } as never)
  expect(state.dialogs).toEqual(['open models.thinking.7'])
  // Shift+Tab cycles the model's levels and records the next one on the conversation.
  await command('Cycle the thinking level').run({ conversationId: 7 } as never)
  expect(state.configured).toEqual([{ thinkingLevel: 'high' }, 7])
})
