/**
 * The web UI, served as a production bundle. `web-build.ts` builds it in a process of its own, into
 * `<home>/web/<id>/`, when a page asks for it and it is stale; while a page is open, a change to its sources rebuilds
 * it at once and the page reloads onto it (`system.web.id`). A facet that fails to build is left out with its error,
 * so its card shows the error and the rest runs; any other failure keeps the previous bundle and raises a notice.
 */
import { createReadStream } from 'node:fs'
import { mkdir, readdir, readFile, realpath, rename, rm, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, relative, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { exec } from '@ultimate/lib/exec.ts'
import { writeTextAtomically } from '@ultimate/lib/json-file.ts'
import type {
  ExtensionChange,
  ExtensionEntry,
  ExtensionList,
  Watch,
} from '@ultimate/server/extensions.ts'
import type { WebBuildRequest, WebBuildResult } from '@ultimate/server/web-build.ts'
import { type AppIdentity, carriesIdentity, manifestOf, pageOf } from './identity.ts'

interface Manifest {
  id: string
  /** When the build started: a source changed after it makes the bundle stale. */
  at: number
  inputs: string[]
  facets: string[]
  /** Folders of facets left out because they did not build: any change in one may fix it. */
  broken: string[]
  /** Bundles replaced by this one, by when: kept for pages still loading them, across restarts too. */
  retired: Record<string, number>
}

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

/** The enabled web facets' `web.tsx` paths in the extension manager's `list`, as the bundle's loader map keys them. */
export function webFacets(list: readonly ExtensionEntry[]) {
  return list
    .filter((entry) => entry.enabled && entry.files.includes('web.tsx'))
    .map((entry) => join(entry.path, 'web.tsx'))
}

export async function createWeb(options: {
  ultimateRoot: string
  home: string
  watch: Watch
  /** The extension manager's list, and its changes: the bundle watches no extension folder itself. */
  extensions: ExtensionList
  /** Settles once the checkout and its packages can be read: each build waits for it. */
  before: () => Promise<unknown>
  /** Open browser pages: with none, a change only marks the bundle stale. */
  pages: () => number
  /** The project's own name and icon for the installed app; the stock files when it sets neither. */
  identity: () => Promise<AppIdentity>
  /** A new bundle is current, or a build started or ended. */
  changed: () => void
  notice: (message: string) => void
}) {
  const { ultimateRoot, extensions } = options
  const folder = join(options.home, 'web')
  const webRoot = join(ultimateRoot, 'web')
  const always = [join(ultimateRoot, 'vite.config.ts'), join(ultimateRoot, 'pnpm-lock.yaml')]
  let manifest = await readFile(join(folder, 'manifest.json'), 'utf8').then(
    (text) => {
      try {
        return JSON.parse(text) as Manifest
      } catch {
        return undefined // Unreadable: build afresh.
      }
    },
    () => undefined, // No bundle yet: the first page builds one.
  )
  let inputs = new Set(manifest?.inputs)
  let brokenRoots = manifest?.broken ?? []
  /** Bundles replaced in this process, by when: a page still loading one may ask for its chunks for a while. */
  const retired = new Map(Object.entries(manifest?.retired ?? {}))
  let stale = !manifest || !(await fresh(manifest))
  let building: Promise<void> | undefined
  let changedFiles: string[] = []
  /** The last build's facets left out with their errors, or the error that failed it as a whole. */
  let left: { file: string; error: string }[] = []
  let failed: string | undefined
  let pending = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const closing = new AbortController()

  async function fresh(current: Manifest) {
    const facets = webFacets(extensions.list())
    // A broken facet may have been fixed while the host was down: try it again.
    if (current.broken?.length || facets.join('\0') !== current.facets.join('\0')) return false
    return !(await changedSince(current.inputs, current.at))
  }

  /** Whether a file in `files` was saved after `at`. */
  async function savedSince(files: string[], at: number) {
    const times = await Promise.all(
      files.map((file) =>
        stat(file).then(
          (info) => info.mtimeMs,
          () => 0, // Removed: the watcher reports that on its own.
        ),
      ),
    )
    return times.some((time) => time > at)
  }

  async function changedSince(files: string[], at: number) {
    const times = await Promise.all(
      files.map((file) =>
        stat(file).then(
          (info) => info.mtimeMs,
          () => Number.POSITIVE_INFINITY, // A missing source changed.
        ),
      ),
    )
    return times.some((time) => time > at)
  }

  async function buildOnce() {
    const at = Date.now()
    const targets = [...extensions.list()]
    const facets = webFacets(targets)
    const outDir = join(folder, 'next')
    const broken: Record<string, string> = {}
    const brokenFolders: string[] = []
    let result: WebBuildResult
    for (;;) {
      const request: WebBuildRequest = {
        ultimateRoot,
        extensions: targets,
        outDir,
        cacheDir: join(options.home, 'vite'),
        broken,
      }
      const { stdout } = await exec(
        process.execPath,
        [join(ultimateRoot, 'server/web-build.ts'), JSON.stringify(request)],
        // The server's Vite set NODE_ENV to development; inherited, the bundle would ship React's development build.
        {
          cwd: ultimateRoot,
          maxBuffer: 64 * 1024 * 1024,
          env: { ...process.env, NODE_ENV: 'production' },
          signal: closing.signal,
        },
      )
      result = JSON.parse(stdout.trim().split('\n').at(-1)!) as WebBuildResult
      if ('inputs' in result) break
      const file = result.error.file
      const facet =
        file &&
        targets.find(
          (entry) => entry.files.includes('web.tsx') && file.startsWith(entry.target + sep),
        )
      if (!facet || facet.name in broken) {
        failed = `The web UI did not build${file ? ` (${relative(ultimateRoot, file)})` : ''}: ${result.error.message}`
        options.notice(failed)
        return
      }
      broken[facet.name] = result.error.message
      brokenFolders.push(facet.target)
      left.push({ file: join(facet.path, 'web.tsx'), error: result.error.message })
      options.notice(`${join(facet.path, 'web.tsx')} did not build: ${result.error.message}`)
    }
    // Every file's name and content: a facet's own chunk or a public file changes without index.html changing.
    const digest = createHash('sha256')
    for (const file of (await readdir(outDir, { recursive: true })).toSorted()) {
      const full = join(outDir, file)
      if ((await stat(full)).isFile()) digest.update(file + '\0').update(await readFile(full))
    }
    const id = digest.digest('hex').slice(0, 12)
    const target = join(folder, id)
    // An identical bundle is already there, maybe being served: keep it.
    if (
      await stat(target).then(
        () => true,
        () => false, // Not built before.
      )
    )
      await rm(outDir, { recursive: true, force: true })
    else await rename(outDir, target)
    const publicFiles = (
      await readdir(join(webRoot, 'public'), { recursive: true }).catch(() => [])
    ) // No public files.
      .map((file) => join(webRoot, 'public', file))
    const next: Manifest = {
      id,
      at,
      inputs: [
        ...new Set([
          ...result.inputs.filter((file) => !file.includes('/node_modules/')),
          ...always,
          join(webRoot, 'index.html'),
          ...publicFiles,
        ]),
      ],
      facets,
      broken: brokenFolders,
      retired: {},
    }
    const switched = manifest?.id !== id
    if (manifest && switched) retired.set(manifest.id, Date.now())
    retired.delete(id)
    // Bundles replaced over ten minutes ago go; a page that slow to load reloads onto the current one anyway.
    for (const [old, since] of retired) if (Date.now() - since > 10 * 60_000) retired.delete(old)
    next.retired = Object.fromEntries(retired)
    await writeTextAtomically(join(folder, 'manifest.json'), JSON.stringify(next))
    manifest = next
    inputs = new Set(next.inputs)
    brokenRoots = next.broken
    // A source saved while the build read it, such as a new facet's file it had not seen yet: build again.
    if (await savedSince(result.inputs, at)) stale = true
    for (const name of await readdir(folder))
      if (name !== id && !name.startsWith('.') && name !== 'manifest.json' && !retired.has(name))
        await rm(join(folder, name), { recursive: true, force: true })
  }

  /** Build while stale, one build at a time; changes during a build build again after it. */
  function update() {
    building ??= (async () => {
      try {
        await mkdir(folder, { recursive: true })
        while (stale && !closing.signal.aborted) {
          await options.before()
          stale = false
          changedFiles = [...pending]
          pending = new Set()
          left = []
          failed = undefined
          options.changed()
          try {
            await buildOnce()
          } catch (error) {
            if (!closing.signal.aborted) {
              failed = `The web UI did not build: ${String(error)}`
              options.notice(failed)
            }
          }
        }
      } finally {
        building = undefined
        options.changed()
      }
    })()
    return building
  }

  function touched(file: string) {
    pending.add(relative(ultimateRoot, file).startsWith('..') ? file : relative(ultimateRoot, file))
    stale = true
    clearTimeout(timer)
    if (options.pages() > 0) timer = setTimeout(() => void update(), 150)
  }
  const inside = (file: string, root: string) => file === root || file.startsWith(root + sep)
  const onChange = (file: string) => {
    if (file.includes(`${sep}node_modules${sep}`)) return
    if (inside(file, webRoot) || always.includes(file) || inputs.has(file)) touched(file)
  }
  const onStructure = (file: string) => {
    if (file.includes(`${sep}node_modules${sep}`)) return
    if (inside(file, webRoot)) touched(file)
  }
  /** A change in an extension folder, or to the list itself, as the extension manager saw it. */
  const onExtension = ({ file, structure: listed }: ExtensionChange) => {
    if (listed || inputs.has(file)) return touched(file)
    void realpath(file).then(
      (real) =>
        (inputs.has(real) || brokenRoots.some((root) => inside(real, root))) && touched(file),
      () => touched(file), // Gone since the event: a source of the bundle may have been removed.
    )
  }
  const structure = ['add', 'unlink', 'addDir', 'unlinkDir'] as const
  const stopExtensions = extensions.watch(onExtension)
  const stopFiles = options.watch((watcher) => {
    watcher.add(webRoot)
    watcher.on('change', onChange)
    for (const event of structure) watcher.on(event, onStructure)
    return () => {
      watcher.off('change', onChange)
      for (const event of structure) watcher.off(event, onStructure)
    }
  })
  const unwatch = () => {
    stopFiles()
    stopExtensions()
  }

  /** `path` in bundle `id`, when it is a file there. */
  async function bundled(id: string, path: string) {
    const base = join(folder, id)
    const full = resolve(base, '.' + path)
    if (!inside(full, base)) return undefined
    return stat(full).then(
      (info) => (info.isFile() ? full : undefined),
      () => undefined, // Not in this bundle.
    )
  }

  return {
    info: () => ({
      id: manifest?.id ?? '',
      changed: changedFiles,
      ...(building ? { building: true } : {}),
      ...(left.length ? { left } : {}),
      ...(failed ? { error: failed } : {}),
    }),
    /** The facets the bundle's loader map holds, by web.tsx path, as the next build will see them. */
    facets: () => webFacets(extensions.list()),
    /** Rebuild now when a page is open, else at the next page load; settles once applied. */
    async rebuild() {
      stale = true
      if (options.pages() > 0 || building) await update()
    },
    async handle(request: IncomingMessage, response: ServerResponse) {
      if (stale || !manifest) await update()
      // One bundle for the whole request, though a build may finish while it is served.
      const current = manifest
      if (!current) {
        response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
        response.end('The web UI did not build; the notices name the error.')
        return
      }
      const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
      // The identity of the installed app: the manifest, its icons, and the home-screen title and links of the page.
      const identity = carriesIdentity(path) ? await options.identity() : {}
      const pageIcons = identity.pageIcons
      const icon =
        identity.icons?.find((entry) => entry.url === path) ??
        (pageIcons &&
          (pageIcons.favicon.url === path
            ? pageIcons.favicon
            : pageIcons.appleTouch.url === path
              ? pageIcons.appleTouch
              : undefined))
      if (icon) {
        response.writeHead(200, { 'Content-Type': icon.type, 'Cache-Control': 'no-cache' })
        response.end(icon.bytes)
        return
      }
      if (path === '/manifest.webmanifest' && (identity.name || identity.icons)) {
        response.writeHead(200, {
          'Content-Type': types['.webmanifest'],
          'Cache-Control': 'no-cache',
        })
        response.end(
          manifestOf(
            await readFile(join(folder, current.id, 'manifest.webmanifest'), 'utf8'),
            identity,
          ),
        )
        return
      }
      let found: string | undefined
      if (path !== '/' && path !== '/index.html')
        for (const id of [current.id, ...retired.keys()]) {
          found = await bundled(id, path)
          if (found) break
        }
      if (!found) {
        if (extname(path) && path !== '/index.html') {
          response.writeHead(404)
          response.end()
          return
        }
        // The app, for every route: it names its bundle, so the page knows when a new one is current.
        const html = pageOf(
          (await readFile(join(folder, current.id, 'index.html'), 'utf8')).replace(
            '<head>',
            `<head><meta name="ultimate-web" content="${current.id}">`,
          ),
          identity,
        )
        response.writeHead(200, {
          'Content-Type': types['.html'],
          'Cache-Control': 'no-cache',
        })
        response.end(html)
        return
      }
      const gzip =
        /\bgzip\b/.test(request.headers['accept-encoding'] ?? '') &&
        (await stat(found + '.gz').then(
          () => true,
          () => false, // Small files are not compressed.
        ))
      response.writeHead(200, {
        'Content-Type': types[extname(found)] ?? 'application/octet-stream',
        // Asset names carry their content hash; the other public files can change in place.
        'Cache-Control': path.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
        ...(gzip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
      })
      createReadStream(gzip ? found + '.gz' : found)
        .on('error', () => response.destroy())
        .pipe(response)
    },
    close() {
      clearTimeout(timer)
      unwatch()
      // A build no one will be served: stop it rather than wait for it.
      closing.abort()
      return building
    },
  }
}
