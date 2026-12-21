import { join, resolve } from 'node:path'
import { parsePackageSource } from './extension-packages.ts'
import type { InstalledPackage } from './extension-packages.ts'

/** The fields of a loaded record and a discovered entry that decide whether a reload replaces its server facet. */
export type ReloadedExtension = { enabled: boolean; path: string }
export type DiscoveredExtension = ReloadedExtension & { target: string }

/**
 * Whether discovery found a new, changed or settings-reloading extension: no previous record, another enablement,
 * path or symlink target, or a facet that reloads on every settings change.
 */
export function extensionNeedsReload(
  previous: ReloadedExtension | undefined,
  entry: DiscoveredExtension,
  target: string | undefined,
  settingsReload: boolean,
) {
  return (
    !previous ||
    previous.enabled !== entry.enabled ||
    previous.path !== entry.path ||
    target !== entry.target ||
    settingsReload
  )
}

/** The roots of the installed local packages, whose folders and manifests the watcher covers. */
export function localPackageRoots(installed: readonly InstalledPackage[]) {
  return installed
    .filter((pkg) => parsePackageSource(pkg.source).type === 'local')
    .map((pkg) => pkg.root)
}

/** Whether `file` is a local package root or lies inside one. */
export function inLocalPackage(roots: readonly string[], file: string) {
  const absolute = resolve(file)
  return roots.some((root) => absolute === root || absolute.startsWith(root + '/'))
}

/** Whether `file` is the `package.json` of a local package root. */
export function isLocalManifest(roots: readonly string[], file: string) {
  const manifest = resolve(file)
  return roots.some((root) => manifest === join(root, 'package.json'))
}
