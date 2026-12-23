import { afterEach, expect, it, vi } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { WebSearchApi } from '../api.ts'
import type { SearchResult, WebSearchProvider } from '../api.ts'
import { actions } from '../server.ts'
import { fixture } from './fixture.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const result = (name: string): SearchResult => ({
  title: `${name} title`,
  url: `https://${name}.example/`,
  snippet: `${name} snippet`,
})

async function withProviders(ids: string[], providers: [string, WebSearchProvider][]) {
  const f = await fixture({ project: { webSearch: { providers: ids } } })
  for (const [id, provider] of providers) f.register(id, provider)
  return f
}

const requestUrl = (input: RequestInfo | URL): URL =>
  input instanceof URL ? input : new URL(typeof input === 'string' ? input : input.url)

const extractBody = (output: string): string => {
  const match = /^Provider: [^\n]+\n\n/.exec(output)
  if (!match) throw new Error(`Missing Provider line in ${JSON.stringify(output)}`)
  return output.slice(match[0].length)
}

async function failureOf(promise: Promise<unknown>): Promise<Error> {
  const outcome = await promise.then(
    (value) => ({ rejected: false as const, value }),
    (error: unknown) => ({ rejected: true as const, error }),
  )
  expect(outcome.rejected).toBe(true)
  const error = outcome.rejected ? outcome.error : undefined
  expect(error).toBeInstanceOf(Error)
  return error as Error
}

const sampleParagraph =
  'Article paragraph text with enough words to pass the readability threshold. '.repeat(12)
const sampleHtml = `<!doctype html>
<html>
  <head><title>Sample Article</title></head>
  <body>
    <nav>Navigation menu should not be in output</nav>
    <article>
      <h1>Sample Article</h1>
      <p>${sampleParagraph}</p>
      <p>The second paragraph carries the distinctive marker EXTRACTMARKER.</p>
    </article>
    <script>window.injectedScript = 'SCRIPTMARKER'</script>
  </body>
</html>`

it('publishes the WebSearchApi service under web-search', () => {
  expect(WebSearchApi.name).toBe('web-search')
})

it('registers the web_search and web_extract tools with their schemas', async () => {
  const f = await fixture()
  expect(f.extension.name).toBe('web-search')
  expect(f.extension.tools?.map((tool) => tool.name)).toEqual(['web_search', 'web_extract'])
  const search = f.extension.tools!.find((tool) => tool.name === 'web_search')!
  expect(search.description).toBe(
    'Search the web and return a JSON object { provider, results }: the answering provider ID and a results array of { title, url, snippet }.',
  )
  expect(search.parameters).toEqual({
    type: 'object',
    properties: {
      query: { type: 'string', description: 'The search query.' },
      maxResults: {
        type: 'integer',
        minimum: 1,
        description: 'Maximum number of results to return (default 5).',
      },
      provider: {
        type: 'string',
        description:
          "Provider ID. Omit it to keep the configured order from webSearch.providers; a supplied ID selects only that provider. List registered IDs with ultimate.action('web-search', 'list') in codemode.",
      },
    },
    required: ['query'],
    additionalProperties: false,
  })
  const extract = f.extension.tools!.find((tool) => tool.name === 'web_extract')!
  expect(extract.description).toBe(
    'Fetch a web page and return a Provider: <id> line, a blank line, then its main article as Markdown, or for a text response whose provider supports it, the decoded body unchanged.',
  )
  expect(extract.parameters).toEqual({
    type: 'object',
    properties: {
      url: { type: 'string', description: 'The http or https URL to extract.' },
      provider: {
        type: 'string',
        description:
          "Provider ID. Omit it to keep the configured order from webSearch.providers; a supplied ID selects only that provider. List registered IDs with ultimate.action('web-search', 'list') in codemode.",
      },
    },
    required: ['url'],
    additionalProperties: false,
  })
})

