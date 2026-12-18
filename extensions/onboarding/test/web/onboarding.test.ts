import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  /** Whether the default family already names a model. */
  configured: false,
  /** The model the open conversation runs on. */
  agentModel: { provider: 'openai-codex', modelId: 'gpt-6.1-sol' } as
    | { provider: string; modelId: string }
    | undefined,
  models: [
    {
      provider: 'openai-codex',
      id: 'gpt-6.1-sol',
      available: true,
      contextWindow: 1_000_000,
    },
    {
      provider: 'anthropic',
      id: 'claude-opus-5-5',
      available: true,
      contextWindow: 1_000_000,
    },
    {
      provider: 'anthropic',
      id: 'claude-haiku-5-5',
      available: true,
      contextWindow: 200_000,
    },
  ] as { provider: string; id: string; available: boolean; contextWindow: number }[],
}))

vi.mock('@/sdk', () => ({
  api: { action: async () => undefined },
  attention: (renderer: unknown) => renderer,
  Card: () => null,
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: String,
  useAction: () => ({ data: undefined, refetch: async () => undefined }),
  useCommands: () => [],
  useConversation: () => ({ id: 1, agent: { model: state.agentModel } }),
  useDialog: () => [false, () => {}],
  useDocOf: () => undefined,
  useEvent: () => {},
  useExtensions: () => [],
  useModels: () => ({
    models: state.models,
    providers: [{ id: 'anthropic', status: { configured: true } }],
  }),
  useStore: (select: (value: { ui: { dialogs: Record<string, unknown> } }) => unknown) =>
    select({ ui: { dialogs: {} } }),
  useSystem: () => ({ project: { config: true, decision: true } }),
  useTranscript: () => [],
  useUltimate: () => ({}),
  Provided: () => null,
  definePoint: (point: string) => ({ point }),
  provide: () => ({}),
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => children ?? null,
  DialogContent: ({ children }: { children?: ReactNode }) => children ?? null,
  DialogDescription: ({ children }: { children?: ReactNode }) => children ?? null,
  DialogTitle: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: { children?: ReactNode }) =>
    createElement('button', props, children),
}))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  refreshFamilies: async () => undefined,
  runsOn: (family: { model?: string }) => family.model,
  SetDefaultAction: { point: 'models.set-default' },
  useFamilies: () => ({
    families: [
      {
        name: 'default',
        model: state.configured ? 'openai-codex/gpt-6-astra' : undefined,
      },
    ],
  }),
  usePicks: () => 0,
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({ talkToCoordinator: async () => undefined }))

beforeEach(() => {
  state.configured = false
  state.agentModel = { provider: 'openai-codex', modelId: 'gpt-6.1-sol' }
  state.models = [
    {
      provider: 'openai-codex',
      id: 'gpt-6.1-sol',
      available: true,
      contextWindow: 1_000_000,
    },
    {
      provider: 'anthropic',
      id: 'claude-opus-5-5',
      available: true,
      contextWindow: 1_000_000,
    },
    {
      provider: 'anthropic',
      id: 'claude-haiku-5-5',
      available: true,
      contextWindow: 200_000,
    },
  ]
})

it('shows a stored setup choice as its summary, with no way to choose again', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as {
    entries: Record<string, ComponentType<{ entry: unknown }>>
  }
  const render = facet.entries['onboarding.choice']
  const markup = renderToStaticMarkup(
    createElement(render, {
      entry: {
        id: 12,
        kind: 'onboarding.choice',
        data: { card: 'project', summary: 'Using project setup', toolCallId: 'setup-1' },
      },
    }),
  )
  expect(markup).toContain('Setup choice')
  expect(markup).toContain('project')
  expect(markup).toContain('Using project setup')
  // The flow that wrote the record is gone: no button offers to choose again.
  expect(markup).not.toContain('<button')
})

it('declares no panel for the extension list, which moved to the Settings page', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as {
    commands: { id: string; title: string }[]
    panels?: unknown[]
  }
  expect(facet.panels ?? []).toEqual([])
  // No command opens one either: the first run is all that is left.
  expect(facet.commands.map((command) => command.title)).toEqual(['Get ready…'])
})

it('pre-selects Anthropic Opus 5.5 when it is logged in, and recommends it for another model', async () => {
  const { FirstRun } = await import('../../pages.tsx')
  const render = (agentModel: typeof state.agentModel, configured: boolean) => {
    state.agentModel = agentModel
    state.configured = configured
    return renderToStaticMarkup(
      createElement(FirstRun, { open: true, onDone: async () => {}, onClosed: () => {} }),
    )
  }
  // No default model yet: the first recommended model with a login is pre-selected, not the agent's current one.
  const suggested = render({ provider: 'openai-codex', modelId: 'gpt-6.1-sol' }, false)
  expect(suggested).toContain('claude-opus-5-5')
  expect(suggested).toContain(
    '@ultimate, new conversations and branches start on it, thinking high.',
  )
  expect(suggested).not.toContain('Recommended: Opus 5.5.')
  expect(suggested).not.toContain('Claude Code')

  // A configured default keeps another model; the dialog recommends Opus 5.5 without a Claude Code step.
  const other = render({ provider: 'openai-codex', modelId: 'gpt-6.1-sol' }, true)
  expect(other).toContain('gpt-6.1-sol')
  expect(other).toContain('Recommended: Opus 5.5.')
  expect(other).not.toContain('Claude Code')

  // Another Anthropic model is still not Opus 5.5.
  const haiku = render({ provider: 'anthropic', modelId: 'claude-haiku-5-5' }, true)
  expect(haiku).toContain('claude-haiku-5-5')
  expect(haiku).toContain('Recommended: Opus 5.5.')

  // Opus 5.5 through another provider is not the Anthropic recommendation either.
  state.models = [
    {
      provider: 'openrouter',
      id: 'claude-opus-5-5',
      available: true,
      contextWindow: 1_000_000,
    },
  ]
  const resold = render({ provider: 'openrouter', modelId: 'claude-opus-5-5' }, true)
  expect(resold).toContain('claude-opus-5-5')
  expect(resold).toContain('Recommended: Opus 5.5.')

  // No model available yet: the dialog still names the recommendation without crashing.
  state.models = []
  const none = render(undefined, true)
  expect(none).toContain('No model chosen yet')
  expect(none).toContain('Recommended: Opus 5.5.')
})
