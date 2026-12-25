import { link, mkdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { afterAll, expect, it, vi } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp } from '@ultimate/test/helpers.ts'
import type { FileRecord } from '@ultimate/ext/files/api.ts'
import { Handles } from '../server.ts'
import { registerInto } from '../registry.ts'

const probe = `
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { Files } from ${JSON.stringify(resolve('extensions/files/api.ts'))}
export default (host) => {
  host.need(Files)
  return { name: 'files-probe' }
}
export const actions = {
  register: (args, { host }) =>
    host.need(Files).register(args.path, { conversation: args.conversation, kind: args.kind }),
  registerIn: (args, { host }) =>
    host.harness().commit((tx) =>
      host.need(Files).registerIn(tx, args.path, {
        conversation: args.conversation,
        kind: args.kind,
      }), BACKGROUND_CONTEXT,
    ),
  open: async (args, { host }) => {
    const opened = await host.need(Files).open(args.handle)
    if (!opened) return null
    try {
      return {
        size: opened.size,
        name: opened.name,
        mimeType: opened.mimeType,
        inline: opened.inline,
        etag: opened.etag,
      }
    } finally {
      await opened.file.close()
    }
  },
}
`

async function start() {
  const home = await temp('ultimate-files-')
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate/extensions/files-probe'), { recursive: true })
  await writeFile(join(projectRoot, '.ultimate/extensions/files-probe/server.ts'), probe)
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web'] } }),
  )
  return extensionHarness({ ultimateRoot: resolve('.'), projectRoot, userHome: home, home })
}

const server = await start()
afterAll(() => server.close())

type Facts = { handle: string; name: string; size: number; mimeType: string }

const register = (path: string, conversation: number, kind: 'preview' | 'send'): Promise<Facts> =>
  server.extensions.invoke(
    'files-probe',
    'register',
    { path, conversation, kind },
    new AbortController().signal,
  ) as Promise<Facts>

const doc = () => {
  const token = server.extensions.doc('files.handles')
  if (!token) throw new Error('files.handles document is not exported')
  return token
}

const handles = async () =>
  ((await server.harness.snapshot(doc(), ROOT_CONVERSATION_ID, context)) ?? {}) as Record<
    string,
    FileRecord
  >

it('registers a readable regular file with a 128-bit handle and writes its record to files.handles on conversation 1', async () => {
  const base = await temp('files-register-')
  const path = join(base, 'notes.txt')
  const other = join(base, 'other.txt')
  await writeFile(path, 'calm file\n')
  await writeFile(other, 'another\n')

  const facts = await register(path, ROOT_CONVERSATION_ID, 'preview')
  const second = await register(other, ROOT_CONVERSATION_ID, 'preview')

  expect(facts).toEqual({
    handle: expect.stringMatching(/^[0-9a-f]{32}$/),
    name: 'notes.txt',
    size: 10,
    mimeType: 'text/plain',
  })
  expect(Buffer.from(facts.handle, 'hex')).toHaveLength(16)
  expect(second.handle).not.toBe(facts.handle)
  expect((await handles())[facts.handle]).toEqual({
    path: await realpath(path),
    device: expect.any(Number),
    inode: expect.any(Number),
    size: 10,
    mtimeMs: expect.any(Number),
    name: 'notes.txt',
    mimeType: 'text/plain',
    conversation: ROOT_CONVERSATION_ID,
    kind: 'preview',
    createdAt: expect.any(Number),
    firstReadAt: expect.any(Number),
    lastReadAt: expect.any(Number),
  })
})

it('refuses a missing path and a folder with their messages, and writes no record', async () => {
  const base = await temp('files-refuse-')
  const missing = join(base, 'absent.txt')
  const folder = join(base, 'folder')
  await mkdir(folder)

  const before = await handles()
  await expect(register(missing, ROOT_CONVERSATION_ID, 'preview')).rejects.toMatchObject({
    message: `File not found: ${missing}`,
    code: 'not-found',
  })
  expect(await handles()).toEqual(before)
  await expect(register(folder, ROOT_CONVERSATION_ID, 'preview')).rejects.toMatchObject({
    message: `Not a regular file: ${folder}`,
    code: 'not-file',
  })
  expect(await handles()).toEqual(before)
})