it('describes the provider override and both output shapes on the tool schemas', async () => {
  const f = await fixture()
  const search = f.extension.tools!.find((tool) => tool.name === 'web_search')!
  const extract = f.extension.tools!.find((tool) => tool.name === 'web_extract')!
  for (const tool of [search, extract]) {
    const provider = (
      tool.parameters as { properties: Record<string, { type: string; description: string }> }
    ).properties.provider
    expect(provider).toBeDefined()
    expect(provider.type).toBe('string')
    expect(provider.description).toContain('Omit it to keep the configured order')
    expect(provider.description).toContain('a supplied ID selects only that provider')
    expect(provider.description).toContain("ultimate.action('web-search', 'list')")
    expect(provider.description).toContain('codemode')
  }
  expect((search.parameters as { required: string[] }).required).toEqual(['query'])
  expect((extract.parameters as { required: string[] }).required).toEqual(['url'])
  expect(search.description).toContain('{ provider, results }')
  expect(extract.description).toContain('Provider: <id>')
  expect(extract.description).toContain('Markdown')
})

it('searches SearXNG at /search with q and format=json and maps the requested count', async () => {
  const calls: URL[] = []
  const items = Array.from({ length: 7 }, (_, i) => ({
    title: `Title ${i}`,
    url: `https://result.example/${i}`,
    content: `Snippet ${i}`,
  }))
  const fakeFetch: typeof fetch = async (input) => {
    calls.push(requestUrl(input))
    return new Response(JSON.stringify({ results: items }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  const f = await fixture({
    project: { webSearch: { searxng: { url: 'http://searx.local:8080//' } } },
    fetch: fakeFetch,
  })
  const all = (await f.search({ query: 'ultimate search' })).results
  expect(all).toHaveLength(5)
  expect(all[0]).toEqual({
    title: 'Title 0',
    url: 'https://result.example/0',
    snippet: 'Snippet 0',
  })
  expect(all[4]).toEqual({
    title: 'Title 4',
    url: 'https://result.example/4',
    snippet: 'Snippet 4',
  })
  expect(calls).toHaveLength(1)
  expect(calls[0].pathname).toBe('/search')
  expect(calls[0].searchParams.get('q')).toBe('ultimate search')
  expect(calls[0].searchParams.get('format')).toBe('json')
  expect(calls[0].origin).toBe('http://searx.local:8080')

  const limited = (await f.search({ query: 'three', maxResults: 3 })).results
  expect(limited).toHaveLength(3)
  expect(limited.map((item) => item.title)).toEqual(['Title 0', 'Title 1', 'Title 2'])
})

it('takes the project SearXNG URL over the user URL and uses SEARXNG_BASE_URL when unset', async () => {
  const urls: string[] = []
  const recorder: typeof fetch = async (input) => {
    urls.push(requestUrl(input).href)
    return new Response(JSON.stringify({ results: [] }), { status: 200 })
  }
  vi.stubEnv('SEARXNG_BASE_URL', 'http://env.local:8080')
  const projectWins = await fixture({
    project: { webSearch: { searxng: { url: 'http://project.local:8080' } } },
    user: { webSearch: { searxng: { url: 'http://user.local:8080' } } },
    fetch: recorder,
  })
  expect(await projectWins.search({ query: 'x' })).toEqual({ provider: 'searxng', results: [] })
  expect(urls).toHaveLength(1)
  expect(new URL(urls[0]).origin).toBe('http://project.local:8080')

  const envFallback = await fixture({ fetch: recorder })
  expect(await envFallback.search({ query: 'y' })).toEqual({ provider: 'searxng', results: [] })
  expect(urls).toHaveLength(2)
  expect(new URL(urls[1]).origin).toBe('http://env.local:8080')
})

it('uses global fetch when no fetch is injected', async () => {
  const calls: URL[] = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    calls.push(requestUrl(input))
    return new Response(JSON.stringify({ results: [] }), { status: 200 })
  })
  const f = await fixture({
    project: { webSearch: { searxng: { url: 'http://searx.local:8080' } } },
  })
  expect(await f.search({ query: 'x' })).toEqual({ provider: 'searxng', results: [] })
  expect(calls.map((url) => url.origin)).toEqual(['http://searx.local:8080'])
})

it('fails web_search without a SearXNG URL and names both configuration sources', async () => {
  vi.stubEnv('SEARXNG_BASE_URL', '')
  const fetchSpy = vi.fn<typeof fetch>()
  const f = await fixture({ fetch: fetchSpy })
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(
    /webSearch\.searxng\.url.*SEARXNG_BASE_URL/,
  )
  expect(fetchSpy).not.toHaveBeenCalled()
})

it('fails web_search on a non-OK SearXNG response', async () => {
  const f = await fixture({
    project: { webSearch: { searxng: { url: 'http://searx.local:8080' } } },
    fetch: async () => new Response('no', { status: 500 }),
  })
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(/SearXNG search failed with HTTP 500/)
})

it('fails web_search when SearXNG returns no results array', async () => {
  const f = await fixture({
    project: { webSearch: { searxng: { url: 'http://searx.local:8080' } } },
    fetch: async () =>
      new Response(JSON.stringify({ notResults: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
  })
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(/invalid response/i)
})

it('runs only the first provider when it succeeds', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['first', 'second'],
    [
      [
        'first',
        {
          search: async () => {
            seen.push('first')
            return [result('first')]
          },
        },
      ],
      [
        'second',
        {
          search: async () => {
            seen.push('second')
            return [result('second')]
          },
        },
      ],
    ],
  )
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual([
    'first title',
  ])
  expect(seen).toEqual(['first'])
})

it('falls through to the next provider when the first throws', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['first', 'second'],
    [
      [
        'first',
        {
          search: async () => {
            seen.push('first')
            throw new Error('first broke')
          },
        },
      ],
      [
        'second',
        {
          search: async () => {
            seen.push('second')
            return [result('second')]
          },
        },
      ],
    ],
  )
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual([
    'second title',
  ])
  expect(seen).toEqual(['first', 'second'])
})

