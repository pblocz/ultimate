/**
 * Install of the `packages` that settings list, for the extension manager (`extensions.ts`) and only for it. The
 * source forms, identity and remote installs follow Pi's package manager (`docs/packages.md` of
 * `@earendil-works/pi-coding-agent`). Unlike Pi, Ultimate also installs dependencies in listed local folders.
 * The manager does not fetch installed packages again.
 */
import { existsSync } from 'node:fs'
import { glob, lstat, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import {
  basename,
  isAbsolute,
  join,
  matchesGlob,
  normalize,
  relative,
  resolve,
  sep,
} from 'node:path'
import { exec } from '../lib/exec.ts'
import type { PackageSetting } from './extension-settings.ts'

export type PackageSource =
  | { type: 'npm'; spec: string; name: string }
  | { type: 'git'; repo: string; host: string; path: string; ref?: string }
  | { type: 'local'; path: string }

/** A package that is ready to read: its folder, and the settings entry it came from. */
export type InstalledPackage = PackageSetting & { root: string }
export type PackageFailure = { source: string; scope: PackageSetting['scope']; message: string }

const npmName = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/

/** The source `source` names; throws for one that names nothing installable. */
export function parsePackageSource(source: string): PackageSource {
  if (source.startsWith('npm:')) {
    const spec = source.slice('npm:'.length).trim()
    const name = /^(@?[^@]+(?:\/[^@]+)?)(?:@(.+))?$/.exec(spec)?.[1] ?? spec
    if (!npmName.test(name)) throw new Error(`${source}: not an npm package name`)
    return { type: 'npm', spec, name }
  }
  const url = source.startsWith('git:') ? source.slice('git:'.length).trim() : source
  if (source.startsWith('git:') || /^(?:https?|ssh|git):\/\//.test(url))
    return gitSource(source, url)
  if (/^[a-z][a-z0-9+.-]*:/i.test(source) && !source.startsWith('file:'))
    throw new Error(`${source}: unknown source type`)
  return { type: 'local', path: source.replace(/^file:(?:\/\/)?/, '') }
}

/** `host/path[@ref]`, `git@host:path[@ref]` or a protocol URL with an optional `@ref` after its path. */
function gitSource(source: string, url: string): PackageSource {
  let repo: string
  let host: string
  let rest: string
  const scp = /^git@([^:/]+):(.+)$/.exec(url)
  if (scp) {
    host = scp[1]
    rest = scp[2]
  } else if (url.includes('://')) {
    const parsed = new URL(url)
    host = parsed.hostname
    rest = parsed.pathname.replace(/^\/+/, '')
  } else {
    const slash = url.indexOf('/')
    host = slash < 0 ? '' : url.slice(0, slash)
    rest = url.slice(slash + 1)
    if (!host.includes('.') && host !== 'localhost') throw new Error(`${source}: no Git host`)
  }
  const at = rest.indexOf('@')
  const ref = at < 0 ? undefined : rest.slice(at + 1)
  const path = (at < 0 ? rest : rest.slice(0, at)).replace(/\.git$/, '')
  const parts = path.split('/')
  if (
    !host ||
    host.includes('/') ||
    parts.length < 2 ||
    parts.some((part) => !part || part === '.' || part === '..') ||
    ref === ''
  )
    throw new Error(`${source}: not a Git repository source`)
  if (scp) repo = `git@${host}:${path}`
  else if (url.includes('://')) {
    const parsed = new URL(url)
    parsed.pathname = `/${at < 0 ? rest : rest.slice(0, at)}`
    repo = parsed.toString().replace(/\/$/, '')
  } else repo = `https://${host}/${at < 0 ? rest : rest.slice(0, at)}`
  return { type: 'git', repo, host, path, ...(ref ? { ref } : {}) }
}

/** The folder a local `path` names, from the folder of the settings file that lists it. */
const localPath = (path: string, base: string, userHome: string) =>
  path === '~' || path.startsWith('~/')
    ? join(userHome, path.slice(1))
    : isAbsolute(path)
      ? path
      : resolve(base, path)

/** npm by name, Git by host and path without the ref, a local folder by its path. */
function identity(source: PackageSource, entry: PackageSetting, userHome: string) {
  if (source.type === 'npm') return `npm:${source.name}`
  if (source.type === 'git') return `git:${source.host}/${source.path}`
  return `local:${localPath(source.path, entry.base, userHome)}`
}

/** Where the packages of `scope` install: `~/.ultimate/packages` or `<project>/.ultimate/packages`. */
const packagesFolder = (scope: PackageSetting['scope'], roots: InstallRoots) =>
  join(scope === 'user' ? roots.userHome : roots.projectRoot, '.ultimate/packages')

type InstallRoots = { userHome: string; projectRoot: string }

/** The end of a failed command's output, or its error. */
function failure(error: unknown) {
  const output = (error as { stderr?: string }).stderr?.trim()
  if (output) return output.split('\n').slice(-5).join('\n')
  return error instanceof Error ? error.message : String(error)
}

// No prompt can be answered here: a Git source that needs a login fails instead of waiting.
const run = (command: string, args: string[], cwd: string) =>
  exec(command, args, {
    cwd,
    timeout: 10 * 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })

async function installNpm(source: Extract<PackageSource, { type: 'npm' }>, folder: string) {
  const root = join(folder, 'npm')
  await mkdir(root, { recursive: true })
  if (!existsSync(join(root, 'package.json')))
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ name: 'ultimate-extensions', private: true }, null, 2),
    )
  // As Pi: no peer dependencies, so a package uses the host's copy of the packages it shares.
  await run(
    'npm',
    ['install', source.spec, '--prefix', root, '--legacy-peer-deps', '--no-audit', '--no-fund'],
    root,
  )
}

