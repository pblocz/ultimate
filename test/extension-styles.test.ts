/**
 * Extension classes reach the stylesheet: Tailwind scans each listed folder, and the list follows a folder that appears
 * while the host runs. The class extraction runs over a checkout of its own, so the scan stays small; the list itself
 * comes from the real extension manager over the harness.
 */ import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { createServer as createViteServer } from 'vite-plus'
import { afterAll, expect, it } from 'vitest'
import { discoverExtensions } from '../server/discovery.ts'
import { extensionModules } from '../server/vite-extensions.ts'
import { extensionHarness } from './extension-harness.ts'
import { linkDependencies, removeTemp, sharedSource, temp, until } from './helpers.ts'

const homes: string[] = []
afterAll(async () => {
  for (const home of homes.splice(0)) await removeTemp(home)
})

it('extracts the classes of an extension folder into the stylesheet', async () => {
  const root = await temp('ultimate-styles-root-')
  homes.push(root)
  await mkdir(join(root, 'web/src'), { recursive: true })
  // Tailwind's own detection is off, so only the folders the manager lists are scanned, as the app's stylesheet does
  // with its `@source` rules.
  await writeFile(join(root, 'web/src/index.css'), "@import 'tailwindcss' source(none);\n")
  const folder = join(root, 'extensions/scratch')
  await mkdir(folder, { recursive: true })
  await writeFile(
    join(folder, 'web.tsx'),
    'export const Chevron = () => <span className="rotate-[37deg]" />\n',
  )
  const projectRoot = join(root, 'project')
  await mkdir(projectRoot)
  await linkDependencies(root)
  const list = await discoverExtensions(root, projectRoot, root)
  const vite = await createViteServer({
    configFile: false,
    root,
    cacheDir: join(root, '.vite'),
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [extensionModules(root, () => list), tailwindcss()],
  })
  try {
    // Each build compiles again: a cached module would answer with the sheet it built before the folder changed.
    const sheet = async () => {
      vite.moduleGraph.invalidateAll()
      return (await vite.transformRequest('/web/src/index.css'))?.code ?? ''
    }
    // A class only the folder names: Tailwind found the folder through the list the manager gives.
    expect(await sheet()).toContain('37deg')
    // The scan leaves the folder's tests out: an extension's tests hold no classes of the UI.
    await mkdir(join(folder, 'test'), { recursive: true })
    await writeFile(
      join(folder, 'test/scratch.test.ts'),
      'export const Query = () => <span className="rotate-[61deg]" />\n',
    )
    expect(await sheet()).not.toContain('61deg')
  } finally {
    await vite.close()
  }
})

it('builds the classes of a project extension folder renamed in while the host runs', async () => {
  const home = await temp('ultimate-styles-')
  homes.push(home)
  const projectRoot = join(home, 'project')
  const extensions = join(projectRoot, '.ultimate/extensions')
  await mkdir(extensions, { recursive: true })
  await mkdir(join(home, '.ultimate'))
  // Keep the core facets; the web channel is this fixture's own. The other built-in facets do not affect the list.
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web', 'update'] } }),
  )
  const server = await extensionHarness({
    ultimateRoot: await sharedSource(),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
    watchSources: true,
  })
  try {
    // A build asks for the stylesheet, which rewrites the list of folders it scans. Each build starts from the sources
    // again, as the web channel's build does.
    const sources = async () =>
      readFile(join(home, 'state/vite/extension-sources.css'), 'utf8').catch(() => '')
    const build = async () => {
      server.vite!.moduleGraph.invalidateAll()
      expect(await server.vite!.transformRequest('/web/src/index.css', { ssr: true })).toBeDefined()
      return sources()
    }
    expect(await build()).not.toContain('/scratch')
    const scratch = join(home, 'scratch')
    await mkdir(scratch)
    await writeFile(
      join(scratch, 'web.tsx'),
      'export const Chevron = () => <span className="rotate-[37deg]" />\n',
    )
    // Publish a complete facet before the watcher reports it: a build reads a folder that is already there.
    await rename(scratch, join(extensions, 'scratch'))
    await until(() =>
      server.extensions.list().some((entry) => entry.name === 'scratch' && entry.enabled),
    )
    // The next build scans the new folder.
    await until(async () => (await build()).includes(join(extensions, 'scratch')))
  } finally {
    await server.close()
  }
})