it('tries providers in the configured order', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['second', 'first'],
    [
      [
        'first',
        {
          search: async () => {
            seen.push('first')
            return [result('first')]
          },
        },
      ],
      [
        'second',
        {
          search: async () => {
            seen.push('second')
            return [result('second')]
          },
        },
      ],
    ],
  )
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual([
    'second title',
  ])
  expect(seen).toEqual(['second'])
})

it('treats an empty result list as success and stops the walk', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['first', 'second'],
    [
      [
        'first',
        {
          search: async () => {
            seen.push('first')
            return []
          },
        },
      ],
      [
        'second',
        {
          search: async () => {
            seen.push('second')
            return [result('second')]
          },
        },
      ],
    ],
  )
  expect(await f.search({ query: 'x' })).toEqual({ provider: 'first', results: [] })
  expect(seen).toEqual(['first'])
})

it('keeps a newer provider when an old remover runs', async () => {
  const f = await withProviders(['p'], [])
  const first = f.register('p', { search: async () => [result('first')] })
  first()
  f.register('p', { search: async () => [result('second')] })
  first()
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual([
    'second title',
  ])
})

it('rejects a duplicate provider id', async () => {
  const f = await fixture({ project: { webSearch: { providers: ['dup'] } } })
  f.register('dup', { search: async () => [] })
  expect(() => f.register('dup', { search: async () => [] })).toThrow(/dup.*already registered/i)
})

it('rejects an empty provider id', async () => {
  const f = await fixture()
  expect(() => f.register('  ', {})).toThrow(/provider id/i)
})

it('clears the provider registry when the harness releases', async () => {
  const f = await withProviders(['p'], [['p', { search: async () => [result('p')] }]])
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual(['p title'])
  await f.close()
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(/p: not registered/i)
})

it('treats a synchronous provider throw as a failed attempt', async () => {
  const f = await withProviders(
    ['sync', 'ok'],
    [
      [
        'sync',
        {
          search: () => {
            throw new Error('sync failed')
          },
        },
      ],
      ['ok', { search: async () => [result('ok')] }],
    ],
  )
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual(['ok title'])
})

it('names a synchronous provider throw in the failure error', async () => {
  const f = await withProviders(
    ['sync'],
    [
      [
        'sync',
        {
          search: () => {
            throw new Error('sync failed')
          },
        },
      ],
    ],
  )
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(/sync: sync failed/)
})

it('passes over an unregistered provider ID to the next provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['missing', 'ok'],
    [
      [
        'ok',
        {
          search: async () => {
            seen.push('ok')
            return [result('ok')]
          },
        },
      ],
    ],
  )
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual(['ok title'])
  expect(seen).toEqual(['ok'])
})

it('treats an unregistered provider ID as failed when no provider remains', async () => {
  const f = await withProviders(['missing'], [])
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(/missing: not registered/i)
})

it('names each tried provider ID and error when all tried providers fail', async () => {
  const f = await withProviders(
    ['one', 'two'],
    [
      [
        'one',
        {
          search: async () => {
            throw new Error('first failed')
          },
        },
      ],
      ['two', { search: () => Promise.reject('second failed') }],
    ],
  )
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(
    /one: first failed; two: second failed/,
  )
})

