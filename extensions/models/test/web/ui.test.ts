/** The models browser contract exports the document and action refs other extensions read. */
import { expect, it, vi } from 'vitest'
import * as refs from '../../refs.ts'

vi.mock('../../picker.tsx', () => ({ ModelRow: () => null }))
vi.mock('../../family-editor.tsx', () => ({
  AddFamily: () => null,
  FamilyPopover: () => null,
  moveFeature: () => null,
}))
vi.mock('../../families.tsx', () => ({
  FamilyDot: () => null,
  FamilyLabel: () => null,
  familyOf: () => undefined,
  modelIdOf: () => '',
  refreshFamilies: () => undefined,
  runsOn: () => undefined,
  thinkingOf: () => undefined,
  useFamilies: () => undefined,
}))
vi.mock('../../state.tsx', () => ({
  ModelTargetPoint: { point: 'models.target' },
  usePicks: () => 0,
}))
const ui = await import('../../ui.tsx')

it('re-exports FamilyDoc, LoginChanged and SetDefaultAction from the models refs', () => {
  expect(ui.FamilyDoc).toBe(refs.FamilyDoc)
  expect(ui.LoginChanged).toBe(refs.LoginChanged)
  expect(ui.SetDefaultAction).toBe(refs.SetDefaultAction)
})
