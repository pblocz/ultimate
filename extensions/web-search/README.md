Web search for agents: the `web_search` and `web_extract` tools and the provider registry behind them. The extension is enabled by default and ships two built-in providers, `searxng` and `readability`.

## Tools

- `web_search` takes `query` and optional `maxResults` (default 5). It returns a JSON array of `{ title, url, snippet }` objects. The `searxng` provider sends `GET <base>/search?q=<query>&format=json` with a 30 s deadline, maps SearXNG's `title`, `url` and `content` fields, and returns at most `maxResults` items.
- `web_extract` takes `url` and returns the page's main article as Markdown. The `readability` provider fetches `http` or `https` URLs with Node `fetch` and a 30 s deadline. It rejects a response over 5 MB or with a non-HTML content type, extracts the article with `@mozilla/readability` through `linkedom`, and converts it to Markdown with Turndown. When Readability finds a title, the output starts with `# <title>`. Output over 50,000 characters is cut and ends with a truncation note. A page with no article fails with a clear error. It does not run page scripts, extract PDFs or images, or restrict destination hosts and redirects.

## Providers

The default provider list is `["searxng", "readability"]`. For one call, the extension walks `webSearch.providers` in order and skips a registered provider that lacks the operation. An unregistered ID counts as a failed attempt. When a provider throws, the next provider runs. The first success ends the walk, and an empty search result list is a success. When tried providers fail, the error names each tried provider ID and its error. When no configured provider supports the operation, the error says so. Neither tool takes a provider argument.

The built-in providers are `searxng` for search and `readability` for extract. Another extension registers a provider through `WebSearchApi`, gets the service with `host.need(WebSearchApi)`, calls `register(id, provider)` in `host.onOpen`, and calls the returned remover in `host.onClose`. A provider has an optional `search({ query, maxResults })` returning `{ title, url, snippet }` items and an optional `extract({ url })` returning Markdown. A duplicate ID throws. The registry lives in a host resource, so it outlives a reload of the `web-search` facet; a release empties it and each extension registers again in its next `host.onOpen`.

```ts
import { defineExtension } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { WebSearchApi } from '@ultimate/ext/web-search/api.ts'

export default function searchProvider(host: ExtensionHost) {
  const api = host.need(WebSearchApi)
  let remove: (() => void) | undefined
  host.onOpen(async () => {
    remove = api.register('my-provider', {
      search: async ({ query }) => [
        { title: query, url: 'https://example.com', snippet: 'Example result' },
      ],
    })
  })
  host.onClose(async () => {
    remove?.()
  })
  return defineExtension({ name: 'my-search' })
}
```

## Settings

Both keys are read on each tool call and apply without a restart. A trusted project value overrides a user value. An invalid value in a layer is ignored with one notice, and the other layer or default applies.

- `webSearch.providers`: provider IDs in priority order. Default: `["searxng", "readability"]`.
- `webSearch.searxng.url`: the SearXNG base URL. Default: unset; the `searxng` provider reads `SEARXNG_BASE_URL`. When neither the setting nor the environment names a URL, `web_search` fails with an error that names both `webSearch.searxng.url` and `SEARXNG_BASE_URL`.

```json
{
  "webSearch": {
    "providers": ["searxng", "readability"],
    "searxng": { "url": "http://searxng:8080" }
  }
}
```

## Scope

The extension adds no UI, cache, retries or remote extractor. It does not restrict destination hosts or redirects.
