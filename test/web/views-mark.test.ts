import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { ViewsMark } from '../../web/src/app/views.tsx'

// The mark needs no store, server or extension: only the modules it is imported beside reach them.
vi.mock('../../web/src/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('../../web/src/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('../../web/src/sdk/hooks.ts')>()),
  useExtensions: () => [],
  useStore: () => undefined,
  useSystem: () => undefined,
}))

vi.mock('../../web/src/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
const mark = (state?: 'landing' | 'landed') =>
  renderToStaticMarkup(createElement(ViewsMark, { mark: state }))

it('draws the landing mark as a green dot in the grid icon top-right corner, pulsing while it lands', () => {
  const landing = mark('landing')
  expect(landing).toContain('bg-success')
  expect(landing).toContain('-top-0.5')
  expect(landing).toContain('-right-0.5')
  expect(landing).toContain('animate-pulse-dot')
  expect(landing).toContain('data-landing-mark="landing"')
  // Fixed once it landed: the same dot, without the blink.
  const landed = mark('landed')
  expect(landed).toContain('bg-success')
  expect(landed).toContain('data-landing-mark="landed"')
  expect(landed).not.toContain('animate-pulse-dot')
  // No mark draws nothing.
  expect(mark()).toBe('')
})
