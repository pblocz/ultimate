/** The branch settings point: what `register` accepts, the text it gives the `branch` tool, and a release. */
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { BranchSetting } from '@ultimate/ext/coding-workflow/api.ts'
import { settingsWrap } from '@ultimate/ext/coding-workflow/branch.ts'
import { settingsService } from '@ultimate/ext/coding-workflow/settings.ts'

/** A host with the process resources and the release callbacks the point uses. */
function fixture() {
  const resources = new Map<string, unknown>()
  const releasers: (() => Promise<void>)[] = []
  const host = {
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: (callback: () => Promise<void>) => void releasers.push(callback),
  } as unknown as ExtensionHost
  const service = settingsService(host)
  const wrap = settingsWrap(host)
  if (!('tool' in wrap)) throw new Error('Expected a tool wrap')
  /** The `settings` description the `branch` tool has after an agent resolution now. */
  const text = () => {
    const tool = wrap.wrap({ name: 'branch' } as Parameters<typeof wrap.wrap>[0]) as unknown as {
      parameters: { properties: { settings: { description: string } } }
    }
    return tool.parameters.properties.settings.description
  }
  const release = () => Promise.all(releasers.map((callback) => callback()))
  return { service, text, release }
}

const entry = (key: string, text = `the ${key}`): BranchSetting => ({
  key,
  text,
  parse: async (value) => value,
})

it('lists each registered setting in the tool text, until its remover runs', () => {
  const f = fixture()
  expect(f.text()).toBe('No branch settings are available.')
  const removeTask = f.service.register(entry('task', 'A ledger task ID, such as ULT-1'))
  const removeNotes = f.service.register(entry('notes'))
  expect(f.text().split('\n').slice(1)).toEqual([
    'task: A ledger task ID, such as ULT-1',
    'notes: the notes',
  ])
  removeTask()
  expect(f.text().split('\n').slice(1)).toEqual(['notes: the notes'])
  removeNotes()
  expect(f.text()).toBe('No branch settings are available.')
})

it('refuses a second registration of a key', () => {
  const f = fixture()
  f.service.register(entry('task'))
  expect(() => f.service.register(entry('task'))).toThrow(
    'Branch setting task is already registered',
  )
})

it('empties the list on release; an old remover then does nothing, and the key registers again', async () => {
  const f = fixture()
  const remove = f.service.register(entry('task'))
  await f.release()
  expect(f.text()).toBe('No branch settings are available.')
  expect(() => remove()).not.toThrow()
  f.service.register(entry('task', 'again'))
  // The old remover leaves the new registration in place.
  remove()
  expect(f.text().split('\n').slice(1)).toEqual(['task: again'])
})
