/** The child row's isolated-checkout icon: shown only while the child has a worktree. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ workspaces: {} as Record<string, unknown> }))

vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
}))
vi.mock('@/components/ai/tool', () => ({
  ToolOutput: () => null,
  ToolSection: () => null,
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  Tag: ({ children }: { children?: unknown }) => children ?? null,
}))
vi.mock('../../data.tsx', () => ({
  stateLabel: () => 'Ready',
  useWorkspaces: () => state.workspaces,
}))

import { IsolatedIcon } from '../../child.tsx'

it('draws the isolated-checkout icon only for a child with a workspace', () => {
  state.workspaces = {}
  expect(renderToStaticMarkup(h(IsolatedIcon, { childId: 4 }))).toBe('')
  state.workspaces = { '4': { branch: 'b', path: '/tmp/4', state: 'ready' } }
  const html = renderToStaticMarkup(h(IsolatedIcon, { childId: 4 }))
  expect(html).toContain('aria-label="Isolated checkout"')
  expect(html).toContain('lucide-git-branch')
})
