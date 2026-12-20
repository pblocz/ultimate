/** The provider registry and the provider selection behind the web search tools. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ExtractInput, SearchInput, SearchResult, WebSearchProvider } from './api.ts'
import type { ProviderSummary } from './refs.ts'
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

/** The registered providers with the operations each supports, sorted by ID. */
export function providerSummaries(providers: Map<string, WebSearchProvider>): ProviderSummary[] {
  return [...providers.keys()].toSorted().map((id) => {
    const provider = providers.get(id)!
    return {
      id,
      operations: [
        ...(provider.search ? (['search'] as const) : []),
        ...(provider.extract ? (['extract'] as const) : []),
      ],
    }
  })
}

function failure(id: string, error: unknown) {
  return `${id}: ${error instanceof Error ? error.message : String(error)}`
}

function namedFailure(id: string, error: unknown) {
  return new Error(`Web search provider ${failure(id, error)}`)
}

function unknownProvider(id: string, providers: Map<string, WebSearchProvider>) {
  const known = providerSummaries(providers)
    .map(({ id: registered, operations }) => `${registered} (${operations.join(', ') || 'none'})`)
    .join('; ')
  return new Error(
    known
      ? `Unknown web search provider "${id}". Registered providers: ${known}`
      : `Unknown web search provider "${id}". No providers are registered.`,
  )
}

type Answer<T> = { provider: string; value: T }

async function walk<T>(
  host: WebSearchSettingsHost,
  providers: Map<string, WebSearchProvider>,
  operation: 'search' | 'extract',
  run: (provider: WebSearchProvider) => Promise<T> | null,
): Promise<Answer<T>> {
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
      return { provider: id, value: await pending }
    } catch (error) {
      attempted.push(failure(id, error))
    }
  }
  if (attempted.length > 0)
    throw new Error(`All web search providers failed: ${attempted.join('; ')}`)
  throw new Error(`No configured provider supports ${operation}`)
}

async function runNamed<T>(
  providers: Map<string, WebSearchProvider>,
  operation: 'search' | 'extract',
  id: string,
  run: (provider: WebSearchProvider) => Promise<T> | null,
): Promise<Answer<T>> {
  const provider = providers.get(id)
  if (!provider) throw unknownProvider(id, providers)
  let pending: Promise<T> | null
  try {
    pending = run(provider)
  } catch (error) {
    throw namedFailure(id, error)
  }
  if (pending === null)
    throw new Error(`Web search provider "${id}" does not support ${operation}`)
  try {
    return { provider: id, value: await pending }
  } catch (error) {
    throw namedFailure(id, error)
  }
}

/** Search with the named provider alone, or with the first provider in `webSearch.providers` that succeeds. */
export async function searchWithProviders(
  host: WebSearchSettingsHost,
  providers: Map<string, WebSearchProvider>,
  input: SearchInput,
  provider?: string,
): Promise<{ provider: string; results: SearchResult[] }> {
  const run = (candidate: WebSearchProvider) =>
    candidate.search ? candidate.search(input) : null
  const answer =
    provider === undefined
      ? await walk(host, providers, 'search', run)
      : await runNamed(providers, 'search', provider, run)
  return { provider: answer.provider, results: answer.value }
}

/** Extract with the named provider alone, or with the first provider in `webSearch.providers` that succeeds. */
export async function extractWithProviders(
  host: WebSearchSettingsHost,
  providers: Map<string, WebSearchProvider>,
  input: ExtractInput,
  provider?: string,
): Promise<{ provider: string; markdown: string }> {
  const run = (candidate: WebSearchProvider) =>
    candidate.extract ? candidate.extract(input) : null
  const answer =
    provider === undefined
      ? await walk(host, providers, 'extract', run)
      : await runNamed(providers, 'extract', provider, run)
  return { provider: answer.provider, markdown: answer.value }
}
