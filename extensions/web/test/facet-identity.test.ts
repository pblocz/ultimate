/**
 * The facet's half of the installed-app identity: it reads the project's settings once per request for a path that
 * carries the identity, through `host.projectSettings()`, so an unchosen project serves the stock name and icons.
 * `createWeb` is stubbed, so no bundle is built and nothing listens.
 */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { type AppIdentity, iconUrls } from '../identity.ts'
import web from '../server.ts'
import { makePng, red } from './png.ts'

/** What `createWeb` was given, and the identity it would call for a request. */
const created = vi.hoisted(() => ({
  identity: undefined as (() => Promise<AppIdentity>) | undefined,
}))

vi.mock('../bundle.ts', () => ({
  createWeb: async (options: { identity: () => Promise<AppIdentity> }) => {
    created.identity = options.identity
    return {
      info: () => ({}),
      facets: () => [],
      rebuild: async () => {},
      handle: async () => {},
      close: async () => {},
    }
  },
}))

/** The host the facet needs, with one listener that never starts and the project settings this test reads. */
function host(projectRoot: string, projectSettings: () => Promise<Record<string, unknown>>) {
  const stop = () => () => {}
  return {
    ultimateRoot: process.cwd(),
    home: projectRoot,
    projectRoot,
    projectSettings,
    webChannel: () => ({
      events: { emit: () => {} },
      watch: stop,
      extensionList: () => ({ list: () => [], watch: () => () => {} }),
      extensions: () => ({ preparedToLoad: async () => {} }),
      bundle: () => {},
      port: { first: 0, scan: false },
      endpoint: () => {},
      access: { rules: [] },
    }),
    resource: (_name: string, make: () => unknown) => make(),
    need: () => ({ open: async () => undefined }),
    onOpen: () => {},
    onRelease: () => {},
    onClose: () => {},
  } as unknown as ExtensionHost
}

/** A project folder holding `files`, as one a person has chosen. */
async function project(files: Record<string, string | Buffer> = {}) {
  const root = join(await mkdtemp(join(tmpdir(), 'ultimate-facet-')), 'project')
  await mkdir(root, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(root, name, '..'), { recursive: true })
    await writeFile(join(root, name), content)
  }
  return root
}

it('serves the stock identity while the project settings are empty', async () => {
  await web(host(await project(), async () => ({})))
  expect(await created.identity!()).toEqual({})
})

it("reads the project's app settings for the installed app", async () => {
  const png = makePng(64, 64, () => red)
  const root = await project({ '.ultimate/icon.png': png })
  // The gated reader returns this project's settings; the facet adds the resized icons.
  await web(
    host(root, async () => ({ app: { name: 'Ultimate - my-app', icon: '.ultimate/icon.png' } })),
  )
  const identity = await created.identity!()
  expect(identity.name).toBe('Ultimate - my-app')
  expect(identity.icons?.map((icon) => icon.url)).toEqual([
    iconUrls.icon192,
    iconUrls.icon512,
    iconUrls.maskable512,
  ])
  expect(identity.pageIcons?.favicon.url).toBe(iconUrls.favicon)
})