it('reuses a preview handle for the same real path and inode in one conversation and updates only its last read time', async () => {
  const base = await temp('files-reuse-')
  const path = join(base, 'same.txt')
  await writeFile(path, 'one\n')
  const otherConversation = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id

  const first = await register(path, ROOT_CONVERSATION_ID, 'preview')
  expect(first.name).toBe(basename(path))
  const before = (await handles())[first.handle]
  await server.harness.commit(async (tx) => {
    const map = await tx.doc(doc(), ROOT_CONVERSATION_ID)
    ;(map[first.handle] as unknown as FileRecord).lastReadAt = 0
  }, context)

  const now = vi.spyOn(Date, 'now').mockReturnValue(7_777)
  try {
    expect(await register(path, ROOT_CONVERSATION_ID, 'preview')).toEqual(first)
  } finally {
    now.mockRestore()
  }
  const after = (await handles())[first.handle]
  expect(after.lastReadAt).toBe(7_777)
  expect(after).toEqual({ ...before, lastReadAt: 7_777 })

  const other = await register(path, otherConversation, 'preview')
  expect(other.handle).not.toBe(first.handle)

  const sent = await register(path, ROOT_CONVERSATION_ID, 'send')
  expect(sent.handle).not.toBe(first.handle)
  const sentRecord = (await handles())[sent.handle]
  expect(sentRecord.kind).toBe('send')
  expect(sentRecord.firstReadAt).toBeUndefined()
  expect(sentRecord.lastReadAt).toBeUndefined()
  const sentAgain = await register(path, ROOT_CONVERSATION_ID, 'send')
  expect(sentAgain.handle).not.toBe(sent.handle)

  const replacement = join(base, 'replacement.txt')
  await writeFile(replacement, 'two\n')
  await rm(path)
  await rename(replacement, path)
  const replaced = await register(path, ROOT_CONVERSATION_ID, 'preview')
  expect(replaced.handle).not.toBe(first.handle)

  const sendFirstPath = join(base, 'send-first.txt')
  await writeFile(sendFirstPath, 'first send\n')
  const sendFirst = await register(sendFirstPath, ROOT_CONVERSATION_ID, 'send')
  const previewAfter = await register(sendFirstPath, ROOT_CONVERSATION_ID, 'preview')
  expect(previewAfter.handle).not.toBe(sendFirst.handle)

  const hardPath = join(base, 'hard-preview.txt')
  await link(path, hardPath)
  const hardPreview = await register(hardPath, ROOT_CONVERSATION_ID, 'preview')
  expect(hardPreview.handle).not.toBe(previewAfter.handle)
  expect(hardPreview.handle).not.toBe(replaced.handle)
})

it('defines the files.handles document on conversation 1 without checkpointing', () => {
  expect(Handles.definition.kind).toBe('files.handles')
  expect(Handles.definition.version).toBe(1)
  expect(Handles.definition.scope).toBe('conversation')
  expect(Handles.definition.history).toBe('latest')
  expect(Handles.definition.fork).toBe('initial')
  expect(
    (
      Handles.definition as unknown as {
        checkpointWhen: (state: unknown, ops: unknown, info: unknown) => boolean
      }
    ).checkpointWhen({}, [], { deltasSinceBase: 0 }),
  ).toBe(false)
  expect((Handles.definition as unknown as { initial: () => unknown }).initial()).toEqual({})
})

it('writes a record inside the caller transaction from registerIn', async () => {
  const base = await temp('files-register-in-')
  const path = join(base, 'inside.txt')
  await writeFile(path, 'inside\n')
  const facts = (await server.extensions.invoke(
    'files-probe',
    'registerIn',
    { path, conversation: ROOT_CONVERSATION_ID, kind: 'preview' },
    new AbortController().signal,
  )) as Facts
  expect(facts).toEqual({
    handle: expect.stringMatching(/^[0-9a-f]{32}$/),
    name: 'inside.txt',
    size: 7,
    mimeType: 'text/plain',
  })
  expect((await handles())[facts.handle]).toMatchObject({
    path: await realpath(path),
    name: 'inside.txt',
    conversation: ROOT_CONVERSATION_ID,
    kind: 'preview',
  })
})

it('opens a registered handle through the Files service and refuses an unknown one', async () => {
  const base = await temp('files-open-service-')
  const path = join(base, 'open.txt')
  await writeFile(path, 'hello')
  const facts = await register(path, ROOT_CONVERSATION_ID, 'preview')
  const opened = await server.extensions.invoke(
    'files-probe',
    'open',
    { handle: facts.handle },
    new AbortController().signal,
  )
  expect(opened).toEqual({
    size: 5,
    name: 'open.txt',
    mimeType: 'text/plain',
    inline: false,
    etag: expect.stringMatching(/^W\/".+"$/),
  })
  expect(
    await server.extensions.invoke(
      'files-probe',
      'open',
      { handle: 'a'.repeat(32) },
      new AbortController().signal,
    ),
  ).toBeNull()
})

it('writes a fresh handle when a generated handle is already taken', () => {
  const records: Record<string, FileRecord> = {}
  const prepared = {
    path: '/tmp/a.txt',
    device: 1,
    inode: 2,
    size: 1,
    mtimeMs: 1,
    name: 'a.txt',
    mimeType: 'text/plain',
  }
  const options = { conversation: ROOT_CONVERSATION_ID, kind: 'send' as const }
  const first = registerInto(records, prepared, options, 1, () => 'a'.repeat(32))
  const candidates = ['a'.repeat(32), 'b'.repeat(32)]
  let index = 0
  const second = registerInto(records, prepared, options, 2, () => candidates[index++])
  expect(first.handle).toBe('a'.repeat(32))
  expect(second.handle).toBe('b'.repeat(32))
})
