import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, temp } from '@ultimate/test/helpers.ts'
import { WebSearchApi } from '../api.ts'
import type { SearchResult, WebSearchProvider, WebSearchService } from '../api.ts'
import webSearch from '../server.ts'
import type { WebSearchOptions } from '../server.ts'

export async function fixture(
  options: {
    project?: JsonObject
    user?: JsonObject
    fetch?: WebSearchOptions['fetch']
    timeoutMs?: number
  } = {},
) {
  const userHome = await temp('ultimate-web-search-')
  if (options.user) {
    await mkdir(join(userHome, '.ultimate'), { recursive: true })
    await writeFile(join(userHome, '.ultimate/settings.json'), JSON.stringify(options.user))
  }
  let project: JsonObject = options.project ?? {}
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const provided = new Map<string, unknown>()
  const opens: (() => Promise<void>)[] = []
  const closes: (() => Promise<void>)[] = []
  const releases: (() => Promise<void>)[] = []
  const host = {
    userHome,
    projectSettings: async () => project,
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    ...apis(provided),
    onOpen: (callback: () => Promise<void>) => void opens.push(callback),
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
    onRelease: (callback: () => Promise<void>) => void releases.push(callback),
  } as unknown as ExtensionHost
  const extension = webSearch(host, {
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  })
  for (const open of opens.splice(0)) await open()
  const service = provided.get(WebSearchApi.name) as WebSearchService
  const tool = (name: string) => extension.tools!.find((candidate) => candidate.name === name)!
  const call = async (name: string, args: Record<string, unknown>): Promise<string> => {
    const result = await tool(name).execute(args as never, {} as never, context)
    return (result.output ?? [])
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join('')
  }
  const closeFacet = async () => {
    for (const close of closes.splice(0)) await close()
  }
  return {
    host,
    extension,
    service,
    notices,
    closeFacet,
    setProject(value: JsonObject) {
      project = value
    },
    async search(
      args: Record<string, unknown>,
    ): Promise<{ provider: string; results: SearchResult[] }> {
      return JSON.parse(await call('web_search', args)) as {
        provider: string
        results: SearchResult[]
      }
    },
    searchText: (args: Record<string, unknown>) => call('web_search', args),
    extract: (args: Record<string, unknown>) => call('web_extract', args),
    register(id: string, provider: WebSearchProvider) {
      return service.register(id, provider)
    },
    async close() {
      await closeFacet()
      for (const release of releases.splice(0)) await release()
    },
  }
}
