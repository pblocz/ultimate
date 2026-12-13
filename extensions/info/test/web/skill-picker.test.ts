/**
 * ⌘K → Run a skill offers the skills of the shown conversation's folder, from prompt's `skills` action; the system
 * information carries none of them.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { SystemInfo } from '@ultimate/shared/protocol.ts'

const shell = vi.hoisted(() => ({
  offered: [] as string[],
  answer: {} as { data?: unknown },
  system: {} as Partial<SystemInfo>,
}))
vi.mock('@/sdk', () => ({
  defineWebExtension: (definition: unknown) => definition,
  fillComposer: () => {},
  useAction: () => shell.answer,
  useDialog: () => [true, () => {}],
  useSystem: () => shell.system,
  useUltimate: () => ({ conversationId: 2, focusComposer: () => {} }),
}))
// A portal renders nothing on the server, and cmdk filters rows: the dialog renders in place and each row reports its
// name as the one the picker offers.
const pass = ({ children }: { children?: unknown }) => children ?? null
vi.mock('@/components/ui/dialog', () => ({
  Dialog: pass,
  DialogContent: pass,
  DialogDescription: pass,
  DialogTitle: pass,
}))
vi.mock('@/components/ui/command', () => ({
  Command: pass,
  CommandEmpty: pass,
  CommandInput: () => null,
  CommandList: pass,
  CommandItem: ({ value }: { value: string }) => {
    shell.offered.push(value)
    return null
  },
}))
const { SkillPicker } = await import('../../skill-picker.tsx')

const offered = () => {
  shell.offered = []
  renderToStaticMarkup(createElement(SkillPicker))
  return shell.offered
}

beforeEach(() => {
  shell.answer = {}
})

it("offers the shown conversation's skills, which the system information no longer carries", () => {
  shell.answer = {
    data: {
      skills: [
        {
          name: 'inspect',
          description: 'Inspect the project',
          path: '/repo/.pi/skills/inspect/SKILL.md',
          scope: 'project',
          overrides: [],
        },
        {
          name: 'style',
          description: 'House style',
          path: '/home/user/.ultimate/skills/style/SKILL.md',
          scope: 'user',
          overrides: [],
        },
      ],
      skillDiagnostics: [],
    },
  }
  expect(offered()).toEqual(['inspect', 'style'])
  expect(shell.system).not.toHaveProperty('skills')
})

it('offers nothing until the answer arrives', () => {
  expect(offered()).toEqual([])
})
