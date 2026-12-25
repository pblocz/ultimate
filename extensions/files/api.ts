/**
 * Files: a durable registry of opaque handles for files the browser may read, and the one place access rules attach.
 * The core tier always provides the `Files` service; the web channel serves `GET|HEAD /api/files/<handle>` from it.
 */
import type { Tx } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { FileFacts, OpenedFile, RegisterOptions } from './types.ts'

export type {
  FileError,
  FileErrorCode,
  FileFacts,
  FileKind,
  FileRecord,
  OpenedFile,
  RegisterOptions,
} from './types.ts'

/** The file-handle registry service, used by `web`, `file-preview` and `messages`. */
export type FilesService = {
  /**
   * Register the file at absolute `path` for `options.kind` and commit the record itself; answers the handle and
   * facts. The deny list applies to every kind. Throws a `FileError` whose `code` is `not-found`
   * (`File not found: <path>`), `unreadable` (`Cannot read file: <path>`), `not-file` (`Not a regular file: <path>`)
   * or `protected` (`This file is protected: <path>`).
   */
  register(path: string, options: RegisterOptions): Promise<FileFacts>
  /**
   * Register the file at absolute `path` inside the caller's transaction `tx`, so the record commits with the change
   * that names it; answers the same facts and throws the same errors as `register`.
   */
  registerIn(tx: Tx, path: string, options: RegisterOptions): Promise<FileFacts>
  /**
   * Open the current file at the path `handle` was registered for, or answer undefined when the handle is unknown,
   * malformed, gone, moved elsewhere or denied. The deny list applies to every kind.
   */
  open(handle: string): Promise<OpenedFile | undefined>
}
/** The file-handle registry. `need` it: the core tier is always on. */
export const Files = defineApi<FilesService>()('files')
export const tier = 'core'
