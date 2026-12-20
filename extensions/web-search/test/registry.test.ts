import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp, until } from '@ultimate/test/helpers.ts'

const fakeProviderSource = (apiPath: string) => `
import { defineExtension } from '@earendil-works/pi-durable'
import { WebSearchApi } from ${JSON.stringify(apiPath)}

const provider = {
  async search(input) {
    return [{ title: 'Fake ' + input.query, url: 'https://fake.example/', snippet: 'max ' + input.maxResults }]
  },
}

export default function fakeProvider(host) {
  const api = host.need(WebSearchApi)
  const state = host.resource('fake-provider:state', () => ({ remove: undefined }))
  host.onOpen(async () => {
    state.remove = api.register('fake', provider)
  })
  host.onClose(async () => {
    state.remove?.()
    state.remove = undefined
  })
  return defineExtension({ name: 'fake-provider' })
}

export const actions = {
  duplicate: async (_args, { host }) => {
    host.need(WebSearchApi).register('fake', provider)
    return true
  },
  remove: async (_args, { host }) => {
    host.resource('fake-provider:state', () => ({ remove: undefined })).remove?.()
    return true
  },
}
`

it('registers a provider from another extension, survives a web-search reload and removes it', async () => {
  const ultimateRoot = resolve('.')
  const home = await temp('ultimate-web-search-registry-')
  const projectRoot = join(home, 'project')
  const probe = join(projectRoot, '.ultimate/extensions/fake-provider')
  await mkdir(probe, { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({
      extensions: { disable: ['web'] },
      webSearch: { providers: ['fake'] },
    }),
  )
  await writeFile(
    join(probe, 'server.ts'),
    fakeProviderSource(join(ultimateRoot, 'extensions/web-search/api.ts')),
  )
  const server = await extensionHarness({
    ultimateRoot,
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
    watchSources: true,
  })
  try {
    const { WebSearchApi } = await import('../api.ts')
    expect(WebSearchApi.name).toBe('web-search')
    const extension = server.host.registry.snapshot().extension('web-search')!
    const searchTool = extension.tools!.find((candidate) => candidate.name === 'web_search')!
    const providerDescription = (
      searchTool.parameters as { properties: Record<string, { description: string }> }
    ).properties.provider.description
    expect(providerDescription).toContain("ultimate.action('web-search', 'list')")
    const { actions } = await import('../server.ts')
    expect(actions.list.ref).toEqual({ extension: 'web-search', name: 'list' })
    const callSearch = async (query: string) => {
      const tool = server.host.registry
        .snapshot()
        .extension('web-search')!
        .tools!.find((candidate) => candidate.name === 'web_search')!
      const result = await tool.execute({ query }, {} as never, context)
      return JSON.parse(
        (result.output ?? []).flatMap((part) => (part.type === 'text' ? [part.text] : [])).join(''),
      ) as unknown
    }
    expect(await callSearch('first')).toEqual({
      provider: 'fake',
      results: [{ title: 'Fake first', url: 'https://fake.example/', snippet: 'max 5' }],
    })
    expect(
      await server.extensions.invoke('web-search', 'list', null, new AbortController().signal),
    ).toEqual([
      { id: 'fake', operations: ['search'] },
      { id: 'readability', operations: ['extract'] },
      { id: 'searxng', operations: ['search'] },
    ])
    await expect(
      server.extensions.invoke('fake-provider', 'duplicate', {}, new AbortController().signal),
    ).rejects.toThrow(/fake.*already registered/i)

    const loadedAt = () =>
      server.extensions.info().find((entry) => entry.name === 'web-search')?.server?.loadedAt
    const before = loadedAt()
    server.vite!.watcher.emit('change', join(ultimateRoot, 'extensions/web-search/server.ts'))
    await until(() => loadedAt() !== before)

    expect(await callSearch('after reload')).toEqual({
      provider: 'fake',
      results: [{ title: 'Fake after reload', url: 'https://fake.example/', snippet: 'max 5' }],
    })
    await server.extensions.invoke('fake-provider', 'remove', {}, new AbortController().signal)
    await expect(callSearch('gone')).rejects.toThrow(/fake: not registered/i)
  } finally {
    await server.close()
  }
})
