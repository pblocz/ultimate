import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  api: {},
  attention: (renderer: unknown) => renderer,
  Card: () => null,
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: String,
  useAction: () => ({ data: undefined, refetch: async () => undefined }),
  useConversation: () => false,
  useDialog: () => [false, () => {}],
  useDocOf: () => undefined,
  useEvent: () => {},
  useExtensions: () => [],
  useSystem: () => ({ project: { config: true, decision: true } }),
  useTranscript: () => [],
  useUltimate: () => ({}),
  Provided: () => null,
  definePoint: (point: string) => ({ point }),
  provide: () => ({}),
}))
vi.mock('../../pages.tsx', () => ({ FirstRun: () => null }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({ talkToCoordinator: async () => undefined }))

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
