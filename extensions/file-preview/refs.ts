/** File previews in the browser: the read action and what it answers. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/**
 * What a read of `path` found. `cut` is a text file longer than 256 KB, of which the read holds its first 256 KB;
 * `missing` is a path with no file at it; `binary` is a file whose bytes are neither text nor one of the four image
 * types, with its size; `image` is a PNG, JPEG, WebP or GIF of at most 32 MiB, with its base64 data and MIME type;
 * `image-large` is one of those images larger than 32 MiB, whose data is not sent. Every state names the path as the
 * reader gave it, and every state but `missing` gives the file's full size in bytes.
 */
export type FileRead =
  | { state: 'text' | 'cut'; path: string; text: string; size: number }
  | { state: 'missing'; path: string }
  | { state: 'binary'; path: string; size: number }
  | { state: 'image-large'; path: string; size: number }
  | { state: 'image'; path: string; data: string; mimeType: string; size: number }

/**
 * User-only: read the file `path` of the shown conversation for the preview. An absolute path and one that starts with
 * `~/` are read as written. Any other path resolves against the first folder in order that holds a file: the
 * conversation's working directory, the project root, then each folder of the project's `folders` setting in setting
 * order.
 */
export const ReadAction = actionRef<{ path: string }, FileRead>('file-preview', 'read')
