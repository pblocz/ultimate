import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { basename, join, resolve } from 'node:path'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { afterEach, expect, it } from 'vitest'
import { exec } from '../../lib/exec.ts'
import { git } from '../git.ts'
import { discoverAgents } from '../../lib/agents.ts'
import { projectSkills } from '../../server/skills.ts'
import { facetsOf, fauxServer, post, removeTemp, temp, until } from '../helpers.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

/** Set `values` on `process.env` until the test ends: the server's npm and Git commands inherit it. */
function environment(values: Record<string, string | undefined>) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]))
  const apply = (next: Record<string, string | undefined>) => {
    for (const [key, value] of Object.entries(next))
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
  }
  apply(values)
  cleanup.push(async () => apply(previous))
}

/** A Git repository `team/tools` under `remotes`, tagged `v1`, with a later commit on main. */
async function gitRemote(remotes: string) {
  const repository = join(remotes, 'team/tools')
  await mkdir(repository, { recursive: true })
  await git(repository, 'init', '-b', 'main')
  await git(repository, 'config', 'user.email', 'test@example.com')
  await git(repository, 'config', 'user.name', 'Test')
  await writeFile(join(repository, 'package.json'), JSON.stringify({ name: 'tools' }))
  await writeFile(join(repository, 'version.txt'), 'v1')
  await git(repository, 'add', '.')
  await git(repository, 'commit', '-m', 'v1')
  await git(repository, 'tag', 'v1')
  await writeFile(join(repository, 'version.txt'), 'v2')
  await git(repository, 'commit', '-am', 'v2')
}

/** Route `https://example.test/` to `file://<remotes>/` for the Git commands of this test only. */
const gitRewrite = (remotes: string) => ({
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: `url.file://${remotes}/.insteadOf`,
  GIT_CONFIG_VALUE_0: 'https://example.test/',
})

type NpmPackage = { name: string; json?: object; files: Record<string, string> }

/** The package the npm tests install: a module with one export. */
const testPackage: NpmPackage = {
  name: 'ultimate-test-npm',
  json: { type: 'module', main: 'index.js' },
  files: { 'index.js': "export const marker = 'npm-dependency-marker'\n" },
}

