/** The provider registry and the ordered provider walk behind the web search tools. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ExtractInput, SearchInput, SearchResult, WebSearchProvider } from './api.ts'
import { providerOrder } from './settings.ts'
import type { WebSearchSettingsHost } from './settings.ts'

/** The registered providers, in a host resource so a reload of web-search keeps providers other extensions added. */
export function providersOf(host: Pick<ExtensionHost, 'resource'>) {
  // Stryker disable next-line StringLiteral: the resource key is private to this extension; any stable key behaves the same.
  return host.resource('web-search.providers', () => new Map<string, WebSearchProvider>())
}

/** The registration point of `WebSearchApi`; releasing the harness empties the registry. */
export function providerService(host: Pick<ExtensionHost, 'resource' | 'onRelease'>) {
  const providers = providersOf(host)
  host.onRelease(async () => providers.clear())
  return {
    register(id: string, provider: WebSearchProvider): () => void {
      if (!id.trim()) throw new Error('Expected a web search provider id')
      if (providers.has(id)) throw new Error(`Web search provider ${id} is already registered`)
      providers.set(id, provider)
      // Only this registration: after a release emptied the map, the id may belong to a newer registration.
      return () => {
        if (providers.get(id) === provider) providers.delete(id)
      }
    },
  }
}

function failure(id: string, error: unknown) {
  return `${id}: ${error instanceof Error ? error.message : String(error)}`
}

async function walk<T>(
  host: WebSearchSettingsHost,
  providers: Map<string, WebSearchProvider>,
  operation: 'search' | 'extract',
  run: (provider: WebSearchProvider) => Promise<T> | null,
): Promise<T> {
  const attempted: string[] = []
  for (const id of await providerOrder(host)) {
    const provider = providers.get(id)
    if (!provider) {
      attempted.push(`${id}: not registered`)
      continue
    }
    let pending: Promise<T> | null
    try {
      pending = run(provider)
    } catch (error) {
      attempted.push(failure(id, error))
      continue
    }
    if (pending === null) continue
    try {
      return await pending
    } catch (error) {
      attempted.push(failure(id, error))
    }
  }
  if (attempted.length > 0)
    throw new Error(`All web search providers failed: ${attempted.join('; ')}`)
  throw new Error(`No configured provider supports ${operation}`)
}

/** Search with the first provider in `webSearch.providers` that supports search and succeeds. */
export function searchWithProviders(
  host: WebSearchSettingsHost,
  providers: Map<string, WebSearchProvider>,
  input: SearchInput,
): Promise<SearchResult[]> {
  return walk(host, providers, 'search', (provider) =>
    provider.search ? provider.search(input) : null,
  )
}

/** Extract with the first provider in `webSearch.providers` that supports extract and succeeds. */
export function extractWithProviders(
  host: WebSearchSettingsHost,
  providers: Map<string, WebSearchProvider>,
  input: ExtractInput,
): Promise<string> {
  return walk(host, providers, 'extract', (provider) =>
    provider.extract ? provider.extract(input) : null,
  )
}
