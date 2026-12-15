/**
 * Saving a definition's tool lists: `definitions` tells ordinary and deferred tools apart, and a save writes
 * `deferredTools` and `denyTools` or refuses an overlay that would drop an entry its base sets.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ModelRuntime } from '@earendil-works/pi-coding-agent'
import { afterEach, expect, it } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { saveOverlay } from '@ultimate/lib/agents.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { actions } from '../server.ts'

const directories: string[] = []
afterEach(async () => {
  for (const path of directories.splice(0)) await removeTemp(path)
})

/** A host over temporary folders, enough for `definitions`, `definition` and `saveDefinition`. */
async function fixture() {
  const root = await temp('ultimate-tool-controls-')
  directories.push(root)
  const ultimateRoot = join(root, 'builtin')
  const userHome = join(root, 'home')
  const projectRoot = join(root, 'project')
  await mkdir(join(ultimateRoot, 'agents'), { recursive: true })
  await mkdir(join(userHome, '.ultimate/agents'), { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  const modelRuntime = await ModelRuntime.create()
  let main = { tools: [], deferred: [] } as {
    model?: { provider: string; modelId: string }
    thinkingLevel?: string
    tools: { name: string; description: string; deferred?: boolean }[]
    deferred: { name: string; description: string; deferred?: boolean }[]
  }
  const host = {
    ultimateRoot,
    projectRoot,
    userHome,
    modelRuntime,
    agentFolders: () => [],
    skills: () => ({ skills: [], diagnostics: [] }),
    harness: () => ({
      conversation: async () => ({ agent: async () => main }),
    }),
  }
  const ctx = { host } as unknown as ActionContext
  const base = join(ultimateRoot, 'agents/helper.md')
  const user = join(userHome, '.ultimate/agents/helper.md')
  const definition = (fields: string) =>
    `---\nname: helper\ndescription: Helps\n${fields}\n---\nHelp.\n`
  const save = (frontmatter: Record<string, unknown>, instructions = 'Help.'): Promise<unknown> =>
    actions.saveDefinition(
      {
        name: 'helper',
        scope: 'user',
        frontmatter: { description: 'Helps', ...frontmatter },
        instructions,
      },
      ctx,
    )
  const shown = () => actions.definition({ name: 'helper' }, ctx)
  return {
    ctx,
    host,
    modelRuntime,
    base,
    user,
    definition,
    save,
    shown,
    setMain: (next: typeof main) => {
      main = next
    },
  }
}

it('tells the deferred tools apart from the ordinary tools in discovery', async () => {
  const f = await fixture()
  f.setMain({
    model: { provider: 'faux', modelId: 'faux-1' },
    thinkingLevel: 'high',
    tools: [
      { name: 'read', description: 'Read files' },
      // A deferred tool the main conversation has loaded is offered in `tools`, flagged `deferred`.
      { name: 'branch', description: 'Start a branch', deferred: true },
      { name: 'subagent', description: 'Start a child' },
    ],
    deferred: [
      { name: 'compact', description: 'Compact the conversation', deferred: true },
      { name: 'remember', description: 'Save a memory', deferred: true },
    ],
  })
  const found = await actions.definitions(null, f.ctx)
  expect(found.main.tools).toEqual([
    { name: 'read', description: 'Read files' },
    { name: 'subagent', description: 'Start a child' },
  ])
  expect(found.main.deferredTools).toEqual([
    { name: 'branch', description: 'Start a branch' },
    { name: 'compact', description: 'Compact the conversation' },
    { name: 'remember', description: 'Save a memory' },
  ])
  expect(found.main).toMatchObject({
    model: { provider: 'faux', modelId: 'faux-1' },
    thinking: 'high',
  })
})

it('writes deferredTools, clears it with an empty list, and keeps it when the field is omitted', async () => {
  const f = await fixture()
  await writeFile(f.user, f.definition('deferredTools: [branch]'))
  await f.save({ description: 'Helps more', deferredTools: [] })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\ndescription: Helps more\ndeferredTools: []\n---\n\nHelp.\n',
  )
  expect(await f.shown()).toMatchObject({ definition: { deferredTools: [] } })
  expect((await f.shown()).raw).toContain('deferredTools: []')

  // An omitted deferredTools keeps the list discovery read.
  await writeFile(f.user, f.definition('deferredTools: [branch]'))
  await f.save({ description: 'Helps more' })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\ndescription: Helps more\ndeferredTools: [branch]\n---\n\nHelp.\n',
  )
  expect(await f.shown()).toMatchObject({ definition: { deferredTools: ['branch'] } })

  // Ticking another deferred tool writes both names.
  await f.save({ description: 'Helps more', deferredTools: ['branch', 'remember'] })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\ndescription: Helps more\ndeferredTools: [branch, remember]\n---\n\nHelp.\n',
  )
  expect(await f.shown()).toMatchObject({
    definition: { deferredTools: ['branch', 'remember'] },
  })

  // A value that is not a list of names writes nothing.
  await expect(f.save({ deferredTools: 'branch' })).rejects.toThrow(
    'deferredTools must be a list of tool names',
  )
  await expect(f.save({ deferredTools: ['branch', 1] })).rejects.toThrow(
    'deferredTools must be a list of tool names',
  )
  // The malformed list is refused before the project setup check.
  await expect(
    actions.saveDefinition(
      {
        name: 'helper',
        scope: 'project',
        frontmatter: { description: 'Helps', deferredTools: ['branch', 1] },
        instructions: 'Help.',
      },
      f.ctx,
    ),
  ).rejects.toThrow('deferredTools must be a list of tool names')
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\ndescription: Helps more\ndeferredTools: [branch, remember]\n---\n\nHelp.\n',
  )
})