/** An npm registry on loopback that serves version 1.0.0 of each of `packages`, from tarballs `npm pack` made. */
async function registry(root: string, packages: NpmPackage[] = [testPackage]) {
  const served = new Map<string, Buffer>()
  for (const item of packages) {
    const source = join(root, 'npm-source', item.name)
    await mkdir(source, { recursive: true })
    await writeFile(
      join(source, 'package.json'),
      JSON.stringify({ name: item.name, version: '1.0.0', ...item.json }),
    )
    for (const [file, text] of Object.entries(item.files)) {
      await mkdir(join(source, file, '..'), { recursive: true })
      await writeFile(join(source, file), text)
    }
    await exec('npm', ['pack', '--pack-destination', root], { cwd: source })
    served.set(item.name, await readFile(join(root, `${item.name}-1.0.0.tgz`)))
  }
  const requests: string[] = []
  const server = createHttpServer((request, response) => {
    requests.push(request.url ?? '')
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const name = (request.url ?? '').slice(1).split('/-/')[0]
    const tarball = served.get(name)
    if (tarball && request.url === `/${name}`) {
      const json = packages.find((item) => item.name === name)?.json ?? {}
      response.setHeader('Content-Type', 'application/json')
      response.end(
        JSON.stringify({
          name,
          'dist-tags': { latest: '1.0.0' },
          versions: {
            '1.0.0': {
              ...json,
              name,
              version: '1.0.0',
              dist: {
                tarball: `${base}/${name}/-/${name}-1.0.0.tgz`,
                shasum: createHash('sha1').update(tarball).digest('hex'),
                integrity: `sha512-${createHash('sha512').update(tarball).digest('base64')}`,
              },
            },
          },
        }),
      )
      return
    }
    if (tarball && request.url === `/${name}/-/${name}-1.0.0.tgz`) {
      response.end(tarball)
      return
    }
    response.statusCode = 404
    response.end('{}')
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const close = () => new Promise<void>((done) => server.close(() => done()))
  cleanup.push(async () => {
    if (server.listening) await close()
  })
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, requests, close }
}

/** The JavaScript of the bundle that a page load of `server` builds, with `state` as its home. */
async function bundleText(server: { url: string }, state: string) {
  expect((await fetch(server.url)).ok).toBe(true)
  const manifest = JSON.parse(await readFile(join(state, 'web/manifest.json'), 'utf8'))
  const assets = join(state, 'web', manifest.id, 'assets')
  const files = (await readdir(assets)).filter((file) => file.endsWith('.js'))
  return (await Promise.all(files.map((file) => readFile(join(assets, file), 'utf8')))).join('\n')
}

/** The package lines of the manager's diagnostics. */
const skipped = async (server: Awaited<ReturnType<typeof fauxServer>>) =>
  (await server.extensions.info.diagnostics()).filter((line) => line.startsWith('Package '))

it('installs npm, Git and local packages once, skips the ones that fail, and keeps running', async () => {
  const home = await temp('ultimate-packages-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  const remotes = join(home, 'remotes')
  await gitRemote(remotes)
  const npm = await registry(home)
  environment({
    ...gitRewrite(remotes),
    npm_config_registry: npm.url,
    npm_config_cache: join(home, 'npm-cache'),
    npm_config_update_notifier: 'false',
    // The second start tries the failed package again with the registry closed: fail at once.
    npm_config_fetch_retries: '0',
  })
  await mkdir(join(home, 'local-tools'), { recursive: true })
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({
      packages: [
        'npm:ultimate-test-npm@1.0.0',
        'git:example.test/team/tools@v1',
        // Relative to the folder of this settings file.
        '../../local-tools',
        { source: 'npm:ultimate-test-missing@1.0.0', extensions: ['*'] },
        './missing-folder',
        'github:team/tools',
      ],
    }),
  )
  const options = {
    userHome,
    home: join(home, 'state'),
    projectRoot: join(home, 'project'),
    faux: fauxProvider(),
    port: 0,
  }
  await mkdir(options.projectRoot, { recursive: true })
  const first = await fauxServer({ ...options, ultimateRoot: resolve('.') })
  cleanup.push(() => first.close())

  const packages = join(userHome, '.ultimate/packages')
  expect(
    JSON.parse(
      await readFile(join(packages, 'npm/node_modules/ultimate-test-npm/package.json'), 'utf8'),
    ),
  ).toMatchObject({ name: 'ultimate-test-npm', version: '1.0.0' })
  // The ref, not the later commit on main.
  expect(await readFile(join(packages, 'git/example.test/team/tools/version.txt'), 'utf8')).toBe(
    'v1',
  )
  // A local package is used where it is.
  expect((await readdir(packages)).toSorted()).toEqual(['git', 'npm'])
  const failed = await skipped(first)
  expect(failed).toHaveLength(3)
  expect(failed).toEqual(
    expect.arrayContaining([
      expect.stringMatching(
        /^Package npm:ultimate-test-missing@1\.0\.0 \(user\) is skipped: .*404/s,
      ),
      expect.stringMatching(
        /^Package \.\/missing-folder \(user\) is skipped: \/.*\/missing-folder does not exist$/,
      ),
      'Package github:team/tools (user) is skipped: github:team/tools: unknown source type',
    ]),
  )
  // The server runs: the extensions loaded and a conversation starts.
  expect(
    first.extensions.info().find((entry) => entry.name === 'subagents')?.server?.loadedAt,
  ).toBeTruthy()
  expect((await post(first, '/api/conversations')).status).toBe(201)
  const fetched = npm.requests.length
  expect(fetched).toBeGreaterThan(0)
  await first.close()

  // A second start with no registry and no Git remote: nothing installed is fetched again.
  await npm.close()
  environment({
    GIT_CONFIG_COUNT: undefined,
    GIT_CONFIG_KEY_0: undefined,
    GIT_CONFIG_VALUE_0: undefined,
  })
  const second = await fauxServer({ ...options, ultimateRoot: resolve('.') })
  cleanup.push(() => second.close())
  expect(npm.requests.length).toBe(fetched)
  const lines = await skipped(second)
  expect(lines.some((line) => line.includes('ultimate-test-npm@1.0.0 '))).toBe(false)
  expect(lines.some((line) => line.includes('example.test/team/tools'))).toBe(false)
  expect(lines.some((line) => line.includes('ultimate-test-missing'))).toBe(true)
})

it('installs no project package before the project is trusted, and installs it once trusted', async () => {
  const home = await temp('ultimate-packages-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  const projectRoot = join(home, 'project')
  const remotes = join(home, 'remotes')
  await gitRemote(remotes)
  environment(gitRewrite(remotes))
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ packages: ['git:example.test/team/tools@v1'] }),
  )
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    projectRoot,
    home: join(home, 'state'),
    localSetup: false,
    faux: fauxProvider(),
    port: 0,
  })
  cleanup.push(() => server.close())
  const installed = join(projectRoot, '.ultimate/packages/git/example.test/team/tools/version.txt')
  expect(existsSync(join(projectRoot, '.ultimate/packages'))).toBe(false)
  expect(await skipped(server)).toEqual([])

  expect(
    (await post(server, '/api/extensions/onboarding/actions/decide', { args: { local: true } }))
      .status,
  ).toBe(200)
  expect(await readFile(installed, 'utf8')).toBe('v1')
  expect(existsSync(join(userHome, '.ultimate/packages'))).toBe(false)
})

