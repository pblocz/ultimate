import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { coreTier } from '../shared/extension-api.ts'

/** One extension folder directly in an `extensions/` folder. */
export type ExtensionFolder = {
  name: string
  path: string
  /** Whether its `api.ts`, when present, declares the core tier (`coreTier`). */
  core: boolean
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
    const path = extensionFolderPath(directory, name)
    if (path) folders.push({ name, path, core: isCoreExtension(path) })
  }
  return folders
}
