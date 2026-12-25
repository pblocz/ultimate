/** File previews: the read the dialog shows, by path, and the decision about whether a file's bytes are text. */
import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readFolders } from '@ultimate/lib/folders-settings.ts'
import { MAX_BYTES, MAX_IMAGE_BYTES } from './limits.ts'
import { ReadAction } from './refs.ts'
import type { FileRead } from './refs.ts'

export default { name: 'file-preview' }

/** The actions an agent may not call: the preview reads a file for the person who clicks its path. */
export const userActions = ['read']

/** `path` as the file it names: `~/` against `home`, an absolute path as written, any other against `cwd`. */
export function absolutePath(path: string, cwd: string, home: string) {
  if (path === '~') return home
  if (path.startsWith('~/')) return join(home, path.slice(2))
  return isAbsolute(path) ? path : resolve(cwd, path)
}

/**
 * The text of the bytes read: all of them, or the bytes before a character the cut left incomplete. Streaming decoding
 * holds that character back and refuses any other byte that is not UTF-8, and a NUL byte means not text.
 */
export function textOf(bytes: Uint8Array, cut: boolean): string | undefined {
  if (bytes.includes(0)) return undefined
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: cut })
  } catch {
    // Fatal decoding refuses bytes that are not UTF-8, which is what makes a file not text.
    return undefined
  }
}

/** An open file and what its handle says about it. */
export type Opened = { handle: Pick<FileHandle, 'read' | 'stat' | 'close'> }

/** The bytes each image type starts with: PNG, JPEG, GIF87a, GIF89a, and the RIFF and WEBP marks of a WebP file. */
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG = [0xff, 0xd8, 0xff]
const GIF87 = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]
const GIF89 = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]
const RIFF = [0x52, 0x49, 0x46, 0x46]
const WEBP = [0x57, 0x45, 0x42, 0x50]

/** Whether `bytes` carry `signature` starting at `at`. */
function matches(bytes: Uint8Array, signature: readonly number[], at = 0) {
  return signature.every((byte, index) => bytes[at + index] === byte)
}

/**
 * The MIME type of the PNG, JPEG, WebP or GIF whose bytes start with `bytes`, decided by content and not by name; any
 * other bytes answer undefined.
 */
export function imageMimeType(bytes: Uint8Array): string | undefined {
  if (matches(bytes, PNG)) return 'image/png'
  if (matches(bytes, JPEG)) return 'image/jpeg'
  if (matches(bytes, GIF87) || matches(bytes, GIF89)) return 'image/gif'
  if (matches(bytes, RIFF) && matches(bytes, WEBP, 8)) return 'image/webp'
  return undefined
}

/** Whether a failed open with `code` means no file is there to preview; any other code is a failure to report. */
export function missingCode(code: string | undefined) {
  return code === 'ENOENT' || code === 'ENOTDIR' || code === 'EACCES'
}

/**
 * How the preview opens a file: read-only and never waiting, so a named pipe with no writer answers at once instead of
 * parking a worker. The handle's own type decides whether it is a file.
 */
export const openFlags = constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)

/** The file at `path`, or undefined when there is none to read: it is gone, or it cannot be read. */
export async function openFile(path: string, opener: typeof open = open) {
  return opener(path, openFlags).catch((error: NodeJS.ErrnoException) => {
    if (missingCode(error.code)) return undefined
    throw error
  })
}

/**
 * Fill `buffer` up to `length` bytes from the start of the file, in as many reads as the file gives; an end of the file
 * before `length` stops it. Returns the number of bytes read.
 */
async function readBytes(handle: Opened['handle'], buffer: Buffer, length: number) {
  let offset = 0
  do {
    const { bytesRead } = await handle.read(buffer, offset, length - offset, offset)
    if (bytesRead === 0) break
    offset += bytesRead
  } while (offset !== length)
  return offset
}

/** The answer for the open file `file`: its text, or why it has none. The file is closed before the answer returns. */
export async function answer(file: Opened, path: string): Promise<FileRead> {
  try {
    // The type and the size come from the open handle, so a file that changed since the path was named is read as it is.
    const info = await file.handle.stat()
    if (!info.isFile()) return { state: 'missing', path }
    const size = info.size
    const buffer = Buffer.alloc(Math.min(size, MAX_BYTES))
    const bytesRead = await readBytes(file.handle, buffer, buffer.length)
    const head = buffer.subarray(0, bytesRead)
    const text = textOf(head, size > MAX_BYTES)
    if (text !== undefined) return { state: size > MAX_BYTES ? 'cut' : 'text', path, text, size }
    const mimeType = imageMimeType(head)
    if (mimeType === undefined) return { state: 'binary', path, size }
    if (size > MAX_IMAGE_BYTES) return { state: 'image-large', path, size }
    const data = Buffer.alloc(size)
    const dataBytes = await readBytes(file.handle, data, size)
    if (dataBytes !== size) throw new Error('The image ended before its size')
    return { state: 'image', path, data: data.toString('base64'), mimeType, size }
  } finally {
    await file.handle.close()
  }
}

/**
 * The answer from the file at `filePath`, with `path` as the reader gave it, or undefined when no regular file opens
 * there. `answer` answers missing only when the path is not a regular file, such as a folder.
 */
async function readFile(filePath: string, path: string): Promise<FileRead | undefined> {
  const file = await openFile(filePath)
  if (!file) return undefined
  const read = await answer({ handle: file }, path)
  return read.state === 'missing' ? undefined : read
}

/**
 * The paths of relative `path` resolved against `folders` in order, each once: a path that is already in `tried` or
 * repeats an earlier path is left out.
 */
export function candidatePaths(path: string, folders: Iterable<string>, tried?: Iterable<string>) {
  const seen = new Set(tried)
  const paths: string[] = []
  for (const folder of folders) {
    const candidate = resolve(folder, path)
    if (seen.has(candidate)) continue
    seen.add(candidate)
    paths.push(candidate)
  }
  return paths
}

/** The answer from the first of `candidates` that opens a regular file to preview, or undefined when none does. */
async function readFirst(
  candidates: Iterable<string>,
  path: string,
): Promise<FileRead | undefined> {
  for (const candidate of candidates) {
    const read = await readFile(candidate, path)
    if (read) return read
  }
  return undefined
}

export const actions = {
  /** `{ path }`: the text the preview shows, or why it shows no text. */
  read: implementAction(ReadAction, async (args, { host, conversationId }) => {
    const path = args && typeof args === 'object' && !Array.isArray(args) ? args.path : undefined
    if (typeof path !== 'string' || path === '') throw new Error('Expected { path }')
    const cwd =
      host.conversations().find((conversation) => conversation.id === conversationId)?.cwd ??
      host.projectRoot
    const missing = { state: 'missing', path } satisfies FileRead
    // An absolute path and one that starts with `~/` are read as written, without reading the `folders` setting. Any
    // other path resolves against the first folder that holds a file: the conversation's folder, the project root,
    // then each folder of the project's `folders` setting in setting order, with a folder tried once. The first two
    // folders are tried before the setting is read, so a setting error cannot block a file they hold.
    if (path === '~' || path.startsWith('~/') || isAbsolute(path)) {
      return (await readFile(absolutePath(path, cwd, host.userHome), path)) ?? missing
    }
    const first = candidatePaths(path, [cwd, host.projectRoot])
    const read = await readFirst(first, path)
    if (read) return read
    const listed = await readFolders(await host.projectSettings(), host.projectRoot)
    return (await readFirst(candidatePaths(path, listed.keys(), first), path)) ?? missing
  }),
}
