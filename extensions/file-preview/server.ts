/**
 * File previews: the read the dialog shows, by path, through the core files registry, and the decision whether the
 * opened file's bytes are text.
 */
import type { ConversationId } from '@earendil-works/pi-durable'
import { defineExtension, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readFolders } from '@ultimate/lib/folders-settings.ts'
import { Files } from '@ultimate/ext/files/api.ts'
import type { FileError, FileErrorCode, FilesService, OpenedFile } from '@ultimate/ext/files/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { FileHandle } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { MAX_BYTES } from './limits.ts'
import { ReadAction } from './refs.ts'
import type { FileRead } from './refs.ts'

export default function filePreview(host: ExtensionHost) {
  // The registry is core and always on; the handle resolves the current provider at each read.
  host.need(Files)
  return defineExtension({ name: 'file-preview' })
}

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

/**
 * Fill `buffer` up to `length` bytes from the start of the opened file, in as many reads as the file gives; an end of
 * the file before `length` stops it. Returns the number of bytes read.
 */
async function readBytes(handle: Pick<FileHandle, 'read'>, buffer: Buffer, length: number) {
  let offset = 0
  do {
    const { bytesRead } = await handle.read(buffer, offset, length - offset, offset)
    if (bytesRead === 0) break
    offset += bytesRead
  } while (offset !== length)
  return offset
}

/**
 * The answer for the file `Files.open` gave: its text for a text file, or the facts of any other file. The opened
 * file is closed before the answer returns.
 */
export async function answer(opened: OpenedFile, path: string, handle: string): Promise<FileRead> {
  try {
    const size = opened.size
    const buffer = Buffer.alloc(Math.min(size, MAX_BYTES))
    const bytesRead = await readBytes(opened.file, buffer, buffer.length)
    const head = buffer.subarray(0, bytesRead)
    const text = textOf(head, size > MAX_BYTES)
    if (text !== undefined)
      return { state: size > MAX_BYTES ? 'cut' : 'text', path, text, size, handle }
    return {
      state: 'binary',
      path,
      handle,
      name: opened.name,
      size,
      mimeType: opened.mimeType,
    }
  } finally {
    await opened.file.close()
  }
}

/** The refusal code a registration error carries, or undefined for any other failure. */
function refusalCode(error: unknown): FileErrorCode | undefined {
  if (!error || typeof error !== 'object') return undefined
  const code = (error as Partial<FileError>).code
  return code === 'not-found' ||
    code === 'unreadable' ||
    code === 'not-file' ||
    code === 'protected'
    ? code
    : undefined
}

/** The `ErrnoException` code of a registration refusal's cause, such as `EACCES`. */
function causeCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined
  const cause = (error as { cause?: unknown }).cause
  if (!cause || typeof cause !== 'object') return undefined
  const code = (cause as NodeJS.ErrnoException).code
  return typeof code === 'string' ? code : undefined
}

/**
 * The answer from `candidate`, or undefined when the folder does not hold a regular file to preview. A protected file
 * answers `protected`; any other failure rejects as it happened.
 */
async function readCandidate(
  files: FilesService,
  candidate: string,
  path: string,
  conversation: ConversationId,
): Promise<FileRead | undefined> {
  let facts
  try {
    facts = await files.register(candidate, { conversation, kind: 'preview' })
  } catch (error) {
    const code = refusalCode(error)
    if (code === 'protected') return { state: 'protected', path }
    if (code === 'not-found' || code === 'not-file') return undefined
    if (code === 'unreadable' && causeCode(error) === 'EACCES') return undefined
    throw (error as FileError).cause ?? error
  }
  const opened = await files.open(facts.handle)
  if (!opened) return { state: 'missing', path }
  return answer(opened, path, facts.handle)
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

/** The answer from the first of `candidates` that holds a regular file to preview, or undefined when none does. */
async function readFirst(
  files: FilesService,
  candidates: Iterable<string>,
  path: string,
  conversation: ConversationId,
): Promise<FileRead | undefined> {
  for (const candidate of candidates) {
    const read = await readCandidate(files, candidate, path, conversation)
    if (read) return read
  }
  return undefined
}

export const actions = {
  /** `{ path }`: the text the preview shows, or why it shows no text. */
  read: implementAction(ReadAction, async (args, { host, conversationId }) => {
    const path = args && typeof args === 'object' && !Array.isArray(args) ? args.path : undefined
    if (typeof path !== 'string' || path === '') throw new Error('Expected { path }')
    const files = host.need(Files)
    const shownConversation = (conversationId ?? ROOT_CONVERSATION_ID) as ConversationId
    const cwd =
      host.conversations().find((conversation) => conversation.id === conversationId)?.cwd ??
      host.projectRoot
    const missing = { state: 'missing', path } satisfies FileRead
    // An absolute path and one that starts with `~/` are read as written, without reading the `folders` setting. Any
    // other path resolves against the first folder that holds a file: the conversation's folder, the project root,
    // then each folder of the project's `folders` setting in setting order, with a folder tried once. The first two
    // folders are tried before the setting is read, so a setting error cannot block a file they hold.
    if (path === '~' || path.startsWith('~/') || isAbsolute(path)) {
      return (
        (await readCandidate(
          files,
          absolutePath(path, cwd, host.userHome),
          path,
          shownConversation,
        )) ?? missing
      )
    }
    const first = candidatePaths(path, [cwd, host.projectRoot])
    const read = await readFirst(files, first, path, shownConversation)
    if (read) return read
    const listed = await readFolders(await host.projectSettings(), host.projectRoot)
    return (
      (await readFirst(
        files,
        candidatePaths(path, listed.keys(), first),
        path,
        shownConversation,
      )) ?? missing
    )
  }),
}
