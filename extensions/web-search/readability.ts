/** The built-in readability extract provider: fetch an HTML page and extract its article as Markdown, or return accepted text responses unchanged. */
import { Readability } from '@mozilla/readability'
import { parseHTML } from 'linkedom'
import TurndownService from 'turndown'
import type { WebSearchProvider } from './api.ts'
import { fetchWithDeadline } from './http.ts'

const MAX_RESPONSE_BYTES = 5242880
const MAX_EXTRACT_CHARS = 50_000

/** Read a response body as text, rejecting once it grows past `limit` bytes. */
export async function readResponseText(response: Response, limit: number): Promise<string> {
  const chunks: Uint8Array[] = []
  let size = 0
  if (response.body) {
    const reader = response.body.getReader()
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > limit) {
          try {
            await reader.cancel()
          } catch {
            // The limit error is the result to report; a stream that cannot be cancelled changes nothing else.
          }
          throw new Error(`Page response exceeds the 5 MB limit (${limit} bytes)`)
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }
  }
  const combined = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    combined.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(combined)
}

/** Cut extract output over 50,000 characters and end it with a truncation note. */
export function truncateExtract(text: string): string {
  return text.length > MAX_EXTRACT_CHARS
    ? `${text.slice(0, MAX_EXTRACT_CHARS)}\n[Output truncated at 50000 characters]`
    : text
}

/** Convert a Readability article to Markdown, starting with `# <title>` when it has a title. */
export function articleToMarkdown(article: {
  title?: string | null
  content?: string | null
}): string {
  const markdown = new TurndownService().turndown(article.content ?? '')
  return article.title ? `# ${article.title}\n\n${markdown}` : markdown
}

type ContentTypeKind = 'html' | 'text'

/** Classify a response by its media type before `;`, ignoring case. */
function contentTypeKind(contentType: string): ContentTypeKind | undefined {
  const mediaType = contentType.split(';')[0].trim().toLowerCase()
  if (mediaType === 'text/html' || mediaType === 'application/xhtml+xml') return 'html'
  if (mediaType.startsWith('text/')) return 'text'
  if (
    /^application\/(?:json|xml|[^/]+\+json|[^/]+\+xml|javascript|ecmascript|yaml|x-yaml|toml)$/.test(
      mediaType,
    )
  )
    return 'text'
  return undefined
}

/** Build the readability provider; tests pass a fake `fetch` and a short `timeoutMs`. */
export function readabilityProvider(deps: {
  fetch: typeof fetch
  timeoutMs: number
}): WebSearchProvider {
  return {
    async extract({ url }) {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
        throw new Error(
          `Unsupported URL scheme ${parsed.protocol}: only http and https URLs are allowed`,
        )
      return fetchWithDeadline(
        deps.fetch,
        parsed,
        {},
        deps.timeoutMs,
        'Page fetch',
        async (response) => {
          if (!response.ok) throw new Error(`Page fetch failed with HTTP ${response.status}`)
          const contentType = response.headers.get('content-type') || 'none'
          const kind = contentTypeKind(contentType)
          if (!kind)
            throw new Error(
              `Page response has unsupported content type ${contentType}: expected HTML or text`,
            )
          const body = await readResponseText(response, MAX_RESPONSE_BYTES)
          if (kind === 'text') return truncateExtract(body)
          const article = new Readability(parseHTML(body).document).parse()
          if (!article) throw new Error('No article was found on the page')
          return truncateExtract(articleToMarkdown(article))
        },
      )
    },
  }
}
