import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import type { Plugin } from 'vite-plus'
import type { ExtensionEntry } from './discovery.ts'
import { resolveModuleName } from './vite-names.ts'
import { extensionTests } from '../shared/extension-api.ts'

const virtual = 'virtual:ultimate/web-facets'
const resolved = '\0' + virtual
/**
 * The `virtual:ultimate/web-facets` loader map, the extension sources of Tailwind's stylesheet, and the `@ultimate/…`
 * names for server and browser code of the extensions in `list`, the extension manager's list. `broken` names facets
 * whose loader fails with the given message instead of importing them, so one broken facet leaves the bundle buildable.
 */
export function extensionModules(
  ultimateRoot: string,
  list: () => readonly ExtensionEntry[],
  broken: Record<string, string> = {},
): Plugin {
  let sourcesFile = ''
  return {
    name: 'ultimate:extension-modules',
    configResolved(config) {
      sourcesFile = join(config.cacheDir, 'extension-sources.css')
    },
    enforce: 'pre',
    async config() {
      const modules = join(ultimateRoot, 'node_modules')
      const entries = await readdir(modules)
      const packages = (
        await Promise.all(
          entries
            .filter((name) => !name.startsWith('.'))
            .map(async (name) =>
              name.startsWith('@')
                ? (await readdir(join(modules, name))).map((child) => `${name}/${child}`)
                : [name],
            ),
        )
      ).flat()
      return { resolve: { dedupe: packages } }
    },
    async resolveId(id, importer, options) {
      if (id === virtual) return resolved
      // A name of an extension that is no built-in resolves to the folder the manager lists for it.
      const named = await resolveModuleName(
        ultimateRoot,
        id,
        importer,
        (file) => this.resolve(file, importer, { ...options, skipSelf: true }),
        async (name) => list().find((entry) => entry.name === name && !entry.error)?.target,
      )
      if (named) return named
      if (
        !importer ||
        options.ssr ||
        !list().some(
          (entry) => entry.source !== 'builtin' && importer.startsWith(entry.path + '/'),
        ) ||
        id.startsWith('.') ||
        id.startsWith('/') ||
        id.startsWith('\0')
      )
        return undefined
      if (id.startsWith('@/'))
        return this.resolve(join(ultimateRoot, 'web/src', id.slice(2)), importer, {
          ...options,
          skipSelf: true,
        })
      if (id.startsWith('node:')) return undefined
      const dependency = await this.resolve(id, join(ultimateRoot, 'package.json'), {
        ...options,
        skipSelf: true,
      })
      return dependency
    },
    async load(id) {
      if (id.split('?')[0] === join(ultimateRoot, 'web/src/index.css')) {
        // Each listed folder by its target: Tailwind skips a git-ignored symlinked extension inside a root.
        const folders = list()
          .filter((entry) => !entry.error && existsSync(entry.target))
          .map((entry) => entry.target)
        const sources = [
          ...folders.map((folder) => `@source ${JSON.stringify(folder)};\n`),
          // An extension's tests are not part of it: their strings are no classes of the UI.
          ...folders.map(
            (folder) => `@source not ${JSON.stringify(join(folder, extensionTests))};\n`,
          ),
        ].join('')
        // Tailwind keeps its compiler, and so its sources, until an imported file's mtime changes: the sources live in
        // their own file, rewritten when the list changes: a folder or link added, or the project's trust changed. A
        // scanner never picks up a source folder that was missing when it started, so only existing folders are listed.
        const current = await readFile(sourcesFile, 'utf8').catch(() => undefined) // Missing until the first write.
        if (current !== sources) {
          await mkdir(dirname(sourcesFile), { recursive: true })
          await writeFile(sourcesFile, sources)
        }
        return (
          (await readFile(join(ultimateRoot, 'web/src/index.css'), 'utf8')) +
          `\n@import ${JSON.stringify(sourcesFile)};\n`
        )
      }
      if (id !== resolved) return undefined
      const facets = list().filter((entry) => entry.enabled && entry.files.includes('web.tsx'))
      const entries = facets.map(
        (entry) =>
          `${JSON.stringify(join(entry.path, 'web.tsx'))}: ${
            entry.name in broken
              ? `() => Promise.reject(new Error(${JSON.stringify(broken[entry.name])}))`
              : // By target, as the server facet loads: Vite keeps a URL bound to the file it first resolved to.
                `() => import(${JSON.stringify(join(entry.target, 'web.tsx'))})`
          }`,
      )
      return `export const loaders = {${entries.join(',')}};`
    },
  }
}