/** An extension folder at `path` whose server facet loads. */
async function extensionFolder(path: string) {
  await mkdir(path, { recursive: true })
  await writeFile(
    join(path, 'server.ts'),
    `import { defineExtension } from '@earendil-works/pi-durable'\nexport default defineExtension({ name: ${JSON.stringify(basename(path))} })`,
  )
}

/** A local package at `root` with `manifest` as its package.json and the extension folders `folders`. */
async function localPackage(root: string, manifest: object, folders: string[]) {
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
  for (const folder of folders) await extensionFolder(join(root, folder))
}

it('lists package extensions by manifest, filter and precedence, and names a bad manifest', async () => {
  const home = await temp('ultimate-packages-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  // A package without a manifest still loads the folders in extensions/.
  await extensionFolder(join(home, 'plain/extensions/alpha'))
  await extensionFolder(join(home, 'plain/extensions/beta'))
  // Globs and exclusions from the package root, and a path outside it.
  await localPackage(
    join(home, 'listed'),
    {
      name: 'listed',
      ultimate: { extensions: ['./exts/*', '!./exts/skipped', '../outside/gamma'] },
    },
    ['exts/delta', 'exts/skipped', 'exts/.hidden'],
  )
  await extensionFolder(join(home, 'outside/gamma'))
  // beta has a web facet, an agent, a skill, and a file that another extension imports.
  const beta = join(home, 'plain/extensions/beta')
  await writeFile(
    join(beta, 'web.tsx'),
    "import { defineWebExtension } from '@/sdk'; console.log('beta-web-marker'); export default defineWebExtension({ name: 'beta' })",
  )
  await mkdir(join(beta, 'agents'))
  await writeFile(
    join(beta, 'agents/beta-agent.md'),
    '---\nname: beta-agent\ndescription: Package agent\ntools: [read]\n---\nHelp.\n',
  )
  await mkdir(join(beta, 'skills/beta-skill'), { recursive: true })
  await writeFile(
    join(beta, 'skills/beta-skill/SKILL.md'),
    '---\nname: beta-skill\ndescription: Package skill\n---\nBody.\n',
  )
  await writeFile(join(beta, 'value.ts'), "export const value = 'from beta'")
  await writeFile(
    join(home, 'listed/exts/delta/server.ts'),
    `import { defineExtension } from '@earendil-works/pi-durable'
import { value } from '@ultimate/ext/beta/value.ts'
export default defineExtension({ name: 'delta' })
export const actions = { value: async () => value }
`,
  )
  // The settings entry narrows the package's folders.
  await localPackage(join(home, 'narrowed'), { name: 'narrowed' }, [
    'extensions/kept',
    'extensions/dropped',
  ])
  await localPackage(join(home, 'broken'), { name: 'broken', ultimate: { extensions: './x' } }, [])
  // A folder wins over a package with the same name at the same scope.
  await extensionFolder(join(userHome, '.ultimate/extensions/alpha'))
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({
      packages: [
        join(home, 'plain'),
        join(home, 'listed'),
        { source: join(home, 'narrowed'), extensions: ['kept'] },
        join(home, 'broken'),
      ],
    }),
  )
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    projectRoot,
    home: join(home, 'state'),
    faux: fauxProvider(),
    port: 0,
  })
  cleanup.push(() => server.close())

  const outside = server.extensions
    .list()
    .filter((entry) => entry.source !== 'builtin')
    .map((entry) => [entry.name, entry.path, entry.source])
  expect(outside).toEqual([
    ['alpha', join(userHome, '.ultimate/extensions/alpha'), 'user'],
    ['beta', join(home, 'plain/extensions/beta'), 'user'],
    ['delta', join(home, 'listed/exts/delta'), 'user'],
    ['gamma', join(home, 'outside/gamma'), 'user'],
    ['kept', join(home, 'narrowed/extensions/kept'), 'user'],
  ])
  for (const name of ['beta', 'delta', 'gamma', 'kept'])
    expect(
      server.extensions.info().find((entry) => entry.name === name)?.server?.loadedAt,
    ).toBeTruthy()
  expect(facetsOf(server)).toContain(join(beta, 'web.tsx'))
  // A page load builds the bundle, with the package's web facet in it.
  expect(await bundleText(server, join(home, 'state'))).toContain('beta-web-marker')
  expect(
    (
      await discoverAgents(
        { ...server.host, agentFolders: server.extensions.agentFolders },
        server.host.modelRuntime,
      )
    ).definitions.map((definition) => definition.name),
  ).toContain('beta-agent')
  expect(
    projectSkills(server.host, projectRoot, server.extensions.info()).skills.map(
      (skill) => skill.name,
    ),
  ).toContain('beta-skill')
  expect(
    (await post(server, '/api/extensions/delta/actions/value', { args: null })).data,
  ).toMatchObject({ result: 'from beta' })
  // The folders of the user scope and the checkout load as before: the user folder wins over the package (D2).
  expect(server.extensions.info().find((entry) => entry.name === 'alpha')?.path).toBe(
    join(userHome, '.ultimate/extensions/alpha'),
  )
  expect(
    server.extensions.info().find((entry) => entry.name === 'subagents')?.server?.loadedAt,
  ).toBeTruthy()
  expect(await skipped(server)).toEqual([
    `Package ${join(home, 'broken')} (user) is skipped: package.json ultimate.extensions must be an array of paths`,
  ])
})

