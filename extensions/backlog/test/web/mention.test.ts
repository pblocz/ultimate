import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { taskMentionHref } from '@/components/ai/mentions'

const tasks = vi.hoisted(() => [
  {
    id: 'ULT-15',
    title: 'Expand a task ID to the whole name',
    status: 'To Do',
    priority: 'medium',
    labels: ['ui', 'ledger'],
    milestone: 'm-0',
    acceptanceCriteriaCompleted: 0,
    acceptanceCriteriaCount: 4,
  },
  {
    id: 'ULT-4',
    title: 'Make a landing report the ledger task',
    status: 'Done',
    priority: 'low',
    labels: [],
    milestone: 'm-0',
    acceptanceCriteriaCompleted: 2,
    acceptanceCriteriaCount: 2,
  },
])
vi.mock('@/sdk', () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  useAction: () => ({
    data: { state: 'ready', data: { revision: 'r', statuses: ['To Do'], tasks, milestones: [] } },
  }),
  useExtensionUiState: () => [null, () => {}],
  useUltimate: () => ({ showSurface: () => {} }),
}))
const { TaskInlineCode, TaskMentionLink } = await import('../../mention.tsx')

const render = (id: string) =>
  renderToStaticMarkup(
    createElement(TaskMentionLink, { href: taskMentionHref(id), children: id, core: id }),
  )

const renderCode = (code: string) =>
  renderToStaticMarkup(createElement(TaskInlineCode, { code, core: createElement('code', null, code) }))

it('renders a known task as its label, title and ID', () => {
  const chip = render('ULT-15')
  expect(chip).toContain('data-task-mention="ULT-15"')
  expect(chip).toContain('>ui<')
  expect(chip).toContain('Expand a task ID to the whole name')
  expect(chip).toContain('ULT-15')
})

it('matches the ID whatever its case, and shows an unlabelled task without a label', () => {
  expect(render('ult-4')).toContain('data-task-mention="ULT-4"')
  expect(render('ULT-4')).not.toContain('>ui<')
})

it('leaves an ID the ledger does not hold as its text', () => {
  expect(render('ZZZ-9')).toBe('ZZZ-9')
})

it('renders an inline code span that is one task ID as the same chip', () => {
  const chip = renderCode('ULT-15')
  expect(chip).toContain('data-task-mention="ULT-15"')
  expect(chip).toContain('Expand a task ID to the whole name')
  expect(renderCode('ULT-15s')).toBe('<code>ULT-15s</code>')
  expect(renderCode('backlog task view ULT-15')).toBe('<code>backlog task view ULT-15</code>')
})
