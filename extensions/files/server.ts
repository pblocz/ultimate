/** File previews: the read the dialog shows, by path, and the decision about whether a file's bytes are text. */
import { open, stat } from 'node:fs/promises'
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

/** The text of the bytes read, cut at the cap: a cut can split a character, so up to three bytes fall off its end. */
export function textOf(bytes: Uint8Array, cut: boolean): string | undefined {
  for (let drop = 0; drop < (cut ? 4 : 1); drop += 1) {
    const text = decode(drop ? bytes.subarray(0, bytes.length - drop) : bytes)
    if (text !== undefined) return text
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
    const file = absolutePath(path, cwd, host.userHome)
    const info = await stat(file).catch(
      // A path that is not there, or that cannot be read at all: the preview says no file is at it.
      () => undefined,
    )
    if (!info?.isFile()) return { state: 'missing', path } satisfies FileRead
    const handle = await open(file, 'r')
    try {
      const wanted = Math.min(info.size, MAX_BYTES)
      const buffer = Buffer.alloc(wanted)
      const { bytesRead } = await handle.read(buffer, 0, wanted, 0)
      const bytes = buffer.subarray(0, bytesRead)
      const text = textOf(bytes, info.size > MAX_BYTES)
      if (text === undefined) return { state: 'binary', path, size: info.size } satisfies FileRead
      return {
        state: info.size > MAX_BYTES ? 'cut' : 'text',
        path,
        text,
        size: info.size,
      } satisfies FileRead
    } finally {
      await handle.close()
    }
  }),
}
