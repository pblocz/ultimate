/** Web search: the `web_search` and `web_extract` tools, the provider registry and the built-in providers. */
import { int, obj, opt, str } from '@earendil-works/pi-schema'
import { defineExtension, defineTool } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { WebSearchApi } from './api.ts'
import { ListProvidersAction } from './refs.ts'
import {
  extractWithProviders,
  providerSummaries,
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

const providerDescription =
  "Provider ID. Omit it to keep the configured order from webSearch.providers; a supplied ID selects only that provider. List registered IDs with ultimate.action('web-search', 'list') in codemode."

export const actions = {
  list: implementAction(ListProvidersAction, (_args, { host }) =>
    providerSummaries(providersOf(host)),
  ),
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
        description:
          'Search the web and return a JSON object { provider, results }: the answering provider ID and a results array of { title, url, snippet }.',
        parameters: obj({
          query: str({ description: 'The search query.' }),
          maxResults: opt(
            int({ minimum: 1, description: 'Maximum number of results to return (default 5).' }),
          ),
          provider: opt(str({ description: providerDescription })),
        }),
        async execute({ query, maxResults, provider }) {
          const answer = await searchWithProviders(
            host,
            providers,
            { query, maxResults: maxResults ?? 5 },
            provider,
          )
          return {
            output: [
              {
                type: 'text',
                text: JSON.stringify({ provider: answer.provider, results: answer.results }),
              },
            ],
          }
        },
      }),
      defineTool({
        name: 'web_extract',
        description:
          'Fetch a web page and return a Provider: <id> line, a blank line, then its main article as Markdown, or for a text response whose provider supports it, the decoded body unchanged.',
        parameters: obj({
          url: str({ description: 'The http or https URL to extract.' }),
          provider: opt(str({ description: providerDescription })),
        }),
        async execute({ url, provider }) {
          const answer = await extractWithProviders(host, providers, { url }, provider)
          return {
            output: [{ type: 'text', text: `Provider: ${answer.provider}\n\n${answer.markdown}` }],
          }
        },
      }),
    ],
  })
}
