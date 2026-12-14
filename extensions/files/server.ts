/** File previews: the read the dialog shows, by path, and the decision about whether a file's bytes are text. */
import { open } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { implementAction } from '@ultimate/lib/actions.ts'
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
 * The text `bytes` decode to, or undefined when they are not text. A NUL byte and bytes that are not UTF-8 both mean a
 * picture, an archive or another encoding, whatever the file is called.
 */
function decode(bytes: Uint8Array): string | undefined {
  if (bytes.includes(0)) return undefined
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // Fatal decoding refuses bytes that are not UTF-8, which is what makes a file not text.
    return undefined
  }
}

/** How many bytes of a UTF-8 character the end of `bytes` holds, for a character a cut left incomplete; else 0. */
function partialTail(bytes: Uint8Array) {
  for (let back = 1; back <= Math.min(3, bytes.length); back += 1) {
    const byte = bytes[bytes.length - back] ?? 0
    // A continuation byte belongs to a sequence that starts further back.
    if ((byte & 0xc0) === 0x80) continue
    // Only a lead byte starts a character; any other byte here is not UTF-8, so nothing falls off the end.
    const whole = byte >= 0xf0 ? (byte <= 0xf4 ? 4 : 0) : byte >= 0xe0 ? 3 : byte >= 0xc2 ? 2 : 0
    return whole > back ? back : 0
  }
  return 0
}

/**
 * The text of the bytes read: all of them, or the bytes before a character that the cut at the cap left incomplete. Any
 * other byte that is not UTF-8 keeps the file a file that is not text.
 */
export function textOf(bytes: Uint8Array, cut: boolean): string | undefined {
  const drop = cut ? partialTail(bytes) : 0
  return decode(drop ? bytes.subarray(0, bytes.length - drop) : bytes)
}

/** An open file and what its handle says about it. */
export type Opened = { handle: Pick<FileHandle, 'read' | 'stat' | 'close'> }

/** The file at `path`, or undefined when there is none to read: it is gone, or it cannot be read. */
async function openFile(path: string) {
  return open(path, 'r').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT' || error.code === 'EACCES') return undefined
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

export const actions = {
  /** `{ path }`: the text the preview shows, or why it shows no text. */
  read: implementAction(ReadAction, async (args, { host, conversationId }) => {
    const path = args && typeof args === 'object' && !Array.isArray(args) ? args.path : undefined
    if (typeof path !== 'string' || path === '') throw new Error('Expected { path }')
    const cwd =
      host.conversations().find((conversation) => conversation.id === conversationId)?.cwd ??
      host.projectRoot
    const file = await openFile(absolutePath(path, cwd, host.userHome))
    if (!file) return { state: 'missing', path } satisfies FileRead
    return await answer({ handle: file }, path)
  }),
}
