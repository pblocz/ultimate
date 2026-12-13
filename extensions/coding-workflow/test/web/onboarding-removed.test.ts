/**
 * No facet draws the removed setup flow: the coding workflow has no Start here composer, no setup card, no walkthrough
 * command and no onboarding entries, and the onboarding facet has no `setup` tool renderer.
 */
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

it('registers no setup flow in either facet', async () => {
  const coding = (await import('../../web.tsx')).default as unknown as {
    composer?: unknown
    commands?: { id: string }[]
    entries?: Record<string, unknown>
    provides?: { point: string }[]
    slots: Record<string, unknown>
  }
  // Start here sat above @ultimate's composer, and the walkthrough was a command.
  expect(coding.composer).toBeUndefined()
  expect(coding.commands ?? []).toEqual([])
  expect(Object.keys(coding.entries ?? {})).toEqual([])
  expect(coding.slots['statusline.right']).toBeUndefined()
  // The points that drew the Git card and started the flow are not provided.
  expect((coding.provides ?? []).map(({ point }) => point)).not.toContain(
    'onboarding.setup-workflow',
  )
  expect((coding.provides ?? []).map(({ point }) => point)).not.toContain('onboarding.setup-card')

  const onboarding = (await import('@ultimate/ext/onboarding/web.tsx')).default as unknown as {
    tools?: Record<string, unknown>
  }
  // The `setup` tool's renderer drew the cards; the facet registers none.
  expect(onboarding.tools ?? {}).toEqual({})
})