it('loads a package extension with its own npm dependency in the server and the browser bundle', async () => {
  const home = await temp('ultimate-packages-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  const npm = await registry(home)
  // A Git package that depends on the registry's package and takes pi-durable from the host as a peer.
  const remotes = join(home, 'remotes')
  const repository = join(remotes, 'team/withdep')
  const extension = join(repository, 'extensions/withdep')
  await mkdir(extension, { recursive: true })
  await writeFile(
    join(repository, 'package.json'),
    JSON.stringify({
      name: 'withdep',
      dependencies: { 'ultimate-test-npm': '1.0.0' },
      peerDependencies: { '@earendil-works/pi-durable': '*' },
    }),
  )
  await writeFile(
    join(extension, 'server.ts'),
    `import { defineExtension } from '@earendil-works/pi-durable'
import { marker } from 'ultimate-test-npm'
export default defineExtension({ name: 'withdep' })
export const actions = { marker: async () => marker }
`,
  )
  await writeFile(
    join(extension, 'web.tsx'),
    `import { defineWebExtension } from '@/sdk'
import { marker } from 'ultimate-test-npm'
console.log(marker)
export default defineWebExtension({ name: 'withdep' })
`,
  )
  await git(repository, 'init', '-b', 'main')
  await git(repository, 'add', '.')
  await git(
    repository,
    '-c',
    'user.email=t@example.com',
    '-c',
    'user.name=T',
    'commit',
    '-m',
    'one',
  )
  environment({
    ...gitRewrite(remotes),
    npm_config_registry: npm.url,
    npm_config_cache: join(home, 'npm-cache'),
    npm_config_update_notifier: 'false',
    npm_config_fetch_retries: '0',
  })
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({ packages: ['git:example.test/team/withdep'] }),
  )
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    projectRoot,
    home: join(home, 'state'),
    faux: fauxProvider(),
    port: 0,
  })
  cleanup.push(() => server.close())

  const installed = join(userHome, '.ultimate/packages/git/example.test/team/withdep')
  expect(existsSync(join(installed, 'node_modules/ultimate-test-npm/index.js'))).toBe(true)
  // The peer is not installed: the extension uses the host's copy.
  expect(existsSync(join(installed, 'node_modules/@earendil-works'))).toBe(false)
  expect(await skipped(server)).toEqual([])
  expect(
    server.extensions.info().find((entry) => entry.name === 'withdep')?.server?.error,
  ).toBeUndefined()
  expect(
    await server.extensions.invoke('withdep', 'marker', {}, new AbortController().signal),
  ).toBe('npm-dependency-marker')
  expect(await bundleText(server, join(home, 'state'))).toContain('npm-dependency-marker')
})

