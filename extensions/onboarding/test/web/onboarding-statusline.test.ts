import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  project: { config: true, decision: null } as { config: boolean; decision: boolean | null },
}))
vi.mock('@/sdk', () => ({
  api: {},
  attention: (renderer: unknown) => renderer,
  Card: () => null,
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: String,
  useAction: () => ({ data: { firstRun: false, off: false }, refetch: async () => undefined }),
  useConversation: () => false,
  useDialog: () => [false, () => {}],
  // A dismissal record of the removed Start here card: it no longer hides the reminder.
  useDocOf: () => ({ roots: {}, dismissed: true }),
  useEvent: () => {},
  useExtensions: () => [],
  useSystem: () => ({ project: state.project }),
  useTranscript: () => [],
  useUltimate: () => ({ openPanel: () => undefined }),
  Provided: ({ children }: { children: (value: undefined) => unknown }) => children(undefined),
  definePoint: (point: string) => ({ point }),
  provide: () => ({}),
}))
vi.mock('../../pages.tsx', () => ({ FirstRun: () => null }))
vi.mock('../../panel.tsx', () => ({ ExtensionsPanel: () => null }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({ talkToCoordinator: async () => undefined }))

async function statusLine(project: { config: boolean; decision: boolean | null }) {
  state.project = project
  const facet = (await import('../../web.tsx')).default as unknown as {
    slots: { 'statusline.right': { component: ComponentType }[] }
  }
  return facet.slots['statusline.right']
    .map(({ component }) => renderToStaticMarkup(createElement(component)))
    .join('')
}

it('keeps the undecided project reminder until the project is decided', async () => {
  // A project with its own `.ultimate/` and no decision, with an old dismissal record in the store.
  expect(await statusLine({ config: true, decision: null })).toContain('project setup')
  // Decided either way: the Extensions panel no longer needs the reminder.
  expect(await statusLine({ config: true, decision: true })).toBe('')
  expect(await statusLine({ config: true, decision: false })).toBe('')
  // No `.ultimate/` of its own: nothing to decide.
  expect(await statusLine({ config: false, decision: null })).toBe('')
})