it('skips a registered provider without search and uses the next provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['readability', 'ok'],
    [
      [
        'ok',
        {
          search: async () => {
            seen.push('ok')
            return [result('ok')]
          },
        },
      ],
    ],
  )
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual(['ok title'])
  expect(seen).toEqual(['ok'])
})

it('reports no supporting provider when every configured provider lacks extract', async () => {
  const fetchSpy = vi.fn<typeof fetch>()
  const f = await fixture({
    project: { webSearch: { providers: ['searxng'] } },
    fetch: fetchSpy,
  })
  await expect(f.extract({ url: 'https://example.com' })).rejects.toThrow(
    /no configured provider supports extract/i,
  )
  expect(fetchSpy).not.toHaveBeenCalled()
})

it('reports failed attempts when the remaining configured providers lack the operation', async () => {
  const f = await withProviders(['missing', 'searxng'], [])
  await expect(f.extract({ url: 'https://example.com' })).rejects.toThrow(
    /missing: not registered/i,
  )
})

it('reports no supporting provider when no configured provider supports search', async () => {
  const f = await fixture({ project: { webSearch: { providers: [] } } })
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(
    /no configured provider supports search/i,
  )
})

it('removes the built-in providers when the web-search facet closes', async () => {
  const f = await fixture({
    project: { webSearch: { providers: ['searxng'], searxng: { url: 'http://searx.local:8080' } } },
    fetch: async () => new Response(JSON.stringify({ results: [] }), { status: 200 }),
  })
  await f.closeFacet()
  await expect(f.searchText({ query: 'x' })).rejects.toThrow(/searxng: not registered/i)
})

it('extracts Markdown with the default provider list through readability', async () => {
  const f = await fixture({
    fetch: async () =>
      new Response(sampleHtml, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }),
  })
  const markdown = extractBody(await f.extract({ url: 'https://example.com/article' }))
  expect(markdown.startsWith('# Sample Article')).toBe(true)
  expect(markdown).toContain('EXTRACTMARKER')
  expect(markdown).not.toContain('SCRIPTMARKER')
  expect(markdown).not.toContain('Navigation menu should not be in output')
})

it('extracts Markdown from an application/xhtml+xml page with Readability', async () => {
  const f = await fixture({
    fetch: async () =>
      new Response(sampleHtml, {
        status: 200,
        headers: { 'content-type': 'application/xhtml+xml' },
      }),
  })
  const markdown = extractBody(await f.extract({ url: 'https://example.com/xhtml' }))
  expect(markdown.startsWith('# Sample Article')).toBe(true)
  expect(markdown).toContain('EXTRACTMARKER')
  expect(markdown).not.toContain('SCRIPTMARKER')
})

it('extracts Markdown when the HTML content type has whitespace before its parameters', async () => {
  const f = await fixture({
    fetch: async () =>
      new Response(sampleHtml, {
        status: 200,
        headers: { 'content-type': 'text/html ; charset=utf-8' },
      }),
  })
  const markdown = extractBody(await f.extract({ url: 'https://example.com/spaced' }))
  expect(markdown.startsWith('# Sample Article')).toBe(true)
})

it('returns Markdown without a title when Readability finds no title', async () => {
  const paragraphs = `<p>${'Article text without a title. '.repeat(30)}</p>`
  const html = `<html><body><article>${paragraphs}</article></body></html>`
  const f = await fixture({
    fetch: async () =>
      new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
  })
  const markdown = extractBody(await f.extract({ url: 'https://example.com/no-title' }))
  expect(markdown.trimStart().startsWith('Article text without a title.')).toBe(true)
})

it('accepts an http URL for web_extract', async () => {
  const f = await fixture({
    fetch: async () =>
      new Response(sampleHtml, { status: 200, headers: { 'content-type': 'text/html' } }),
  })
  expect(
    extractBody(await f.extract({ url: 'http://example.com/article' })).startsWith(
      '# Sample Article',
    ),
  ).toBe(true)
})

it('rejects a non-HTTP URL and names its scheme without calling fetch', async () => {
  const calls: string[] = []
  const f = await fixture({
    fetch: async (input) => {
      calls.push(requestUrl(input).href)
      return new Response('')
    },
  })
  await expect(f.extract({ url: 'file:///tmp/x' })).rejects.toThrow(/file:/)
  expect(calls).toEqual([])
})

