import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { afterAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import type { FileRecord } from '@ultimate/ext/files/api.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { post, temp } from '@ultimate/test/helpers.ts'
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
  agentCall: async ({ name, args }, { host, signal }) => {
    try {
      return { result: await host.invoke('file-preview', name, args, signal) }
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
  return {
    home,
    server: await extensionHarness({
      ultimateRoot: resolve('.'),
      projectRoot,
      userHome: home,
      home,
    }),
  }
}

const { home, server } = await start()
afterAll(() => server.close())

it('lists file-preview and the core files extension, and keeps file-preview.read user-only', async () => {
  const info = server.extensions.info()
  const preview = info.find((entry) => entry.name === 'file-preview')
  const files = info.find((entry) => entry.name === 'files')
  expect(preview?.actions).toEqual(['roots', 'list', 'read'])
  expect(ReadAction).toEqual({ extension: 'file-preview', name: 'read' })
  expect(files?.core).toBe(true)
  expect(files?.actions).toEqual(['check'])
  const result = await server.extensions.invoke(
    'read-probe',
    'agentRead',
    {},
    new AbortController().signal,
  )
  expect(result).toEqual({ error: 'file-preview/read is a user-only action' })
  // The Files panel's reads are for the person in the panel too.
  for (const [name, args] of [
    ['roots', null],
    ['list', { path: home }],
  ] as const)
    expect(
      await server.extensions.invoke(
        'read-probe',
        'agentCall',
        { name, args },
        new AbortController().signal,
      ),
    ).toEqual({ error: `file-preview/${name} is a user-only action` })
})

it('reads a temporary text file through the real files registry and records its handle in files.handles', async () => {
  const url = await server.web()
  const path = join(home, 'notes.md')
  const text = 'hello preview\n'
  await writeFile(path, text)

  const { status, data } = await post(url, '/api/extensions/file-preview/actions/read', {
    args: { path },
    conversationId: ROOT_CONVERSATION_ID,
  })
  expect(status).toBe(200)
  const result = data.result as { state: string; handle: string; text: string }
  expect(result).toMatchObject({
    state: 'text',
    path,
    text,
    size: text.length,
    handle: expect.stringMatching(/^[0-9a-f]{32}$/),
  })

  const token = server.extensions.doc('files.handles')
  if (!token) throw new Error('files.handles document is not exported')
  const handles = ((await server.harness.snapshot(token, ROOT_CONVERSATION_ID, context)) ??
    {}) as Record<string, FileRecord>
  expect(Object.keys(handles)).toEqual([result.handle])
  expect(handles[result.handle]).toMatchObject({
    kind: 'preview',
    conversation: ROOT_CONVERSATION_ID,
    name: 'notes.md',
    size: text.length,
  })
})
