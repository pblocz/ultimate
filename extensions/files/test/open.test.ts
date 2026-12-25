import { link, mkdir, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { temp } from '@ultimate/test/helpers.ts'
import type { FileKind, FileRecord, OpenedFile } from '@ultimate/ext/files/api.ts'
import { inspectFile, openHandle, openRecord, registerInto } from '../registry.ts'

async function recordFor(
  path: string,
  kind: FileKind = 'preview',
): Promise<{
  env: { userHome: string; projectRoot: string }
  handles: Record<string, FileRecord>
  handle: string
  record: FileRecord
}> {
  const base = await temp('files-open-')
  const env = { userHome: join(base, 'home'), projectRoot: join(base, 'project') }
  const prepared = await inspectFile(path, kind, env)
  const handles: Record<string, FileRecord> = {}
  const facts = registerInto(handles, prepared, { conversation: ROOT_CONVERSATION_ID, kind }, 1)
  return { env, handles, handle: facts.handle, record: handles[facts.handle] }
}

async function read(opened: OpenedFile | undefined) {
  expect(opened).toBeDefined()
  const file = opened!
  const bytes = Buffer.alloc(file.size)
  let offset = 0
  while (offset < bytes.length) {
    const { bytesRead } = await file.file.read(bytes, offset, bytes.length - offset, offset)
    if (!bytesRead) break
    offset += bytesRead
  }
  await file.file.close()
  return bytes.subarray(0, offset).toString()
}

it('serves the current file at the recorded path after a rewrite and after a replacement', async () => {
  const base = await temp('files-live-')
  const path = join(base, 'live.txt')
  await writeFile(path, 'alpha')
  const { env, record } = await recordFor(path)

  const first = await openRecord(record, env)
  expect(first?.size).toBe(5)
  expect(first?.etag).toMatch(/^W\/".+"$/)
  expect(await read(first)).toBe('alpha')

  await writeFile(path, 'beta!!')
  const second = await openRecord(record, env)
  expect(second?.size).toBe(6)
  expect(second?.etag).not.toBe(first?.etag)
  expect(await read(second)).toBe('beta!!')

  const replacement = join(base, 'replacement.txt')
  await writeFile(replacement, 'gamma-now')
  await rename(replacement, path)
  const third = await openRecord(record, env)
  expect(third?.size).toBe(9)
  expect(third?.etag).not.toBe(second?.etag)
  expect(await read(third)).toBe('gamma-now')
})

it('sniffs a large file from its first 64 bytes only', async () => {
  const base = await temp('files-head-')
  const env = { userHome: join(base, 'home'), projectRoot: join(base, 'project') }
  const ebml = Buffer.from([0x1a, 0x45, 0xdf, 0xa3])
  const late = join(base, 'late.bin')
  await writeFile(late, Buffer.concat([ebml, Buffer.alloc(100), Buffer.from('webm')]))
  const early = join(base, 'early.webm')
  await writeFile(early, Buffer.concat([ebml, Buffer.from('webm'), Buffer.alloc(100)]))

  expect((await inspectFile(late, 'preview', env)).mimeType).toBe('application/octet-stream')
  expect((await inspectFile(early, 'preview', env)).mimeType).toBe('video/webm')
})

it('refuses a handle whose file or parent folder became a symlink elsewhere', async () => {
  const base = await temp('files-swap-')
  const path = join(base, 'file.txt')
  const other = join(base, 'other.txt')
  await writeFile(path, 'one')
  await writeFile(other, 'two')
  const swapped = await recordFor(path)

  await rm(path)
  await symlink(other, path)
  expect(await openRecord(swapped.record, swapped.env)).toBeUndefined()

  const folder = join(base, 'folder')
  const elsewhere = join(base, 'elsewhere')
  await mkdir(folder)
  await mkdir(elsewhere)
  const nested = join(folder, 'file.txt')
  await writeFile(nested, 'one')
  await writeFile(join(elsewhere, 'file.txt'), 'two')
  const moved = await recordFor(nested)

  await rename(folder, join(base, 'moved'))
  await symlink(elsewhere, folder)
  expect(await openRecord(moved.record, moved.env)).toBeUndefined()

  const folderPath = join(base, 'became-folder')
  await writeFile(folderPath, 'file')
  const became = await recordFor(folderPath)
  await rm(folderPath)
  await mkdir(folderPath)
  expect(await openRecord(became.record, became.env)).toBeUndefined()
})

it('refuses an unknown or malformed handle, a deleted file, and a send that became a hard link to secrets.json', async () => {
  const base = await temp('files-refuse-open-')
  const env = { userHome: join(base, 'home'), projectRoot: join(base, 'project') }
  await mkdir(join(env.userHome, '.ultimate'), { recursive: true })
  await mkdir(env.projectRoot, { recursive: true })
  const secrets = join(env.userHome, '.ultimate/secrets.json')
  await writeFile(secrets, '{"token":"x"}')

  expect(await openHandle({}, 'a'.repeat(32), env)).toBeUndefined()
  expect(await openHandle({}, 'short', env)).toBeUndefined()

  const missing = join(env.projectRoot, 'gone.txt')
  await writeFile(missing, 'gone')
  const prepared = await inspectFile(missing, 'preview', env)
  const missingHandles: Record<string, FileRecord> = {}
  const missingFacts = registerInto(
    missingHandles,
    prepared,
    { conversation: ROOT_CONVERSATION_ID, kind: 'preview' },
    1,
  )
  await rm(missing)
  expect(await openHandle(missingHandles, missingFacts.handle, env)).toBeUndefined()

  const sentPath = join(env.projectRoot, 'sent.txt')
  await writeFile(sentPath, 'safe')
  const sentPrepared = await inspectFile(sentPath, 'send', env)
  const sentHandles: Record<string, FileRecord> = {}
  const sentFacts = registerInto(
    sentHandles,
    sentPrepared,
    { conversation: ROOT_CONVERSATION_ID, kind: 'send' },
    1,
  )
  await rm(sentPath)
  await link(secrets, sentPath)
  expect(await openHandle(sentHandles, sentFacts.handle, env)).toBeUndefined()

  // A preview handle is refused as well when its path became a hard link to secrets.json.
  const previewPath = join(env.projectRoot, 'preview-link.txt')
  await writeFile(previewPath, 'safe')
  const previewPrepared = await inspectFile(previewPath, 'preview', env)
  const previewHandles: Record<string, FileRecord> = {}
  const previewFacts = registerInto(
    previewHandles,
    previewPrepared,
    { conversation: ROOT_CONVERSATION_ID, kind: 'preview' },
    1,
  )
  await rm(previewPath)
  await link(secrets, previewPath)
  expect(await openHandle(previewHandles, previewFacts.handle, env)).toBeUndefined()

  // A malformed key in the map is refused even when a record sits under it; a valid handle still opens.
  const validPath = join(env.projectRoot, 'valid.txt')
  await writeFile(validPath, 'valid')
  const validPrepared = await inspectFile(validPath, 'preview', env)
  const validHandles: Record<string, FileRecord> = {}
  const validFacts = registerInto(
    validHandles,
    validPrepared,
    { conversation: ROOT_CONVERSATION_ID, kind: 'preview' },
    1,
  )
  const malformedMap = { malformed: validHandles[validFacts.handle] }
  expect(await openHandle(malformedMap, 'malformed', env)).toBeUndefined()
  const validOpened = await openHandle(validHandles, validFacts.handle, env)
  expect(validOpened).toBeDefined()
  await validOpened?.file.close()
})
