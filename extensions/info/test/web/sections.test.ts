/**
 * The two sections that describe what the shown conversation loads, rendered from the prompt extension's answers: the
 * rows in order, the count in the header, the empty message only after an empty answer, and the error text after one.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { SystemInfo } from '@ultimate/shared/protocol.ts'

type Answer = { data?: unknown; error?: { message: string } | undefined }

const shell = vi.hoisted(() => ({
  answers: {} as Record<string, Answer>,
  options: {} as Record<string, unknown>,
}))
vi.mock('@/sdk', async () => ({
  // The real path helpers, so a row's text is the shortening the panel shows.
  ...(await import('@/sdk/format')),
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  defineWebExtension: (definition: unknown) => definition,
  useAction: (ref: { name: string }, _args: unknown, options: unknown) => {
    shell.options[ref.name] = options
    return shell.answers[ref.name] ?? {}
  },
  useCopy: () => ({ copied: false, copy: () => {} }),
  useExtensionUiState: (initial: unknown) => [initial, () => {}],
}))
const { ContextFiles, Skills } = await import('../../resources.tsx')

const system = { machine: { home: '/home/user' } } as unknown as SystemInfo
const render = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element)
const contextFiles = () => render(createElement(ContextFiles, { system }))
const skills = () => render(createElement(Skills))

beforeEach(() => {
  shell.answers = {}
  shell.options = {}
})

it('asks again when the window regains focus, for both sections', () => {
  contextFiles()
  skills()
  expect(shell.options).toEqual({ contextFiles: { focus: true }, skills: { focus: true } })
})

it('shows the instruction files in order, with their count and the full path of each row to copy', () => {
  shell.answers.contextFiles = {
    data: ['/home/user/.ultimate/AGENTS.md', '/repo/AGENTS.md', '/repo/app/AGENTS.md'],
  }
  const markup = contextFiles()
  expect(markup).not.toContain('no AGENTS.md')
  const order = ['~/.ultimate/AGENTS.md', '/repo/AGENTS.md', '/repo/app/AGENTS.md'].map((path) =>
    markup.indexOf(path),
  )
  expect(order).toEqual(order.toSorted((left, right) => left - right))
  expect(order).not.toContain(-1)
  expect(markup).toContain('>3<')
  expect(markup).toContain('title="/repo/app/AGENTS.md\nclick to copy"')
})

it('says no AGENTS.md or CLAUDE.md after an empty answer, and shows no row while the answer is missing', () => {
  // Nothing to copy before the answer arrives.
  expect(contextFiles()).not.toContain('click to copy')
  shell.answers.contextFiles = { data: [] }
  const markup = contextFiles()
  expect(markup).toContain('no AGENTS.md or CLAUDE.md')
  expect(markup).toContain('>0<')
})

it('shows the error text of a failed answer', () => {
  shell.answers.contextFiles = { error: { message: 'No conversation' } }
  expect(contextFiles()).toContain('No conversation')
})

it('shows each skill with its description, scope, owner, overrides and manual mark', () => {
  shell.answers.skills = {
    data: {
      skills: [
        {
          name: 'inspect',
          description: 'Inspect the project',
          path: '/repo/.pi/skills/inspect/SKILL.md',
          scope: 'project',
          overrides: [],
          overlays: [],
        },
        {
          name: 'style',
          description: 'House style',
          path: '/home/user/.ultimate/skills/style/SKILL.md',
          scope: 'extension',
          extension: 'self',
          overrides: ['/repo/extensions/self/skills/style/SKILL.md'],
          overlays: [],
          manual: true,
        },
        {
          name: 'review',
          description: 'Review the change',
          path: '/home/user/.ultimate/skills/review/SKILL.md',
          scope: 'user',
          overrides: ['/repo/a/skills/review/SKILL.md', '/repo/b/skills/review/SKILL.md'],
          overlays: [],
        },
      ],
      skillDiagnostics: [],
    },
  }
  const markup = skills()
  expect(markup).toContain('>3<')
  expect(markup).not.toContain('no skills')
  expect(markup.indexOf('inspect')).toBeLessThan(markup.indexOf('style'))
  expect(markup).toContain('title="/repo/.pi/skills/inspect/SKILL.md\nclick to copy"')
  expect(markup).toContain('Inspect the project')
  // The scope, then what the row adds to it: a plain skill names nothing more.
  expect(markup).toContain('project</span>')
  expect(markup).toContain('extension · self · manual · overrides one</span>')
  expect(markup).toContain('user · overrides 2</span>')
})

it('shows the overlay count on a skill row', () => {
  shell.answers.skills = {
    data: {
      skills: [
        {
          name: 'ship',
          description: 'Ship the change',
          path: '/repo/extensions/shipping/skills/ship/SKILL.md',
          scope: 'extension',
          overrides: [],
          overlays: ['/home/user/.ultimate/skills/ship/SKILL.append.md'],
        },
        {
          name: 'style',
          description: 'House style',
          path: '/repo/.ultimate/skills/style/SKILL.md',
          scope: 'project',
          overrides: [],
          overlays: [
            '/repo/.ultimate/skills/style/SKILL.append.md',
            '/repo/.ultimate/skills/style/SKILL.prepend.md',
          ],
        },
      ],
      skillDiagnostics: [],
    },
  }
  const markup = skills()
  expect(markup).toContain('extension · overlays one</span>')
  expect(markup).toContain('project · overlays 2</span>')
})

it('says no skills after an empty answer, and shows no row while the answer is missing', () => {
  expect(skills()).not.toContain('leading-snug')
  shell.answers.skills = { data: { skills: [], skillDiagnostics: [] } }
  expect(skills()).toContain('no skills')
})

it('lists a warning with the skill folder name, in the warning colour', () => {
  shell.answers.skills = {
    data: {
      skills: [],
      skillDiagnostics: [
        {
          type: 'warning',
          message: 'description is required',
          path: '/repo/.pi/skills/x/SKILL.md',
        },
      ],
    },
  }
  const markup = skills()
  expect(markup).toContain('description is required')
  expect(markup).toContain('>x </span>')
  expect(markup).toContain('text-amber-600')
  expect(markup).not.toContain('text-destructive')
})

it('lists an error with the file name of a loose file, in the error colour', () => {
  shell.answers.skills = {
    data: {
      skills: [],
      skillDiagnostics: [
        { type: 'error', message: 'no frontmatter', path: '/repo/.pi/skills/loose.md' },
      ],
    },
  }
  const markup = skills()
  expect(markup).toContain('no frontmatter')
  expect(markup).toContain('>loose.md </span>')
  expect(markup).toContain('text-destructive')
  expect(markup).not.toContain('text-amber-600')
})

it('shows the error text of a failed skills answer', () => {
  shell.answers.skills = { error: { message: 'No conversation' } }
  expect(skills()).toContain('No conversation')
})
