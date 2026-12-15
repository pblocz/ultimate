/**
 * The coding workflow has no web facet, and the onboarding facet has no `setup` tool renderer: the removed setup flow
 * registers nothing.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk/client', () => ({ api: {}, reads: {}, store: {} }))
vi.mock('@/sdk/reads', () => ({}))
vi.mock('@/sdk', () => ({
  api: {},
  attention: (renderer: unknown) => renderer,
  column: () => '',
  ComposerModes: { point: 'composer-modes' },
  Card: () => null,
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: String,
  events: { emit: () => {}, on: () => () => {} },
  LandingMark: { point: 'landing-mark' },
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  useAction: () => ({ data: undefined, refetch: async () => undefined }),
  useCommands: () => [],
  useConversation: () => false,
  useConversations: () => [],
  useDialog: () => [false, () => {}],
  useDocOf: () => undefined,
  useEvent: () => {},
  useExtensions: () => [],
  useModels: () => ({ models: [] }),
  useStore: () => ({}),
  useSystem: () => undefined,
  useTranscript: () => [],
  useUltimate: () => ({}),
  useExtensionUiState: () => [[], () => {}],
  Provided: () => null,
  definePoint: (point: string) => ({ point }),
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  elidePath: (path: string) => path,
  shortenPath: (path: string) => path,
}))

it('registers no setup flow in the onboarding facet, and the coding workflow has no web facet', async () => {
  expect(existsSync(resolve('extensions/coding-workflow/web.tsx'))).toBe(false)
  const onboarding = (await import('@ultimate/ext/onboarding/web.tsx')).default as unknown as {
    tools?: Record<string, unknown>
  }
  // The `setup` tool's renderer drew the cards; the facet registers none.
  expect(onboarding.tools ?? {}).toEqual({})
})
