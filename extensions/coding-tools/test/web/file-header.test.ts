import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import { provide } from '@/sdk/types.ts'
import type { ToolCallView } from '@/sdk/types.ts'

/** The installed web facets, and what the preview control of each card asked for. */
const state = vi.hoisted(() => ({
  records: [] as ExtensionRecord[],
  seen: [] as { path: string; label: string }[],
}))

vi.mock('@/sdk/hooks.ts', async () => ({
  ExtensionNameContext: (await import('react')).createContext<string | undefined>(undefined),
  useExtensions: () => state.records,
  useSystem: () => undefined,
}))
vi.mock('@/sdk', async () => {
  const types = await import('@/sdk/types.ts')
  return {
    api: { action: () => new Promise(() => {}) },
    cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    definePoint: types.definePoint,
    defineWebExtension: types.defineWebExtension,
    formatBytes: (bytes: number) => `${bytes} B`,
    provide: types.provide,
    Provided: (await import('@/app/boundary.tsx')).Provided,
    shortenPath: (path: string) => path.split('/').at(-1) ?? path,
    useConversation: () => undefined,
    useStore: () => undefined,
    useToolDuration: () => undefined,
  }
})

const { default: codingTools } = await import('../../web.tsx')
const { FilePreview } = await import('../../ui.tsx')

const tools = codingTools.tools as Record<string, (props: { call: ToolCallView }) => unknown>

/** The extension that previews a file: its control names the path the card gave it. */
const previewer: ExtensionRecord = {
  name: 'file-preview',
  version: 1,
  loading: false,
  extension: {
    provides: [
      provide(FilePreview, (input) => {
        state.seen.push(input)
        return createElement('button', { 'data-preview': input.path, type: 'button' }, input.label)
      }),
    ],
  },
}

const render = (
  name: string,
  args: ToolCallView['args'],
  status: ToolCallView['status'] = 'done',
) =>
  renderToStaticMarkup(
    createElement(tools[name] as never, {
      call: { id: 'c1', name, args, status, output: 'one\ntwo\n', images: [], diagnostics: [] },
    }),
  )

/** The card's header row: a toggle, then the path's own control, then a toggle with the rest of the row. */
const TOGGLE = /data-slot="collapsible-trigger"[^>]*>(?:(?!<\/button>)[\s\S])*/

it('shows the path as a control of its own on the read, write and edit cards', () => {
  state.records = [previewer]
  const cards: [string, ToolCallView['args'], string][] = [
    ['read', { path: '/repo/src/a.ts' }, '2 lines'],
    ['write', { path: '/repo/src/a.ts', content: 'one\ntwo\n' }, '2 lines'],
    ['edit', { path: '/repo/src/a.ts', edits: [{ oldText: 'one', newText: 'uno' }] }, '+1'],
  ]
  for (const [name, args, fact] of cards) {
    state.seen = []
    const html = render(name, args)
    // The control carries the real path; the label it draws is the shortened one.
    expect(state.seen).toEqual([{ path: '/repo/src/a.ts', label: 'a.ts' }])
    expect(html).toContain('data-preview="/repo/src/a.ts"')
    expect(html).toContain('>a.ts<')
    // The tool's name and its facts stay on the header.
    expect(html).toContain(`>${name}<`)
    expect(html).toContain(fact)
    // A button cannot hold another button: the control never sits inside a toggle.
    expect(html).not.toMatch(new RegExp(`${TOGGLE.source}data-preview`))
    // The rest of the row still folds the card: two toggles, and the facts sit in the second one.
    expect(html.match(/data-slot="collapsible-trigger"/g)).toHaveLength(2)
    expect(html).toMatch(new RegExp(`${TOGGLE.source}${fact.replace(/[+]/g, '\\+')}`))
  }
})

it('keeps the range of a read beside the path, in the row', () => {
  state.records = [previewer]
  const html = render('read', { path: '/repo/src/a.ts', limit: 3, offset: 2 })
  expect(html).toContain('data-preview="/repo/src/a.ts"')
  expect(html).toContain(':2-4')
  // The range is not part of the path control: a click on it folds the card instead.
  expect(html).not.toMatch(new RegExp('data-preview="[^"]*"[^>]*>(?:(?!</button>)[\\s\\S])*:2-4'))
})

it('shows the skill a read loads beside the path, both as controls of the row', () => {
  state.records = [previewer]
  state.seen = []
  // A skill read with a range shows the skill and the path, and never the range the tool asked for.
  const html = render('read', { path: '/repo/src/branch-work/SKILL.md', limit: 3, offset: 2 })
  expect(state.seen).toEqual([{ path: '/repo/src/branch-work/SKILL.md', label: 'SKILL.md' }])
  expect(html).toContain('>skill<')
  expect(html).toContain('>branch-work<')
  expect(html).toContain('data-preview="/repo/src/branch-work/SKILL.md"')
  expect(html).not.toContain(':2-4')
})

it('keeps the facts and the chevron whole beside a long path', () => {
  state.records = [previewer]
  state.seen = []
  const long = `/repo/${'a/'.repeat(120)}file.ts`
  const html = render('read', { path: long })
  expect(state.seen).toEqual([{ path: long, label: 'file.ts' }])
  // A markup check: the second toggle keeps at least the width of its facts and chevron, so they never clip out of the
  // card. The truncation itself is a browser check (a very long path at phone width).
  const second = html.match(/data-slot="collapsible-trigger"[^>]*class="([^"]*)"/g) ?? []
  expect(second.at(-1)).toContain('min-w-max')
  expect(html).toContain('lucide-chevron-right')
})

it('keeps the header it has today while no extension previews a file', () => {
  state.records = []
  // A read: its path and its range in the one toggle.
  const read = render('read', { path: '/repo/src/a.ts', limit: 3, offset: 2 })
  expect(read).not.toContain('data-preview')
  expect(read.match(/data-slot="collapsible-trigger"/g)).toHaveLength(1)
  expect(read).toMatch(new RegExp(`${TOGGLE.source}a\\.ts`))
  expect(read).toContain(':2-4')
  expect(read).toContain('>read<')
  expect(read).toContain('2 lines')

  // A skill read: the skill in brand before its path, with no range.
  const skill = render('read', { path: '/repo/src/branch-work/SKILL.md', limit: 3 })
  expect(skill).toContain('text-brand')
  expect(skill).toContain(' · SKILL.md')
  expect(skill).not.toContain(':1-3')

  // A write and an edit: the name, the path and the facts in one toggle.
  for (const name of ['write', 'edit']) {
    const html = render(name, { path: '/repo/src/a.ts', content: 'one\ntwo\n' })
    expect(html).not.toContain('data-preview')
    expect(html).toMatch(new RegExp(`${TOGGLE.source}a\\.ts`))
    expect(html).toContain(`>${name}<`)
  }
  expect(
    render('edit', { path: '/repo/src/a.ts', edits: [{ oldText: 'a', newText: 'b' }] }),
  ).toContain('+1')
})

it('keeps the shimmering verb of a file card that has no path yet', () => {
  state.records = []
  for (const name of ['write', 'edit'])
    expect(render(name, {}, 'streaming')).toContain(`${name === 'write' ? 'writing' : 'editing'}…`)
})