async function installGit(source: Extract<PackageSource, { type: 'git' }>, target: string) {
  await mkdir(join(target, '..'), { recursive: true })
  try {
    await run('git', ['clone', source.repo, target], join(target, '..'))
    if (source.ref) await run('git', ['checkout', source.ref], target)
    const manifest = JSON.parse(
      await readFile(join(target, 'package.json'), 'utf8').catch(() => '{}'),
    ) as { dependencies?: Record<string, string> }
    if (Object.keys(manifest.dependencies ?? {}).length)
      await run(
        'npm',
        ['install', '--omit=dev', '--legacy-peer-deps', '--no-audit', '--no-fund'],
        target,
      )
  } catch (error) {
    // A partial clone would count as installed at the next start.
    await rm(target, { recursive: true, force: true })
    throw error
  }
}

/** Install the folder's dependencies, or give the manifest path if it is not there yet. */
async function installLocal(root: string): Promise<string | undefined> {
  const modules = join(root, 'node_modules')
  const hasModules = await lstat(modules).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
      return false
    },
  )
  if (hasModules) return undefined
  const manifestPath = join(root, 'package.json')
  const manifest: { dependencies?: Record<string, string> } | undefined = await readFile(
    manifestPath,
    'utf8',
  ).then(
    (text) => JSON.parse(text),
    (error: NodeJS.ErrnoException) => {
      // A folder without a manifest can load its extensions. The manager watches for the manifest.
      if (error.code !== 'ENOENT') throw error
      return undefined
    },
  )
  if (manifest === undefined) return manifestPath
  if (!Object.keys(manifest.dependencies ?? {}).length) return undefined
  try {
    if (existsSync(join(root, 'pnpm-lock.yaml'))) {
      // Use this folder's workspace config, if present. Do not install an ancestor workspace.
      const args = ['install', '--frozen-lockfile', '--prod']
      if (!existsSync(join(root, 'pnpm-workspace.yaml'))) args.push('--ignore-workspace')
      await run('pnpm', args, root)
    } else {
      const args = existsSync(join(root, 'package-lock.json'))
        ? ['ci']
        : ['install', '--no-package-lock']
      await run('npm', [...args, '--prefix', root, '--omit=dev', '--no-audit', '--no-fund'], root)
    }
  } catch (error) {
    // Remove partial output so the next start or settings change can retry.
    await rm(modules, { recursive: true, force: true }).catch((cleanupError: unknown) => {
      throw new Error(`${failure(error)}\nCould not remove ${modules}: ${failure(cleanupError)}`, {
        cause: error,
      })
    })
    throw error
  }
  return undefined
}

/**
 * Install each missing package of `entries`, one after the other, and give the folders of all that are ready. A
 * project entry replaces a user entry with the same identity. A package that fails is skipped and named in
 * `failures`; the others are not affected.
 */
export async function installPackages(entries: readonly PackageSetting[], roots: InstallRoots) {
  const chosen = new Map<string, { entry: PackageSetting; source: PackageSource }>()
  const failures: PackageFailure[] = []
  for (const entry of entries) {
    try {
      const source = parsePackageSource(entry.source)
      const key = identity(source, entry, roots.userHome)
      // Delete first: a replacing project entry takes the place of the user entry in the order.
      if (entry.scope === 'project') chosen.delete(key)
      if (!chosen.has(key)) chosen.set(key, { entry, source })
    } catch (error) {
      failures.push({ source: entry.source, scope: entry.scope, message: failure(error) })
    }
  }
  const installed: InstalledPackage[] = []
  const pendingLocals: { root: string; path: string }[] = []
  for (const { entry, source } of chosen.values()) {
    const folder = packagesFolder(entry.scope, roots)
    const root =
      source.type === 'npm'
        ? join(folder, 'npm/node_modules', source.name)
        : source.type === 'git'
          ? join(folder, 'git', source.host, source.path)
          : localPath(source.path, entry.base, roots.userHome)
    try {
      if (source.type === 'local') {
        if (!existsSync(root)) {
          pendingLocals.push({ root, path: root })
          throw new Error(`${root} does not exist`)
        }
        if (await isFolder(root)) {
          const manifest = await installLocal(root)
          if (manifest) pendingLocals.push({ root, path: manifest })
        }
      } else if (source.type === 'npm') {
        if (!existsSync(join(root, 'package.json'))) await installNpm(source, folder)
      } else if (!existsSync(root)) await installGit(source, root)
      installed.push({ ...entry, root })
    } catch (error) {
      failures.push({ source: entry.source, scope: entry.scope, message: failure(error) })
    }
  }
  return { installed, failures, pendingLocals }
}

