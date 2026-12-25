import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { ReadAction } from '../refs.ts'

const probe = `
export const actions = {
  agentRead: async (_args, { host, signal }) => {
    try {
      return { result: await host.invoke('file-preview', 'read', { path: 'README.md' }, signal) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  },
}
export default { name: 'read-probe' }
`

async function start() {
  const home = await temp('ultimate-rename-')
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate/extensions/read-probe'), { recursive: true })
  await writeFile(join(projectRoot, '.ultimate/extensions/read-probe/server.ts'), probe)
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web'] } }),
  )
  return extensionHarness({ ultimateRoot: resolve('.'), projectRoot, userHome: home, home })
}

const server = await start()
afterAll(() => server.close())

it('lists file-preview and the core files extension, and keeps file-preview.read user-only', async () => {
  const info = server.extensions.info()
  const preview = info.find((entry) => entry.name === 'file-preview')
  const files = info.find((entry) => entry.name === 'files')
  expect(preview?.actions).toEqual(['read'])
  expect(ReadAction).toEqual({ extension: 'file-preview', name: 'read' })
  expect(files?.core).toBe(true)
  expect(files?.actions).toEqual([])
  const result = await server.extensions.invoke(
    'read-probe',
    'agentRead',
    {},
    new AbortController().signal,
  )
  expect(result).toEqual({ error: 'file-preview/read is a user-only action' })
})