it('saves a new definition that names no deferredTools', async () => {
  const f = await fixture()
  await f.save({ description: 'New helper' })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\ndescription: New helper\n---\n\nHelp.\n',
  )
  expect(await f.shown()).toMatchObject({ definition: { description: 'New helper' } })
  expect((await f.shown()).definition).not.toHaveProperty('deferredTools')
})

it('keeps a denyTools list in the saved file with the tools list', async () => {
  const f = await fixture()
  await writeFile(f.user, f.definition('tools: [read]\ndenyTools: [agent_message]'))
  await f.save({ description: 'Reads only', tools: ['read'], denyTools: ['agent_message'] })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\ndescription: Reads only\ntools: [read]\ndenyTools: [agent_message]\n---\n\nHelp.\n',
  )
  expect(await f.shown()).toMatchObject({
    definition: { tools: ['read'], denyTools: ['agent_message'] },
  })
})

it('writes a deferred tool the base does not name into the overlay file alone', async () => {
  const f = await fixture()
  const baseText = f.definition('deferredTools: [branch]')
  await writeFile(f.base, baseText)
  await writeFile(f.user, '---\nname: helper\naddTools: []\n---\n')
  await f.save({ description: 'Helps', deferredTools: ['branch', 'remember'], denyTools: [] })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\naddTools: []\ndeferredTools: [remember]\n---\n',
  )
  expect(await readFile(f.base, 'utf8')).toBe(baseText)
  expect(await f.shown()).toMatchObject({
    definition: { deferredTools: ['branch', 'remember'], overlays: [f.user] },
  })
})

it('saves an overlay over a base that names no deferred tools', async () => {
  const f = await fixture()
  const baseText = f.definition('')
  await writeFile(f.base, baseText)
  await writeFile(f.user, '---\nname: helper\naddTools: []\n---\n')
  await f.save({ description: 'Helps more' })
  expect(await readFile(f.user, 'utf8')).toBe(
    '---\nname: helper\naddTools: []\ndescription: Helps more\n---\n',
  )
  expect(await readFile(f.base, 'utf8')).toBe(baseText)
})

it('refuses an overlay form that omits deferredTools when its base names one', async () => {
  const f = await fixture()
  const baseText = f.definition('deferredTools: [branch]')
  const overlayText = '---\nname: helper\naddTools: []\n---\n'
  await writeFile(f.base, baseText)
  await writeFile(f.user, overlayText)
  await expect(
    saveOverlay(f.host, f.modelRuntime, 'user', 'helper', { description: 'Helps' }, 'Help.'),
  ).rejects.toThrow(
    `An overlay cannot drop branch from deferredTools: edit ${f.base}, or Duplicate helper`,
  )
  expect(await readFile(f.user, 'utf8')).toBe(overlayText)
  expect(await readFile(f.base, 'utf8')).toBe(baseText)
})

it('refuses an overlay save that drops a base deferred or denied entry and writes nothing', async () => {
  const f = await fixture()
  const baseText = f.definition('deferredTools: [branch]\ndenyTools: [workspace]')
  const overlayText = '---\nname: helper\naddTools: []\n---\n'
  await writeFile(f.base, baseText)
  await writeFile(f.user, overlayText)

  await expect(
    f.save({ description: 'Helps', deferredTools: [], denyTools: ['workspace'] }),
  ).rejects.toThrow(
    `An overlay cannot drop branch from deferredTools: edit ${f.base}, or Duplicate helper`,
  )
  expect(await readFile(f.user, 'utf8')).toBe(overlayText)
  expect(await readFile(f.base, 'utf8')).toBe(baseText)

  await expect(
    f.save({ description: 'Helps', deferredTools: ['branch'], denyTools: [] }),
  ).rejects.toThrow(`An overlay cannot allow workspace again: edit ${f.base}, or Duplicate helper`)
  expect(await readFile(f.user, 'utf8')).toBe(overlayText)
  expect(await readFile(f.base, 'utf8')).toBe(baseText)

  // Several dropped names read as one list in the message.
  const twoText = f.definition('deferredTools: [branch, remember]\ndenyTools: [workspace]')
  await writeFile(f.base, twoText)
  await expect(
    f.save({ description: 'Helps', deferredTools: [], denyTools: ['workspace'] }),
  ).rejects.toThrow(
    `An overlay cannot drop branch, remember from deferredTools: edit ${f.base}, or Duplicate helper`,
  )
  expect(await readFile(f.user, 'utf8')).toBe(overlayText)
  expect(await readFile(f.base, 'utf8')).toBe(twoText)
})
