/** The built-in SearXNG search provider: `GET <base>/search?q=<query>&format=json`. */
import type { WebSearchProvider } from './api.ts'
import { fetchWithDeadline } from './http.ts'
import { searxngBaseUrl } from './settings.ts'
import type { WebSearchSettingsHost } from './settings.ts'

/** Build the SearXNG provider; tests pass a fake `fetch` and a short `timeoutMs`. */
export function searxngProvider(deps: {
  host: WebSearchSettingsHost
  fetch: typeof fetch
  timeoutMs: number
}): WebSearchProvider {
  return {
    async search({ query, maxResults }) {
      const baseUrl = await searxngBaseUrl(deps.host)
      if (!baseUrl)
        throw new Error(
          'No SearXNG URL configured: set webSearch.searxng.url in settings or SEARXNG_BASE_URL in the environment',
        )
      const endpoint = new URL(`${baseUrl.replace(/\/+$/, '')}/search`)
      endpoint.searchParams.set('q', query)
      endpoint.searchParams.set('format', 'json')
      return fetchWithDeadline(
        deps.fetch,
        endpoint,
        {},
        deps.timeoutMs,
        'SearXNG search',
        async (response) => {
          if (!response.ok) throw new Error(`SearXNG search failed with HTTP ${response.status}`)
          const body = (await response.json()) as { results?: unknown }
          if (!Array.isArray(body.results))
            throw new Error(
              'SearXNG returned an invalid response: expected an object with a results array',
            )
          return (body.results as { title: string; url: string; content: string }[])
            .slice(0, maxResults)
            .map(({ title, url, content }) => ({ title, url, snippet: content }))
        },
      )
    },
  }
}
