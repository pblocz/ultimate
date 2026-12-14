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
  name: 'files',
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

const render = (name: string, args: ToolCallView['args']) =>
  renderToStaticMarkup(
    createElement(tools[name] as never, {
      call: {
        id: 'c1',
        name,
        args,
        status: 'done',
        output: 'one\ntwo\n',
        images: [],
        diagnostics: [],
      },
    }),
  )

/** The card's header row: a toggle, then the path's own control, then a toggle with the facts and the chevron. */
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
  }
})

it('keeps the header it has today while no extension previews a file', () => {
  state.records = []
  const html = render('read', { path: '/repo/src/a.ts' })
  expect(html).not.toContain('data-preview')
  // The path stays inside the one toggle, with the name and the facts.
  expect(html).toMatch(new RegExp(`${TOGGLE.source}a\\.ts`))
  expect(html).toContain('>read<')
  expect(html).toContain('2 lines')
})
