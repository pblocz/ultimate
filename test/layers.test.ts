import { expect, it } from 'vitest'
import { needsRestart } from '../lib/layers.ts'

it('needs a restart for changes to the core or to installed packages', () => {
  expect(needsRestart(['server/main.ts'])).toBe(true)
  expect(needsRestart(['shared/protocol.ts'])).toBe(true)
  expect(needsRestart(['pnpm-lock.yaml'])).toBe(true)
  expect(needsRestart(['patches/@earendil-works__chord@1.10.0.patch'])).toBe(true)
  expect(needsRestart(['extensions/server/file.ts', 'docs/shared/notes.md'])).toBe(false)
  expect(needsRestart(['web/src/app/App.tsx', 'extensions/agent/server.ts'])).toBe(false)
})
