/** The deny list for every registered file: Ultimate's secrets and env files and any `.env` file. */
import { realpath, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'

/** The two roots the fixed private files live under. */
export type FileRoots = { userHome: string; projectRoot: string }

/** One existing private file: its real path and its device and inode. */
type Identity = { realPath: string; device: number; inode: number }

/** The identity of the fixed private file at `path`, or undefined when it does not exist. */
async function identity(path: string): Promise<Identity | undefined> {
  try {
    const realPath = await realpath(path)
    const info = await stat(realPath)
    return { realPath, device: info.dev, inode: info.ino }
  } catch {
    // A fixed private file that does not exist cannot match a file being registered or opened.
  }
  return undefined
}

/**
 * Whether `realPath`, whose file has device and inode `file`, is on the deny list: its real name is `.env` or starts
 * with `.env.`, or its real path or device and inode match `<userHome>/.ultimate/secrets.json`,
 * `<userHome>/.ultimate/env` or `<project>/.ultimate/env`.
 */
export async function isDenied(
  realPath: string,
  file: { device: number; inode: number },
  roots: FileRoots,
) {
  const name = basename(realPath)
  if (name === '.env' || name.startsWith('.env.')) return true
  const fixed = [
    join(roots.userHome, '.ultimate/secrets.json'),
    join(roots.userHome, '.ultimate/env'),
    join(roots.projectRoot, '.ultimate/env'),
  ]
  for (const path of fixed) {
    const other = await identity(path)
    if (!other) continue
    if (other.realPath === realPath || (other.device === file.device && other.inode === file.inode))
      return true
  }
  return false
}