/** A `!`, `+` or `-` entry: it selects among the folders that the other entries give. */
const isOverride = (pattern: string) => /^[!+-]/.test(pattern)
const posix = (path: string) => path.split(sep).join('/')

/** Whether `folder` matches a glob of `patterns` by its path from `root`, its name, or its absolute path. */
const matchesAny = (folder: string, patterns: string[], root: string) =>
  patterns.some((pattern) =>
    [posix(relative(root, folder)), basename(folder), posix(folder)].some((path) =>
      matchesGlob(path, posix(normalize(pattern))),
    ),
  )
/** Whether `folder` is the exact path of one of `patterns`, from `root` or absolute. */
const matchesExact = (folder: string, patterns: string[], root: string) =>
  patterns.some((pattern) =>
    [posix(relative(root, folder)), posix(folder)].includes(posix(pattern.replace(/^\.\//, ''))),
  )

/**
 * The folders of `folders` that `patterns` select, with Pi's rules: plain entries include (all when there are none),
 * `!` excludes, `+` adds an exact path back, and `-` removes an exact path last.
 */
function applyPatterns(folders: string[], patterns: string[], root: string) {
  const of = (prefix: string) =>
    patterns.filter((pattern) => pattern.startsWith(prefix)).map((pattern) => pattern.slice(1))
  const includes = patterns.filter((pattern) => !isOverride(pattern))
  const excludes = of('!')
  const forced = of('+')
  const removed = of('-')
  let result = includes.length
    ? folders.filter((folder) => matchesAny(folder, includes, root))
    : [...folders]
  result = result.filter((folder) => !matchesAny(folder, excludes, root))
  for (const folder of folders)
    if (!result.includes(folder) && matchesExact(folder, forced, root)) result.push(folder)
  return result.filter((folder) => !matchesExact(folder, removed, root))
}

const isFolder = (path: string) =>
  stat(path).then(
    (found) => found.isDirectory(),
    () => false,
  )

/** The folders that the `ultimate.extensions` entries of a manifest name: an exact path, or each match of a glob. */
async function manifestFolders(entries: string[], root: string) {
  const folders: string[] = []
  for (const entry of entries.filter((item) => !isOverride(item))) {
    const matches = /[*?]/.test(entry)
      ? (await Array.fromAsync(glob(entry, { cwd: root })))
          // As Pi: a glob does not find a dot folder; an exact entry can name one.
          .filter((match) =>
            match.split(sep).every((part) => part === '..' || !part.startsWith('.')),
          )
          // A grouping pattern such as `./*/*` must not list a dependency as an extension; an exact path can name one.
          .filter(
            (match) =>
              !relative(root, resolve(root, match)).split(sep).includes('node_modules'),
          )
          .toSorted()
          .map((match) => resolve(root, match))
      : [resolve(root, entry)]
    for (const match of matches)
      if (!folders.includes(match) && (await isFolder(match))) folders.push(match)
  }
  return applyPatterns(folders, entries.filter(isOverride), root)
}

/**
 * The extension folders of package `pkg`: the ones its manifest's `ultimate.extensions` names, or without that key
 * each folder in its `extensions/` folder; then narrowed by the settings entry's `extensions` patterns. Throws for a
 * malformed manifest.
 */
export async function packageFolders(pkg: InstalledPackage) {
  const manifest: { ultimate?: { extensions?: unknown } } = await readFile(
    join(pkg.root, 'package.json'),
    'utf8',
  ).then(
    (text) => JSON.parse(text),
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
      return {}
    },
  )
  const entries = manifest.ultimate?.extensions
  if (
    entries !== undefined &&
    (!Array.isArray(entries) || entries.some((entry) => typeof entry !== 'string'))
  )
    throw new Error('package.json ultimate.extensions must be an array of paths')
  const folders = entries
    ? await manifestFolders(entries as string[], pkg.root)
    : await readdir(join(pkg.root, 'extensions'), { withFileTypes: true }).then(
        async (found) => {
          const paths = found.map((item) => join(pkg.root, 'extensions', item.name)).toSorted()
          const result: string[] = []
          for (const path of paths) if (await isFolder(path)) result.push(path)
          return result
        },
        (error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error
          return []
        },
      )
  return pkg.extensions ? applyPatterns(folders, pkg.extensions, pkg.root) : folders
}
