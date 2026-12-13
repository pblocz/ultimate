/**
 * Family editing, as the section and the definition form use it: moving a feature to another family records the
 * assignment with the families, and never invents a model.
 */
import { expect, it, vi } from 'vitest'
import type { FamiliesView } from '../../refs.ts'

const state = vi.hoisted(() => ({ calls: [] as unknown[][] }))
vi.mock('@/sdk/client.ts', () => ({
  uiState: { get: () => undefined, set: () => undefined },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: unknown, args: unknown) => {
      state.calls.push([ref, args])
      return null
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  useSystem: () => undefined,
}))
vi.mock('../../picker.tsx', () => ({ ModelRow: () => null }))

const { moveFeature } = await import('../../family-editor.tsx')

const view = {
  families: [
    { name: 'default', color: 'sky', model: 'faux/faux-1', builtin: true },
    { name: 'review', color: 'violet', model: 'faux/faux-2', builtin: true },
  ],
  users: [
    {
      id: 'summaries',
      kind: 'feature',
      label: 'Summaries',
      description: 'Titles.',
      family: 'default',
      natural: 'default',
      pinned: 'faux/faux-9',
      pinnedIn: 'user settings',
    },
    { id: 'other', kind: 'feature', label: 'Other', description: '', natural: 'default' },
  ],
  assign: { notAFeature: 'review' },
  from: 'recent',
  errors: [],
} satisfies FamiliesView

it('records a feature on another family, and drops the pin it replaces', async () => {
  state.calls.length = 0
  await moveFeature(view, 'summaries', 'review')
  expect(state.calls.map(([ref]) => (ref as { name: string }).name)).toEqual([
    'saveFamilies',
    'families',
  ])
  const [, args] = state.calls[0] as [
    { name: string },
    { families: Record<string, unknown>; assign: Record<string, string>; unpin: string[] },
  ]
  // Only feature assignments are saved here; an agent's family is its definition's.
  expect(args.assign).toEqual({ summaries: 'review' })
  // Each family keeps its model, thinking and color.
  expect(args.families).toEqual({
    default: { model: 'faux/faux-1', color: 'sky' },
    review: { model: 'faux/faux-2', color: 'violet' },
  })
  // A pin in the user's settings gives way to the family.
  expect(args.unpin).toEqual(['summaries'])
})
