/** The shapes of the file-handle registry: records, results and the opened file the route streams. */
import type { FileHandle } from 'node:fs/promises'
import type { ConversationId } from '@earendil-works/pi-durable'

/** What a registration is for: a path the preview shows, or a file an agent sends to the user. */
export type FileKind = 'preview' | 'send'

/** Why a registration refused a file: it is missing, unreadable, not a regular file, or on the deny list. */
export type FileErrorCode = 'not-found' | 'unreadable' | 'not-file' | 'protected'

/** The shape of a registration's error: its message and the code callers read to tell refusals apart. */
export type FileError = Error & { code: FileErrorCode }

/** Where a registration belongs: its conversation and its kind. */
export type RegisterOptions = {
  /** The conversation that shows or sends the file; a preview handle is reused only within one conversation. */
  conversation: ConversationId
  /** `preview` for a path in the file preview; `send` for a file an agent sends to the user. */
  kind: FileKind
}

/** What a registration answers: the handle and the facts of the file it names. */
export type FileFacts = {
  /** The opaque random handle, at least 128 bits, used in `/api/files/<handle>`. */
  handle: string
  /** The display name, the base name of the path as given. */
  name: string
  /** The size in bytes when registered. */
  size: number
  /** The MIME type decided when registered. */
  mimeType: string
}

/** One durable file record, keyed by its handle in the `files.handles` document on conversation 1. */
export type FileRecord = {
  /** The absolute real path the file had when registered. */
  path: string
  /** The device number of the file when registered, for preview reuse and the deny list. */
  device: number
  /** The inode number of the file when registered, for preview reuse and the deny list. */
  inode: number
  /** The size in bytes when registered. */
  size: number
  /** The modification time when registered, in epoch milliseconds. */
  mtimeMs: number
  /** The display name, the base name of the path as given. */
  name: string
  /** The MIME type decided when registered. */
  mimeType: string
  /** The conversation that showed or sent the file. */
  conversation: ConversationId
  /** The registration kind. */
  kind: FileKind
  /** When the record was written, in epoch milliseconds. */
  createdAt: number
  /** For a preview: when the file was first registered, in epoch milliseconds. */
  firstReadAt?: number
  /** For a preview: when the file was last registered, in epoch milliseconds. */
  lastReadAt?: number
}

/** The current file at a handle's recorded path, opened and checked for serving. */
export type OpenedFile = {
  /** The open file at the recorded path; the route closes it after streaming or refusal. */
  file: FileHandle
  /** The current size in bytes. */
  size: number
  /** The current modification time, in epoch milliseconds. */
  mtimeMs: number
  /** The display name from the record. */
  name: string
  /** The MIME type for the response: from the bytes when inline, else from the name or `application/octet-stream`. */
  mimeType: string
  /** Whether the response may show the file inline; false means `Content-Disposition: attachment`. */
  inline: boolean
  /** The weak validator of the current size, modification time and inode. */
  etag: string
}