it('installs and loads a package added to settings while running, reloads its edits, and unloads it when removed', async () => {
  const home = await temp('ultimate-packages-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  const remotes = join(home, 'remotes')
  await gitRemote(remotes)
  await extensionFolder(join(remotes, 'team/tools/extensions/remote-tool'))
  await git(join(remotes, 'team/tools'), 'add', '.')
  await git(join(remotes, 'team/tools'), 'commit', '-m', 'extension')
  environment(gitRewrite(remotes))
  const local = join(home, 'local')
  await localPackage(local, { name: 'local' }, ['extensions/local-tool'])
  const settings = join(userHome, '.ultimate/settings.json')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(settings, '{}')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    projectRoot,
    home: join(home, 'state'),
    faux: fauxProvider(),
    port: 0,
  })
  cleanup.push(() => server.close())
  const record = (name: string) => server.extensions.info().find((entry) => entry.name === name)
  expect(record('remote-tool')).toBeUndefined()

  await writeFile(settings, JSON.stringify({ packages: ['git:example.test/team/tools', local] }))
  await until(
    () => !!record('remote-tool')?.server?.loadedAt && !!record('local-tool')?.server?.loadedAt,
  )
  expect(record('remote-tool')?.path).toBe(
    join(userHome, '.ultimate/packages/git/example.test/team/tools/extensions/remote-tool'),
  )

  // An edit in a local package reloads its extension.
  await writeFile(
    join(local, 'extensions/local-tool/server.ts'),
    `import { defineExtension } from '@earendil-works/pi-durable'
export default defineExtension({ name: 'local-tool' })
export const actions = { edited: async () => 'edited' }
`,
  )
  await until(() => !!server.extensions.action('local-tool', 'edited'))

  await writeFile(settings, '{}')
  await until(() => !record('remote-tool') && !record('local-tool'))
  expect(server.extensions.list().some((entry) => entry.name === 'local-tool')).toBe(false)
})

