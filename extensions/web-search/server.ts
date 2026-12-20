/** Web search: the `web_search` and `web_extract` tools, the provider registry and the built-in providers. */
import { int, obj, opt, str } from '@earendil-works/pi-schema'
import { defineExtension, defineTool } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { WebSearchApi } from './api.ts'
import {
  extractWithProviders,
  providersOf,
  providerService,
  searchWithProviders,
} from './registry.ts'
import { readabilityProvider } from './readability.ts'
import { searxngProvider } from './searxng.ts'

/** The deadline in milliseconds for built-in provider network calls. */
export const DEFAULT_TIMEOUT_MS = 30_000

/** Options a test passes to replace the built-in providers' network and deadline. */
export type WebSearchOptions = {
  /** The `fetch` used by built-in providers; defaults to global `fetch`. */
  fetch?: typeof fetch
  /** The deadline in milliseconds of built-in provider network calls; default 30 s. */
  timeoutMs?: number
}

export default function webSearch(host: ExtensionHost, options: WebSearchOptions = {}) {
  const fetchFn: typeof fetch = options.fetch ?? ((input, init) => fetch(input, init))
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const providers = providersOf(host)
  const service = providerService(host)
  host.implement(WebSearchApi, service)
  const removals: (() => void)[] = []
  host.onOpen(async () => {
    removals.push(service.register('searxng', searxngProvider({ host, fetch: fetchFn, timeoutMs })))
    removals.push(
      service.register('readability', readabilityProvider({ fetch: fetchFn, timeoutMs })),
    )
  })
  host.onClose(async () => {
    for (const remove of removals.splice(0)) remove()
  })
  return defineExtension({
    name: 'web-search',
    tools: [
      defineTool({
        name: 'web_search',
        description: 'Search the web and return a JSON array of { title, url, snippet } results.',
        parameters: obj({
          query: str({ description: 'The search query.' }),
          maxResults: opt(
            int({ minimum: 1, description: 'Maximum number of results to return (default 5).' }),
          ),
        }),
        async execute({ query, maxResults }) {
          const results = await searchWithProviders(host, providers, {
            query,
            maxResults: maxResults ?? 5,
          })
          return { output: [{ type: 'text', text: JSON.stringify(results) }] }
        },
      }),
      defineTool({
        name: 'web_extract',
        description: 'Fetch a web page and return its main article as Markdown.',
        parameters: obj({
          url: str({ description: 'The http or https URL to extract.' }),
        }),
        async execute({ url }) {
          const markdown = await extractWithProviders(host, providers, { url })
          return { output: [{ type: 'text', text: markdown }] }
        },
      }),
    ],
  })
}
