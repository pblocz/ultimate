/**
 * File inspection, registration records and the race-free open: the work behind the `Files` service without a
 * transaction. All file I/O happens before a record write, and `open` refuses a path that changed to another file.
 */
import { randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { open, realpath, stat } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { basename } from 'node:path'
import { isDenied } from './deny.ts'
import type { FileRoots } from './deny.ts'
import { typeForFile } from './mime.ts'
import type {
  FileError,
  FileErrorCode,
  FileFacts,
  FileKind,
  FileRecord,
  OpenedFile,
  RegisterOptions,
} from './types.ts'

/** The read-only, non-waiting open used to register a path; it follows a symlink to the file. */
const READ_FLAGS = constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)

/** The read-only, non-waiting open that does not follow a final symlink, used to serve a recorded real path. */
export const OPEN_FLAGS = READ_FLAGS | (constants.O_NOFOLLOW ?? 0)

/** The most bytes read to sniff a file's type. */
const HEAD_BYTES = 64

/** A handle is 32 hex digits: 16 random bytes, 128 bits. */
const HANDLE = /^[0-9a-f]{32}$/

/** The facts of a file read before any record is written. */
export type PreparedFile = Pick<
  FileRecord,
  'path' | 'device' | 'inode' | 'size' | 'mtimeMs' | 'name' | 'mimeType'
>

/** An error a registration throws: its message and the code callers read. */
function fileError(code: FileErrorCode, message: string, cause?: unknown): FileError {
  const error = (
    cause === undefined ? new Error(message) : new Error(message, { cause })
  ) as FileError
  error.code = code
  return error
}

/** The first bytes of the opened file, up to `HEAD_BYTES`; a short read leaves zero bytes after the file's end. */
async function readHead(file: Pick<FileHandle, 'read'>, size: number) {
  const length = Math.min(size, HEAD_BYTES)
  const head = Buffer.alloc(length)
  await file.read(head, 0, length, 0)
  return head
}

/**
 * Read the file at absolute `path` for a registration of every kind: its real path, device, inode, size,
 * modification time, display name and MIME type. Refuses a missing path, an unreadable file, a non-regular file and a
 * file on the deny list; each refusal carries its code.
 */
export async function inspectFile(
  path: string,
  kind: FileKind,
  roots: FileRoots,
): Promise<PreparedFile> {
  let file: FileHandle
  try {
    file = await open(path, READ_FLAGS)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT' || code === 'ENOTDIR')
      throw fileError('not-found', `File not found: ${path}`, error)
    throw fileError('unreadable', `Cannot read file: ${path}`, error)
  }
  try {
    let info
    try {
      info = await file.stat()
    } catch (error) {
      // A stat failure on the opened descriptor means the file cannot be read now.
      throw fileError('unreadable', `Cannot read file: ${path}`, error)
    }
    if (!info.isFile()) throw fileError('not-file', `Not a regular file: ${path}`)
    let realPath: string
    try {
      realPath = await realpath(path)
    } catch (error) {
      // The path no longer resolves since it opened, so the file cannot be registered.
      throw fileError('unreadable', `Cannot read file: ${path}`, error)
    }
    if (await isDenied(realPath, { device: info.dev, inode: info.ino }, roots))
      throw fileError('protected', `This file is protected: ${path}`)
    let head: Buffer
    try {
      head = await readHead(file, info.size)
    } catch (error) {
      // A failed header read means the file cannot be read now.
      throw fileError('unreadable', `Cannot read file: ${path}`, error)
    }
    const name = basename(path)
    return {
      path: realPath,
      device: info.dev,
      inode: info.ino,
      size: info.size,
      mtimeMs: info.mtimeMs,
      name,
      mimeType: typeForFile(head, name).mimeType,
    }
  } finally {
    try {
      await file.close()
    } catch {
      // Closing after the outcome is known must not replace the reported result or error.
    }
  }
}

/** The weak validator of a file from its current size, modification time and inode. */
export function weakEtag(size: number, mtimeMs: number, inode: number) {
  return `W/"${size}-${mtimeMs}-${inode}"`
}

/**
 * Open the current file at `record`'s path. Refuses a path that no longer resolves to the recorded real path, a file
 * whose descriptor does not match the file at the path now, a non-regular file, a record that became denied, and
 * any open or read failure. The caller closes `file`; a refused file is closed here.
 */
export async function openRecord(
  record: FileRecord,
  roots: FileRoots,
): Promise<OpenedFile | undefined> {
  const path = record.path
  let file: FileHandle | undefined
  let opened: OpenedFile | undefined
  try {
    file = await open(path, OPEN_FLAGS)
    const info = await file.stat()
    if (!info.isFile()) return undefined
    const realPath = await realpath(path)
    if (realPath !== path) return undefined
    const atPath = await stat(path)
    if (!atPath.isFile() || atPath.dev !== info.dev || atPath.ino !== info.ino) return undefined
    if (await isDenied(realPath, { device: info.dev, inode: info.ino }, roots)) return undefined
    const head = await readHead(file, info.size)
    const type = typeForFile(head, record.name)
    const kept = file
    file = undefined
    opened = {
      file: kept,
      size: info.size,
      mtimeMs: info.mtimeMs,
      name: record.name,
      mimeType: type.mimeType,
      inline: type.inline,
      etag: weakEtag(info.size, info.mtimeMs, info.ino),
    }
  } catch {
    // Any open, stat, realpath, deny or read failure means the handle is refused.
  } finally {
    await file?.close().catch(() => {
      // Closing after refusing the handle must not replace the refusal.
    })
  }
  return opened
}

/** One new random handle: 16 random bytes as 32 hex digits. */
export function randomHandle() {
  return randomBytes(16).toString('hex')
}

/**
 * Write the record for `prepared` into the `handles` map and answer its facts. A preview of the same real path,
 * device and inode in the same conversation reuses its handle and updates only `lastReadAt`; every other
 * registration gets a fresh handle.
 */
export function registerInto(
  handles: Record<string, FileRecord>,
  prepared: PreparedFile,
  options: RegisterOptions,
  now = Date.now(),
  makeHandle: () => string = randomHandle,
): FileFacts {
  if (options.kind === 'preview') {
    const found = Object.entries(handles).find(
      ([, record]) =>
        record.kind === 'preview' &&
        record.conversation === options.conversation &&
        record.path === prepared.path &&
        record.inode === prepared.inode,
    )
    if (found) {
      const [handle, record] = found
      record.lastReadAt = now
      return { handle, name: record.name, size: record.size, mimeType: record.mimeType }
    }
  }
  let handle = makeHandle()
  while (Object.hasOwn(handles, handle)) handle = makeHandle()
  const record: FileRecord = {
    path: prepared.path,
    device: prepared.device,
    inode: prepared.inode,
    size: prepared.size,
    mtimeMs: prepared.mtimeMs,
    name: prepared.name,
    mimeType: prepared.mimeType,
    conversation: options.conversation,
    kind: options.kind,
    createdAt: now,
    ...(options.kind === 'preview' ? { firstReadAt: now, lastReadAt: now } : {}),
  }
  handles[handle] = record
  return { handle, name: record.name, size: record.size, mimeType: record.mimeType }
}

/** Look up `handle` in the `handles` map and open its current file, or answer undefined when it cannot be served. */
export async function openHandle(
  handles: Record<string, FileRecord>,
  handle: string,
  roots: FileRoots,
): Promise<OpenedFile | undefined> {
  if (!HANDLE.test(handle)) return undefined
  const record = Object.hasOwn(handles, handle) ? handles[handle] : undefined
  if (!record) return undefined
  return openRecord(record, roots)
}
