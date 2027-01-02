/** File previews and the Files panel in the browser: the actions and what they answer. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/**
 * What a read of `path` found. `text` is a text file within 256 KB; `cut` is a text file longer than 256 KB, of
 * which the read holds its first 256 KB. Both carry the handle of the registered preview file, which the dialog loads
 * by its URL. `missing` is a path with no file at it; `protected` is a file on the deny list, with no text and no
 * handle. `binary` is any other file: its handle, name, size and MIME type, with no file data. Every state names the
 * path as the reader gave it, and every state but `missing` and `protected` gives the file's full size in bytes.
 */
export type FileRead =
  | { state: 'text' | 'cut'; path: string; text: string; size: number; handle: string }
  | { state: 'missing'; path: string }
  | { state: 'protected'; path: string }
  | {
      state: 'binary'
      path: string
      handle: string
      name: string
      size: number
      mimeType: string
    }

/**
 * User-only: read the file `path` of the shown conversation for the preview. The read registers the file with the
 * core `Files` service as a `preview` handle of that conversation and opens it with `Files.open`; `Files.open` is the
 * one reader of its bytes. An absolute path and one that starts with `~/` are read as written. Any other path
 * resolves against the first folder in order that holds a file: the conversation's working directory, the project
 * root, then each folder of the project's `folders` setting in setting order.
 */
export const ReadAction = actionRef<{ path: string }, FileRead>('file-preview', 'read')

/**
 * A folder the Files panel can show as its tree. `key` is what the panel stores for the choice: the kind, or for a
 * `folders` entry `folder:<path>`, so `conversation` follows the shown conversation. `label` names it in the picker.
 */
export type Root = {
  kind: 'conversation' | 'project' | 'folder' | 'home' | 'system'
  key: string
  label: string
  path: string
}

/** One entry of a folder: a link counts as the kind of its target, and a broken link as a file. */
export type Entry = { name: string; kind: 'folder' | 'file' }

/**
 * What a list of `path` found: its first 1000 entries, folders first, then files, each in case-insensitive name order,
 * and how many it holds; or `unreadable` for a folder that cannot be read or is gone.
 */
export type FolderList =
  | { state: 'listed'; path: string; entries: Entry[]; total: number }
  | { state: 'unreadable'; path: string }

/**
 * User-only: the roots of the Files panel for the shown conversation, each folder once, in this order: the
 * conversation's folder, the project root, each existing folder of the project's `folders` setting, home, then `/`.
 */
export const RootsAction = actionRef<null, { roots: Root[] }>('file-preview', 'roots')

/** User-only: the entries of the folder at the absolute `path`. It reads names only, never the bytes of a file. */
export const ListAction = actionRef<{ path: string }, FolderList>('file-preview', 'list')
