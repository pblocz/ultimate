Web search for agents: the `web_search` and `web_extract` tools and the provider registry behind them. The extension is enabled by default and ships two built-in providers, `searxng` and `readability`.

## Tools

Both tools take an optional `provider` parameter. Omit it to walk `webSearch.providers` in order; give a provider ID to run only that provider, even when `webSearch.providers` does not list it.

- `web_search` takes `query`, optional `maxResults` (default 5) and optional `provider`. It returns the JSON object `{"provider":"<id>","results":[...]}`: the ID of the provider that answered and an array of `{ title, url, snippet }` objects. The `searxng` provider sends `GET <base>/search?q=<query>&format=json` with a 30 s deadline, maps SearXNG's `title`, `url` and `content` fields, and returns at most `maxResults` items.
- `web_extract` takes `url` and optional `provider`. It returns a first line `Provider: <id>`, a blank line, then the provider's output: the page's main article as Markdown for an HTML page, or the decoded body text unchanged for an accepted text response. The `readability` provider fetches `http` or `https` URLs with Node `fetch` and a 30 s deadline. For `text/html` and `application/xhtml+xml` responses it extracts the article with `@mozilla/readability` through `linkedom` and converts it to Markdown with Turndown; when Readability finds a title, the Markdown starts with `# <title>`. For accepted text types it returns the decoded UTF-8 body unchanged, with no pretty-printing or code fences: `text/*` except `text/html`, `application/json` and `application/*+json`, `application/xml` and `application/*+xml` except `application/xhtml+xml`, `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`. It matches the media type before `;` without case. Both paths reject a response over 5 MB, and output over 50,000 characters is cut and ends with a truncation note. A binary or other unsupported content type, or a missing content type, fails with `Page response has unsupported content type <type>: expected HTML or text` (`none` when the content type is missing). A page with no article fails with a clear error. It does not run page scripts, extract PDFs or images, or restrict destination hosts and redirects.

## Providers

The default provider list is `["searxng", "readability"]`. Without `provider`, the extension walks `webSearch.providers` in order and skips a registered provider that lacks the operation. An unregistered ID counts as a failed attempt. When a provider throws, the next provider runs. The first success ends the walk, and an empty search result list is a success. When tried providers fail, the error names each tried provider ID and its error. When no configured provider supports the operation, the error says so.

With `provider`, only the named provider runs: there is no fallback, and it runs even when `webSearch.providers` does not list it. The ID must match exactly; an ID that differs only in case or surrounding spaces counts as unregistered. An unregistered ID fails with an error that names the requested ID and lists each registered provider ID with its operations. A registered provider that lacks the operation fails with an error that names the provider ID and the operation. A provider that throws fails with an error that names its ID and its error.

The `web-search` extension exports a `list` action with no arguments. Call it from codemode as `ultimate.action('web-search', 'list')`. It reads the live registry and returns an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`.

The built-in providers are `searxng` for search and `readability` for extract. The `readability` provider returns the main article as Markdown for `text/html` and `application/xhtml+xml` responses, returns the accepted text types from Tools as the decoded body unchanged under the 5 MB limit and 50,000-character truncation, and fails for binary, unsupported or missing content types with the error named in Tools. Another extension registers a provider through `WebSearchApi`, gets the service with `host.need(WebSearchApi)`, calls `register(id, provider)` in `host.onOpen`, and calls the returned remover in `host.onClose`. A provider has an optional `search({ query, maxResults })` returning `{ title, url, snippet }` items and an optional `extract({ url })` returning the article Markdown or a text response's decoded body. A duplicate ID throws. The registry lives in a host resource, so it outlives a reload of the `web-search` facet; a release empties it and each extension registers again in its next `host.onOpen`.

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

Both keys apply without a restart. A trusted project value overrides a user value. An invalid value in a layer is ignored with one notice, and the other layer or default applies.

- `webSearch.providers`: provider IDs in priority order. A call that names `provider` runs only that provider and ignores this list. Default: `["searxng", "readability"]`.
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