it.each(['complete folder', 'folder before manifest'])(
  'installs a listed local package that appears outside the watch roots after start: %s',
  async (arrival) => {
    const home = await temp('ultimate-packages-')
    cleanup.push(() => removeTemp(home))
    const userHome = join(home, 'user')
    const projectRoot = join(home, 'project')
    const parent = join(home, 'outside', 'packages')
    const local = join(parent, 'late')
    const staged = join(home, 'staged')
    const dependency = join(home, 'local-dependency')
    await mkdir(dependency)
    await writeFile(
      join(dependency, 'package.json'),
      '{"name":"local-dependency","version":"1.0.0"}',
    )
    await localPackage(
      staged,
      { name: 'late', dependencies: { 'local-dependency': `file:${dependency}` } },
      ['extensions/late-tool'],
    )
    await mkdir(projectRoot)
    await mkdir(join(userHome, '.ultimate'), { recursive: true })
    await writeFile(
      join(userHome, '.ultimate/settings.json'),
      JSON.stringify({ packages: [local] }),
    )
    const server = await fauxServer({
      ultimateRoot: resolve('.'),
      userHome,
      projectRoot,
      home: join(home, 'state'),
      faux: fauxProvider(),
      port: 0,
    })
    cleanup.push(() => server.close())
    expect(await skipped(server)).toContain(
      `Package ${local} (user) is skipped: ${local} does not exist`,
    )

    await mkdir(parent, { recursive: true })
    if (arrival === 'complete folder') await rename(staged, local)
    else {
      await mkdir(local)
      // Wait for discovery to accept the folder without a manifest before the rest of the package arrives.
      await until(async () => (await skipped(server)).length === 0)
      await rename(join(staged, 'extensions'), join(local, 'extensions'))
      await writeFile(join(local, 'package.json'), await readFile(join(staged, 'package.json')))
    }
    await until(
      () =>
        !!server.extensions.info().find((entry) => entry.name === 'late-tool')?.server?.loadedAt,
    )
    expect(existsSync(join(local, 'node_modules/local-dependency/package.json'))).toBe(true)
    expect(await skipped(server)).toEqual([])
  },
)

it('loads the extensions a template package lists from the packages it depends on', async () => {
  const home = await temp('ultimate-packages-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  const server = (name: string) =>
    `import { defineExtension } from '@earendil-works/pi-durable'\nexport default defineExtension({ name: '${name}' })\n`
  const npm = await registry(home, [
    { name: 'ext-one', files: { 'extensions/one/server.ts': server('one') } },
    { name: 'ext-two', files: { 'extensions/two/server.ts': server('two') } },
    {
      name: 'starter',
      json: {
        dependencies: { 'ext-one': '1.0.0', 'ext-two': '1.0.0' },
        // Nested and hoisted installs, as Pi packages list a dependency's files.
        ultimate: {
          extensions: [
            'node_modules/ext-one/extensions/one',
            '../ext-one/extensions/one',
            'node_modules/ext-two/extensions/two',
            '../ext-two/extensions/two',
          ],
        },
      },
      files: {},
    },
  ])
  environment({
    npm_config_registry: npm.url,
    npm_config_cache: join(home, 'npm-cache'),
    npm_config_update_notifier: 'false',
    npm_config_fetch_retries: '0',
  })
  const settings = join(userHome, '.ultimate/settings.json')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(settings, JSON.stringify({ packages: ['npm:starter@1.0.0'] }))
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const running = await fauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    projectRoot,
    home: join(home, 'state'),
    faux: fauxProvider(),
    port: 0,
  })
  cleanup.push(() => running.close())
  const record = (name: string) => running.extensions.info().find((entry) => entry.name === name)
  const modules = join(userHome, '.ultimate/packages/npm/node_modules')
  expect(await skipped(running)).toEqual([])
  expect(record('one')?.path).toBe(join(modules, 'ext-one/extensions/one'))
  expect(record('two')?.path).toBe(join(modules, 'ext-two/extensions/two'))
  expect(record('one')?.server?.loadedAt).toBeTruthy()
  expect(record('two')?.server?.loadedAt).toBeTruthy()

  await writeFile(
    settings,
    JSON.stringify({ packages: ['npm:starter@1.0.0'], extensions: { disable: ['two'] } }),
  )
  await until(() => record('two')?.enabled === false && !record('two')?.server?.loadedAt)
  expect(record('one')?.server?.loadedAt).toBeTruthy()
})
