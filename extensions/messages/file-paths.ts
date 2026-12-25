/** The paths files of a message attach: the count limit and the rule that resolves each path. */
import { arr, opt, str } from '@earendil-works/pi-schema'
import { isAbsolute, join, resolve } from 'node:path'

/** At most this many files go with one message to the user. */
export const maxFiles = 20

/** Refuse more than `maxFiles` paths with the error the agent reads. */
export function checkFileCount(paths: readonly string[]) {
  if (paths.length > maxFiles) throw new Error(`files: at most ${maxFiles} files go along`)
}

/** `path` as the file it names: `~/` against `home`, an absolute path as written, any other against `folder`. */
export function resolveFilePath(path: string, folder: string, home: string) {
  if (path === '~') return home
  if (path.startsWith('~/')) return join(home, path.slice(2))
  return isAbsolute(path) ? path : resolve(folder, path)
}

/** The absolute paths of `paths`, or the limit error when the list is too long. */
export function resolveFilePaths(paths: readonly string[], folder: string, home: string) {
  checkFileCount(paths)
  return paths.map((path) => resolveFilePath(path, folder, home))
}

/** The `files` parameter of `report_user` and `ask_user`: paths of local files to attach. */
export const filesParameter = opt(
  arr(str({ minLength: 1 }), {
    description:
      "Paths of local files to send with the message, at most 20. A relative path resolves against the conversation's folder; ~/ against the home folder; an absolute path as written.",
  }),
)
