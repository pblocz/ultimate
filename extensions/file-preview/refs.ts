/** File previews in the browser: the read action and what it answers. Browser-safe. */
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