it('rejects a page response without a content type', async () => {
  const f = await fixture({
    fetch: async () => {
      const response = new Response('<html></html>', { status: 200 })
      response.headers.delete('content-type')
      return response
    },
  })
  await expect(f.extract({ url: 'https://example.com/no-type' })).rejects.toThrow(
    /unsupported content type none: expected HTML or text/,
  )
})

it('rejects a non-OK page response', async () => {
  const f = await fixture({
    fetch: async () =>
      new Response('missing', {
        status: 404,
        headers: { 'content-type': 'text/html' },
      }),
  })
  await expect(f.extract({ url: 'https://example.com/missing' })).rejects.toThrow(/HTTP 404/)
})

it('fails web_extract when Readability finds no article', async () => {
  const f = await fixture({
    fetch: async () =>
      new Response('<html><head><title>Empty</title></head><body></body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
  })
  await expect(f.extract({ url: 'https://example.com/empty' })).rejects.toThrow(
    /no article was found/i,
  )
})

it('fails web_extract when the page response is over 5 MB', async () => {
  const big = 'a'.repeat(6 * 1024 * 1024)
  const f = await fixture({
    fetch: async () => new Response(big, { status: 200, headers: { 'content-type': 'text/html' } }),
  })
  await expect(f.extract({ url: 'https://example.com/big' })).rejects.toThrow(
    /5 MB limit \(5242880 bytes\)/,
  )
})

it('fails web_extract when the fetch gets no answer by its deadline', async () => {
  let aborted = false
  const hanging: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener(
        'abort',
        () => {
          aborted = true
          reject(new Error('aborted'))
        },
        { once: true },
      )
    })
  const f = await fixture({ fetch: hanging, timeoutMs: 20 })
  await expect(f.extract({ url: 'https://example.com/slow' })).rejects.toThrow(
    /Page fetch timed out after 20 ms/,
  )
  expect(aborted).toBe(true)
})

it('fails web_search when SearXNG gets no answer by its deadline', async () => {
  const hanging: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
    })
  const f = await fixture({
    project: { webSearch: { searxng: { url: 'http://searx.local:8080' } } },
    fetch: hanging,
    timeoutMs: 20,
  })
  await expect(f.searchText({ query: 'slow' })).rejects.toThrow(
    /SearXNG search timed out after 20 ms/,
  )
})

