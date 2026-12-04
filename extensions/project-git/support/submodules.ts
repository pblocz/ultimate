import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { git } from './run.ts'

/** A submodule `.gitmodules` declares: its name, its path in the checkout and its URL. */
export type Submodule = { name: string; path: string; url: string }

/**
 * The top-level submodules of the checkout `cwd` that are initialized, as `git submodule status` reports them (a leading
 * space or `+`; `-` is not initialized). Nested submodules are not listed. A checkout with no `.gitmodules` has none,
 * and this reads no more than that file to say so.
 */
export async function submodules(cwd: string): Promise<Submodule[]> {
  if (
    !(await access(join(cwd, '.gitmodules')).then(
      () => true,
      () => false,
    ))
  )
    return []
  // Names may hold dots, so the key is split at its first and last dot. `-z` keeps values with newlines apart.
  const config = await git(
    cwd,
    'config',
    '-f',
    '.gitmodules',
    '-z',
    '--get-regexp',
    '^submodule\\..*\\.(path|url)$',
  ).catch(
    // An empty or unreadable `.gitmodules` declares nothing.
    () => '',
  )
  const declared = new Map<string, { path?: string; url?: string }>()
  for (const entry of config.split('\0').filter(Boolean)) {
    const [key, ...value] = entry.split('\n')
    const match = /^submodule\.(.*)\.(path|url)$/.exec(key)
    if (match) declared.set(match[1], { ...declared.get(match[1]), [match[2]]: value.join('\n') })
  }
  // The first line has lost its leading space flag to the trim in `git`, so a missing flag is a space.
  const status = (await git(cwd, 'submodule', 'status')).split('\n').filter(Boolean)
  const initialized = (path: string) =>
    status.some((line) => {
      const match = /^([ +\-U]?)[0-9a-f]{40,64} (.*)$/.exec(line)
      return (
        match !== null &&
        (match[1] === '' || match[1] === ' ' || match[1] === '+') &&
        (match[2] === path || match[2].startsWith(`${path} (`))
      )
    })
  return [...declared.entries()].flatMap(([name, { path, url }]) =>
    path !== undefined && url !== undefined && initialized(path) ? [{ name, path, url }] : [],
  )
}
