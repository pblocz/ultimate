/** The tracked set: the project folder when a repository holds it, plus every folder `trackedRepos` names. */
import { realpath } from 'node:fs/promises'
import { resolveFolder } from '@ultimate/lib/folders-settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { git } from './support/run.ts'

/** One tracked folder, and the repository root that holds it when Git finds one. */
export type Tracked = { path: string; root?: string }

type Host = Pick<ExtensionHost, 'projectRoot' | 'projectSettings' | 'notice' | 'resource'>

/** A bad setting is reported once per process: a poll would otherwise repeat it every 30 seconds. */
function report(host: Host, message: string) {
  const reported = host.resource('project-git.trackedRepos', () => new Set<string>())
  if (reported.has(message)) return
  reported.add(message)
  host.notice(message)
}

/** The folders `trackedRepos` names, or none with one notice when the value is not an array of strings. */
function setting(host: Host, settings: Record<string, unknown>): string[] {
  const value = settings.trackedRepos
  if (value === undefined) return []
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
    report(
      host,
      'trackedRepos must be an array of folder names in the project settings; no repository is tracked',
    )
    return []
  }
  return value as string[]
}

/** The root of the repository that holds `path`, a real path, or undefined outside Git. */
async function repositoryRoot(path: string) {
  const top = await git(path, 'rev-parse', '--show-toplevel').catch(() => '')
  if (!top) return undefined
  return realpath(top).catch(() => top)
}

/**
 * The folders the chip reads: `host.projectRoot` when a repository holds it, then every `trackedRepos` entry resolved
 * against the project root, absolute, or `~/`, deduplicated by repository root. A project folder outside Git is left
 * out; an entry that no repository holds stays, so its row says that Git cannot read it.
 */
export async function trackedSet(host: Host): Promise<Tracked[]> {
  const settings = await host.projectSettings()
  const named = setting(host, settings)
  const folders = [
    host.projectRoot,
    ...named.map((entry) => resolveFolder(host.projectRoot, entry)),
  ]
  const tracked: Tracked[] = []
  const roots = new Set<string>()
  for (const [index, folder] of folders.entries()) {
    // A folder the setting names keeps its row; the project folder outside Git is simply not tracked.
    const path = await realpath(folder).catch(() => undefined)
    if (!path) {
      if (index > 0) tracked.push({ path: folder })
      continue
    }
    const root = await repositoryRoot(path)
    if (!root) {
      if (index > 0) tracked.push({ path })
      continue
    }
    if (roots.has(root)) continue
    roots.add(root)
    tracked.push({ path, root })
  }
  return tracked
}