it('fails web_extract when the response body does not arrive by the deadline', async () => {
  let markStarted = () => {}
  const started = new Promise<void>((resolve) => {
    markStarted = resolve
  })
  const f = await fixture({
    fetch: async () => {
      markStarted()
      return new Response(new ReadableStream<Uint8Array>({ start() {} }), {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    },
    timeoutMs: 20,
  })
  vi.useFakeTimers()
  const pending = f.extract({ url: 'https://example.com/slow-body' }).then(
    () => 'resolved',
    (error: unknown) => `error:${error instanceof Error ? error.message : String(error)}`,
  )
  await Promise.race([started, pending])
  await vi.advanceTimersByTimeAsync(20)
  expect(await Promise.race([pending, Promise.resolve('still pending')])).toMatch(
    /Page fetch timed out after 20 ms/,
  )
})

it('fails web_search when the SearXNG response body does not arrive by the deadline', async () => {
  let markStarted = () => {}
  const started = new Promise<void>((resolve) => {
    markStarted = resolve
  })
  const f = await fixture({
    project: { webSearch: { searxng: { url: 'http://searx.local:8080' } } },
    fetch: async () => {
      markStarted()
      return new Response(new ReadableStream<Uint8Array>({ start() {} }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
    timeoutMs: 20,
  })
  vi.useFakeTimers()
  const pending = f.searchText({ query: 'slow-body' }).then(
    () => 'resolved',
    (error: unknown) => `error:${error instanceof Error ? error.message : String(error)}`,
  )
  await Promise.race([started, pending])
  await vi.advanceTimersByTimeAsync(20)
  expect(await Promise.race([pending, Promise.resolve('still pending')])).toMatch(
    /SearXNG search timed out after 20 ms/,
  )
})

it('cuts extract output over 50,000 characters and ends with a truncation note', async () => {
  const paragraphs = Array.from(
    { length: 30 },
    () => `<p>${'Long extract text segment. '.repeat(100)}</p>`,
  ).join('')
  const html = `<html><head><title>Long Page</title></head><body><article>${paragraphs}</article></body></html>`
  const f = await fixture({
    fetch: async () =>
      new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
  })
  const markdown = extractBody(await f.extract({ url: 'https://example.com/long' }))
  const note = '\n[Output truncated at 50000 characters]'
  expect(markdown.endsWith(note)).toBe(true)
  expect(markdown).toHaveLength(50_000 + note.length)
  expect(markdown.startsWith('# Long Page')).toBe(true)
})

it('searches only the named provider even when webSearch.providers omits it', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['other'],
    [
      [
        'named',
        {
          search: async () => {
            seen.push('named')
            return [result('named')]
          },
        },
      ],
      [
        'other',
        {
          search: async () => {
            seen.push('other')
            return [result('other')]
          },
        },
      ],
    ],
  )
  expect(await f.search({ query: 'x', provider: 'named' })).toEqual({
    provider: 'named',
    results: [result('named')],
  })
  expect(seen).toEqual(['named'])
})

it('extracts only the named provider even when webSearch.providers omits it', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['other'],
    [
      [
        'named',
        {
          extract: async () => {
            seen.push('named')
            return '# Named'
          },
        },
      ],
      [
        'other',
        {
          extract: async () => {
            seen.push('other')
            return '# Other'
          },
        },
      ],
    ],
  )
  expect(await f.extract({ url: 'https://example.com', provider: 'named' })).toBe(
    'Provider: named\n\n# Named',
  )
  expect(seen).toEqual(['named'])
})

it('fails web_search when the named provider throws and runs no other provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['named', 'other'],
    [
      [
        'named',
        {
          search: async () => {
            seen.push('named')
            throw new Error('named broke')
          },
        },
      ],
      [
        'other',
        {
          search: async () => {
            seen.push('other')
            return [result('other')]
          },
        },
      ],
    ],
  )
  const error = await failureOf(f.searchText({ query: 'x', provider: 'named' }))
  expect(error.message).toMatch(/named.*named broke/)
  expect(seen).toEqual(['named'])
})

it('fails web_extract when the named provider throws and runs no other provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['named', 'other'],
    [
      [
        'named',
        {
          extract: async () => {
            seen.push('named')
            throw new Error('named broke')
          },
        },
      ],
      [
        'other',
        {
          extract: async () => {
            seen.push('other')
            return '# Other'
          },
        },
      ],
    ],
  )
  const error = await failureOf(f.extract({ url: 'https://example.com', provider: 'named' }))
  expect(error.message).toMatch(/named.*named broke/)
  expect(seen).toEqual(['named'])
})

it('fails web_search on an unregistered provider and lists registered providers with operations', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['searcher', 'both'],
    [
      [
        'searcher',
        {
          search: async () => {
            seen.push('searcher')
            return []
          },
        },
      ],
      [
        'both',
        {
          search: async () => {
            seen.push('both')
            return []
          },
          extract: async () => {
            seen.push('both')
            return ''
          },
        },
      ],
    ],
  )
  f.register('empty', {})
  for (const requested of ['missing', 'Both', ' both ']) {
    const error = await failureOf(f.searchText({ query: 'x', provider: requested }))
    const message = error.message
    expect(message).toContain(`Unknown web search provider "${requested}"`)
    expect(message).toContain(
      'Registered providers: both (search, extract); empty (none); readability (extract); searcher (search); searxng (search)',
    )
  }
  expect(seen).toEqual([])
})

it('fails web_extract on an unregistered provider and lists registered providers with operations', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['searcher', 'both'],
    [
      [
        'searcher',
        {
          search: async () => {
            seen.push('searcher')
            return []
          },
        },
      ],
      [
        'both',
        {
          search: async () => {
            seen.push('both')
            return []
          },
          extract: async () => {
            seen.push('both')
            return ''
          },
        },
      ],
    ],
  )
  f.register('empty', {})
  for (const requested of ['missing', 'Both', ' both ']) {
    const error = await failureOf(f.extract({ url: 'https://example.com', provider: requested }))
    const message = error.message
    expect(message).toContain(`Unknown web search provider "${requested}"`)
    expect(message).toContain(
      'Registered providers: both (search, extract); empty (none); readability (extract); searcher (search); searxng (search)',
    )
  }
  expect(seen).toEqual([])
})

