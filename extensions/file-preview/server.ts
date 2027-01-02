/**
 * File previews: the read the dialog shows, by path, through the core files registry, and the decision whether the
 * opened file's bytes are text; and the Files panel's reads, its roots and the entries of one folder.
 */
import type { ConversationId } from '@earendil-works/pi-durable'
import { defineExtension, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readFolders } from '@ultimate/lib/folders-settings.ts'
import { Files } from '@ultimate/ext/files/api.ts'
import type { FileError, FilesService, OpenedFile } from '@ultimate/ext/files/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { readdir, realpath, stat } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import type { Dirent } from 'node:fs'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { MAX_BYTES, MAX_ENTRIES } from './limits.ts'
import { ListAction, ReadAction, RootsAction } from './refs.ts'
import type { Entry, FileRead, FolderList, Root } from './refs.ts'

export default function filePreview(host: ExtensionHost) {
  // The registry is core and always on; the handle resolves the current provider at each read.
  host.need(Files)
  return defineExtension({ name: 'file-preview' })
}

/**
 * The actions an agent may not call: the preview reads a file for the person who clicks its path, and the Files panel
 * lists folders for the person who opens it.
 */
export const userActions = ['read', 'roots', 'list']

/** The read the Files panel repeats for each folder it shows, with a path of its own each. */
export const pollActions = ['list']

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
    const failure = error as FileError
    if (failure.code === 'protected') return { state: 'protected', path }
    if (failure.code === 'not-found' || failure.code === 'not-file') return undefined
    if (
      failure.code === 'unreadable' &&
      (failure.cause as NodeJS.ErrnoException | undefined)?.code === 'EACCES'
    )
      return undefined
    throw failure.cause ?? failure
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

/** The folder two roots compare by: its real path, or the path itself when it does not resolve, such as a gone folder. */
async function sameFolder(path: string) {
  return realpath(path).catch(() => resolve(path))
}

/** The folders of the project's `folders` setting that exist, in setting order. */
async function listedFolders(host: ExtensionHost) {
  try {
    return [...(await readFolders(await host.projectSettings(), host.projectRoot)).keys()]
  } catch {
    // A setting that does not parse offers no folder, and the other roots still show, as the preview reads the
    // conversation folder and the project root before the setting.
    return []
  }
}

/** Folders before files, then the names without case, then the names as written, so the order is always the same. */
export function compareEntries(a: Entry, b: Entry) {
  if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1
  const left = a.name.toLowerCase()
  const right = b.name.toLowerCase()
  if (left !== right) return left < right ? -1 : 1
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
}

/** One entry of `folder`: a link counts as the kind of its target. */
async function entryOf(folder: string, dirent: Dirent): Promise<Entry> {
  if (dirent.isDirectory()) return { name: dirent.name, kind: 'folder' }
  if (!dirent.isSymbolicLink()) return { name: dirent.name, kind: 'file' }
  const target = await stat(join(folder, dirent.name)).catch(
    // A broken link, or one the server cannot follow, lists as a file; its preview then says there is no file.
    () => undefined,
  )
  return { name: dirent.name, kind: target?.isDirectory() ? 'folder' : 'file' }
}

export const actions = {
  /** The roots of the Files panel for the shown conversation, each folder once with the first label. */
  roots: implementAction(RootsAction, async (_args, { host, conversationId }) => {
    const cwd =
      host.conversations().find((conversation) => conversation.id === conversationId)?.cwd ??
      host.projectRoot
    const offered: Root[] = [
      { kind: 'conversation', key: 'conversation', label: 'This conversation', path: cwd },
      { kind: 'project', key: 'project', label: 'Project', path: host.projectRoot },
      ...(await listedFolders(host)).map((path): Root => ({
        kind: 'folder',
        key: `folder:${path}`,
        // The file system root has no last segment, so it is named by its path.
        label: basename(path) || path,
        path,
      })),
      { kind: 'home', key: 'home', label: 'Home', path: host.userHome },
      { kind: 'system', key: 'system', label: 'File system', path: '/' },
    ]
    const seen = new Set<string>()
    const roots: Root[] = []
    for (const root of offered) {
      const folder = await sameFolder(root.path)
      if (seen.has(folder)) continue
      seen.add(folder)
      roots.push(root)
    }
    return { roots }
  }),
  /** `{ path }`: the entries of the folder at the absolute path, or why it cannot be listed. */
  list: implementAction(ListAction, async (args): Promise<FolderList> => {
    const path = args && typeof args === 'object' && !Array.isArray(args) ? args.path : undefined
    if (typeof path !== 'string' || !isAbsolute(path))
      throw new Error('Expected { path } with an absolute path')
    let dirents: Dirent[]
    try {
      dirents = await readdir(path, { withFileTypes: true })
    } catch {
      // Any folder the server cannot read, or one that is gone, shows one line in the panel; the rest keeps working.
      return { state: 'unreadable', path }
    }
    const entries = await Promise.all(dirents.map((dirent) => entryOf(path, dirent)))
    entries.sort(compareEntries)
    return { state: 'listed', path, entries: entries.slice(0, MAX_ENTRIES), total: entries.length }
  }),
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
