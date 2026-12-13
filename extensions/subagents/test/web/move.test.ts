/**
 * The move menu's record: running an agent on another family saves its definition with that family and no model pin,
 * which is what the Agents & model families section's move menu does.
 */
import { expect, it, vi } from 'vitest'
import type { Discovery } from '../../refs.ts'

const state = vi.hoisted(() => ({ calls: [] as { name: string; args: unknown }[] }))
vi.mock('@/sdk/client.ts', () => ({
  api: {
    action: async (ref: { name: string }, args: unknown) => {
      state.calls.push({ name: ref.name, args })
      return ref.name === 'definition'
        ? {
            definition: {
              name: 'coordinator',
              description: 'Coordinates one delegated task for its starter',
              source: 'builtin',
              instructions: 'Coordinate.',
              family: 'default',
              thinking: 'high',
            },
            source: 'builtin',
          }
        : null
    },
  },
  store: { notify: () => undefined },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: { name: string }, args: unknown) => {
      state.calls.push({ name: ref.name, args })
      return ref.name === 'definition'
        ? {
            definition: {
              name: 'coordinator',
              description: 'Coordinates one delegated task for its starter',
              source: 'builtin',
              instructions: 'Coordinate.',
              family: 'default',
              thinking: 'high',
            },
            source: 'builtin',
          }
        : null
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
}))
vi.mock('@/components/ai/message', () => ({ MessageResponse: () => null, MentionText: () => null }))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: () => null,
  DialogContent: () => null,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))
vi.mock('@/components/ui/select', () => ({ Select: () => null }))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  FamilyLabel: () => null,
  modelIdOf: (ref: string) => ref,
  runsOn: () => undefined,
  thinkingOf: () => undefined,
  useFamilies: () => undefined,
  refreshFamilies: async () => undefined,
}))
vi.mock('@ultimate/ext/settings/ui.tsx', () => ({ openSettings: () => undefined }))

const { moveDefinition } = await import('../../definitions.tsx')

const discovery = {
  scopes: { user: '/home/node/.ultimate', project: '/repo' },
  projectSetup: 'trusted',
} as unknown as Discovery

it('saves the definition on the new family, with no model pin', async () => {
  state.calls.length = 0
  await moveDefinition('coordinator', 'review', discovery)
  const saved = state.calls.find((call) => call.name === 'saveDefinition')
  expect(saved, 'no definition saved').toBeDefined()
  expect(saved!.args).toMatchObject({ name: 'coordinator', scope: 'project' })
  const args = saved!.args as { frontmatter?: Record<string, unknown>; [key: string]: unknown }
  // Whatever shape the form sends, the family it runs on is the one chosen and no model is pinned.
  const form = JSON.stringify(args)
  expect(form).toContain('"family":"review"')
  expect(form).not.toContain('"model":"faux')
  // The pin is dropped: the saved form carries no model.
  expect(form.includes('"model":null') || form.includes('"model":""') || !form.includes('"model"')).toBe(
    true,
  )
})