it('names the requested provider as unregistered when no provider is registered', async () => {
  const f = await fixture()
  await f.closeFacet()
  const error = await failureOf(f.searchText({ query: 'x', provider: 'missing' }))
  expect(error.message).toBe('Unknown web search provider "missing". No providers are registered.')
})

it('fails web_extract when the named provider is search-only and runs no other provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['searcher', 'reader'],
    [
      [
        'searcher',
        {
          search: async () => {
            seen.push('searcher')
            return []
          },
        },
      ],
      [
        'reader',
        {
          extract: async () => {
            seen.push('reader')
            return '# Reader'
          },
        },
      ],
    ],
  )
  await expect(f.extract({ url: 'https://example.com', provider: 'searcher' })).rejects.toThrow(
    /searcher.*extract/,
  )
  expect(seen).toEqual([])
})

it('fails web_search when the named provider is extract-only and runs no other provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['reader', 'searcher'],
    [
      [
        'reader',
        {
          extract: async () => {
            seen.push('reader')
            return '# Reader'
          },
        },
      ],
      [
        'searcher',
        {
          search: async () => {
            seen.push('searcher')
            return [result('searcher')]
          },
        },
      ],
    ],
  )
  await expect(f.searchText({ query: 'x', provider: 'reader' })).rejects.toThrow(/reader.*search/)
  expect(seen).toEqual([])
})

it('names the answering provider in web_search output after a fallback and on an override', async () => {
  const f = await withProviders(
    ['first', 'second', 'named'],
    [
      [
        'first',
        {
          search: async () => {
            throw new Error('first broke')
          },
        },
      ],
      ['second', { search: async () => [result('second')] }],
      ['named', { search: async () => [result('named')] }],
    ],
  )
  expect(JSON.parse(await f.searchText({ query: 'x' }))).toEqual({
    provider: 'second',
    results: [result('second')],
  })
  expect(JSON.parse(await f.searchText({ query: 'x', provider: 'named' }))).toEqual({
    provider: 'named',
    results: [result('named')],
  })
})

it('hands web_extract to the next provider on a throw and names the answering provider', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['first', 'second', 'named'],
    [
      [
        'first',
        {
          extract: async () => {
            seen.push('first')
            throw new Error('first broke')
          },
        },
      ],
      [
        'second',
        {
          extract: async () => {
            seen.push('second')
            return '# Title'
          },
        },
      ],
      ['named', { extract: async () => '# Named' }],
    ],
  )
  expect(await f.extract({ url: 'https://example.com' })).toBe('Provider: second\n\n# Title')
  expect(seen).toEqual(['first', 'second'])
  expect(await f.extract({ url: 'https://example.com', provider: 'named' })).toBe(
    'Provider: named\n\n# Named',
  )
})

it('fails web_search when the named provider throws synchronously', async () => {
  const seen: string[] = []
  const f = await withProviders(
    ['sync', 'ok'],
    [
      [
        'sync',
        {
          search: () => {
            throw new Error('sync failed')
          },
        },
      ],
      [
        'ok',
        {
          search: async () => {
            seen.push('ok')
            return [result('ok')]
          },
        },
      ],
    ],
  )
  const error = await failureOf(f.searchText({ query: 'x', provider: 'sync' }))
  expect(error.message).toMatch(/sync.*sync failed/)
  expect(seen).toEqual([])
})

it('exposes a list action that returns registered providers sorted by ID with their operations', async () => {
  expect(actions).toBeDefined()
  expect(actions.list.ref).toEqual({ extension: 'web-search', name: 'list' })
  const f = await fixture()
  const removeFake = f.register('fake', { search: async () => [], extract: async () => '' })
  const list = () => actions.list(null, { host: f.host } as unknown as ActionContext)
  expect(list()).toEqual([
    { id: 'fake', operations: ['search', 'extract'] },
    { id: 'readability', operations: ['extract'] },
    { id: 'searxng', operations: ['search'] },
  ])
  const removeZeta = f.register('zeta', { search: async () => [] })
  removeFake()
  expect(list()).toEqual([
    { id: 'readability', operations: ['extract'] },
    { id: 'searxng', operations: ['search'] },
    { id: 'zeta', operations: ['search'] },
  ])
  removeZeta()
})
