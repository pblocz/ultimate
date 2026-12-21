/**
 * Folder discovery for the extension manager (`extensions.ts`), and only for it: every other part reads the manager's
 * list.
 */
import { readdir, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import type { Source } from './project.ts'
import { createProjectAccess } from './project-setup.ts'
import type { ProjectAccess } from './project-setup.ts'
import { extensionSettings } from './extension-settings.ts'
import type { PackageSetting } from './extension-settings.ts'
import { extensionFolders, isCoreExtension } from '../lib/extension-folders.ts'
import { defaultOff } from '../shared/extension-api.ts'

const sourceOrder = { builtin: 0, user: 1, project: 2 }

/** The folders whose `extensions/` folder holds extensions, in precedence order: a later one wins by name. */
export function discoveryRoots(ultimateRoot: string, projectRoot: string, userHome = homedir()) {
  return [
    { source: 'builtin' as const, path: ultimateRoot },
    { source: 'user' as const, path: join(userHome, '.ultimate') },
    { source: 'project' as const, path: join(projectRoot, '.ultimate') },
  ]
}

/** One extension folder in the manager's list. */
export type ExtensionEntry = {
  name: string
  path: string
  /** `path` with symlinks resolved, read anew on each discovery: modules load from here, so a repointed link loads its new target. */
  target: string
  source: Source
  files: string[]
  core?: true
  error?: string
  enabled: boolean
}

export function compareExtensions(
  a: { name: string; source: Source; order?: number },
  b: { name: string; source: Source; order?: number },
) {
  return (
    (a.order ?? 0) - (b.order ?? 0) ||
    sourceOrder[a.source] - sourceOrder[b.source] ||
    a.name.localeCompare(b.name)
  )
}

/**
 * The extensions of the three `extensions/` folders and of `packages`, the extension folders of each installed
 * package by scope. From first to last: the checkout, user packages, the user folder, project packages, the project
 * folder; a later one replaces an earlier one with the same name.
 */
export async function discoverExtensions(
  ultimateRoot: string,
  projectRoot: string,
  userHome?: string,
  includeProject = false,
  settings?: Awaited<ReturnType<typeof extensionSettings>>,
  projectAccess: ProjectAccess = createProjectAccess(projectRoot, userHome),
  packages: { scope: PackageSetting['scope']; folders: string[] }[] = [],
) {
  const winners = new Map<string, Omit<ExtensionEntry, 'enabled'>>()
  const builtinCore = new Set<string>()
  const diagnostics: string[] = []
  const add = async (source: Source, name: string, path: string, declaredCore?: boolean) => {
    try {
      if (!(await stat(path)).isDirectory()) return
      const files = await readdir(path)
      // Core belongs to a built-in's name: an outside folder keeps it only when it replaces a core built-in.
      const core =
        (source === 'builtin' || builtinCore.has(name)) &&
        (declaredCore ?? isCoreExtension(path))
      if (core && source === 'builtin') builtinCore.add(name)
      winners.set(name, {
        name,
        path,
        target: await realpath(path),
        source,
        files,
        ...(core ? { core } : {}),
      })
    } catch (error) {
      winners.set(name, { name, path, target: path, source, files: [], error: String(error) })
    }
  }
  for (const root of discoveryRoots(ultimateRoot, projectRoot, userHome)) {
    if (root.source === 'project' && !includeProject && !projectAccess.trusted()) continue
    const seen = new Map<string, string>()
    for (const item of packages.filter((each) => each.scope === root.source))
      for (const folder of item.folders) {
        const name = basename(folder)
        const previous = seen.get(name)
        if (previous !== undefined && previous !== folder)
          diagnostics.push(
            `Extension ${name} (${root.source}) appears in two package folders: ${previous} and ${folder}; using ${folder}`,
          )
        seen.set(name, folder)
        await add(root.source, name, folder)
      }
    const directory = join(root.path, 'extensions')
    const scanned = extensionFolders(directory)
    for (const folder of scanned) {
      if (folder.error !== undefined) {
        winners.set(folder.name, {
          name: folder.name,
          path: folder.path,
          target: folder.path,
          source: root.source,
          files: [],
          error: folder.error,
        })
        continue
      }
      await add(root.source, folder.name, folder.path, folder.core)
    }
    const names = new Set(scanned.map((folder) => folder.name))
    const entries = await readdir(directory, { withFileTypes: true }).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
        return []
      },
    )
    // A link whose target is missing still has an error record, as a folder that cannot be read does.
    for (const entry of entries)
      if (!names.has(entry.name))
        await add(root.source, entry.name, join(directory, entry.name))
  }
  settings ??= await extensionSettings(projectRoot, userHome, projectAccess)
  const { overrides } = settings
  const entries = [...winners.values()]
    .map((entry): ExtensionEntry => ({
      ...entry,
      // A core-tier extension stays on whatever the settings say; extension reloads report the ignored disable.
      enabled:
        entry.core ||
        (overrides.get(entry.name) ??
          !(entry.source === 'builtin' && defaultOff.includes(entry.name))),
    }))
    .toSorted(compareExtensions)
  return Object.assign(entries, { settings, diagnostics })
}
