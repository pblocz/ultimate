import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { coreTier } from '../shared/extension-api.ts'

/** One extension folder directly in an `extensions/` folder. */
export type ExtensionFolder = {
  name: string
  path: string
  /** Whether its `api.ts`, when present, declares the core tier (`coreTier`). */
  core: boolean
  /** Why an entry could not be read as an extension folder, for the manager's error record. */
  error?: string
}

/**
 * The path of extension folder `name` directly in `directory` (an `extensions/` folder) when it is a folder or a
 * symlink to a folder, else undefined. A file is not an extension folder.
 */
export function extensionFolderPath(directory: string, name: string): string | undefined {
  const path = join(directory, name)
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ? path : undefined
}

/** Whether the `api.ts` of `folder`, when it has one, declares the core tier (`coreTier`). */
export function isCoreExtension(folder: string) {
  let text: string
  try {
    text = readFileSync(join(folder, 'api.ts')).toString()
  } catch (error) {
    // A folder without api.ts is optional; another read failure is real.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
  return coreTier.test(text)
}

/**
 * The extension folders directly in `directory` (an `extensions/` folder), in name order: each direct child folder or
 * symlink to a folder, with whether its `api.ts` declares the core tier. A file is not an extension folder.
 */
export function extensionFolders(directory: string): ExtensionFolder[] {
  let names: string[]
  try {
    names = readdirSync(directory).toSorted()
  } catch (error) {
    // A root that has not appeared yet has no extension folders.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  const folders: ExtensionFolder[] = []
  for (const name of names) {
    let path: string | undefined
    let error: string | undefined
    try {
      path = extensionFolderPath(directory, name)
    } catch (cause) {
      // A link loop or an unreadable entry is recorded as that extension's error; other folders still load.
      folders.push({ name, path: join(directory, name), core: false, error: String(cause) })
      continue
    }
    if (!path) continue
    let core = false
    try {
      core = isCoreExtension(path)
    } catch (cause) {
      error = String(cause)
    }
    folders.push({
      name,
      path,
      core,
      ...(error === undefined ? {} : { error }),
    })
  }
  return folders
}
