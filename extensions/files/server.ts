/** File previews: the read the dialog shows, by path, and the decision about whether a file's bytes are text. */
import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readFolders } from '@ultimate/lib/folders-settings.ts'
import { MAX_BYTES } from './limits.ts'
import { ReadAction } from './refs.ts'
import type { FileRead } from './refs.ts'

export default { name: 'files' }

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

/** The answer for the open file `file`: its text, or why it has none. The file is closed before the answer returns. */
export async function answer(file: Opened, path: string): Promise<FileRead> {
  try {
    // The type and the size come from the open handle, so a file that changed since the path was named is read as it is.
    const info = await file.handle.stat()
    if (!info.isFile()) return { state: 'missing', path }
    const size = info.size
    const buffer = Buffer.alloc(Math.min(size, MAX_BYTES))
    const { bytesRead } = await file.handle.read(buffer, 0, buffer.length, 0)
    const text = textOf(buffer.subarray(0, bytesRead), size > MAX_BYTES)
    if (text === undefined) return { state: 'binary', path, size }
    return { state: size > MAX_BYTES ? 'cut' : 'text', path, text, size }
  } finally {
    await file.handle.close()
  }
}

/**
 * The answer for the first of `candidates` that opens a regular file to preview, or `missing` with `path` as the reader
 * gave it. A candidate that opens no regular file, such as a folder, gives the next candidate its turn.
 */
async function readFirst(candidates: Iterable<string>, path: string): Promise<FileRead> {
  for (const candidate of candidates) {
    const file = await openFile(candidate)
    if (!file) continue
    // `answer` answers missing only when the path is not a regular file.
    const read = await answer({ handle: file }, path)
    if (read.state !== 'missing') return read
  }
  return { state: 'missing', path }
}

export const actions = {
  /** `{ path }`: the text the preview shows, or why it shows no text. */
  read: implementAction(ReadAction, async (args, { host, conversationId }) => {
    const path = args && typeof args === 'object' && !Array.isArray(args) ? args.path : undefined
    if (typeof path !== 'string' || path === '') throw new Error('Expected { path }')
    const cwd =
      host.conversations().find((conversation) => conversation.id === conversationId)?.cwd ??
      host.projectRoot
    // An absolute path and one that starts with `~/` are read as written, without reading the `folders` setting. Any
    // other path resolves against the first folder that holds a file: the conversation's folder, the project root,
    // then each folder of the project's `folders` setting in setting order, with a folder tried once.
    const candidates =
      path === '~' || path.startsWith('~/') || isAbsolute(path)
        ? [absolutePath(path, cwd, host.userHome)]
        : new Set(
            [
              cwd,
              host.projectRoot,
              ...(await readFolders(await host.projectSettings(), host.projectRoot)).keys(),
            ].map((folder) => absolutePath(path, folder, host.userHome)),
          )
    return await readFirst(candidates, path)
  }),
}
