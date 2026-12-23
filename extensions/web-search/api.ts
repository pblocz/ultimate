/** Web search: the `web_search` and `web_extract` tools and the provider registry that powers them. */
import { defineApi } from '@ultimate/shared/extension-api.ts'

/** One result returned by the `web_search` tool. */
export type SearchResult = {
  /** The page title. */
  title: string
  /** The page URL. */
  url: string
  /** A short excerpt from the page. */
  snippet: string
}

/** The arguments of a provider's search operation. */
export type SearchInput = {
  /** The search query. */
  query: string
  /** The maximum number of results to return. */
  maxResults: number
}

/** The arguments of a provider's extract operation. */
export type ExtractInput = {
  /** The http or https URL to extract. */
  url: string
}

/** A search backend in the web search provider registry. */
export type WebSearchProvider = {
  /** Search the web and return at most `input.maxResults` results. Omit it when the provider cannot search. */
  search?(input: SearchInput): Promise<SearchResult[]>
  /** Extract a URL as its main article in Markdown or, when the provider supports text responses, as the decoded body unchanged. Omit it when the provider cannot extract. */
  extract?(input: ExtractInput): Promise<string>
}

/** The web search provider registry service. */
export type WebSearchService = {
  /**
   * Register a provider under `id`, in the order `webSearch.providers` lists it. Call it in `host.onOpen` and call the
   * returned function in `host.onClose`: the registry outlives a reload of the web-search extension, so cleanup lets
   * the next load register again. A duplicate `id` throws. A harness release empties the registry, and each
   * extension registers again in its next `onOpen`.
   */
  register(id: string, provider: WebSearchProvider): () => void
}

/** The web search provider registry. */
export const WebSearchApi = defineApi<WebSearchService>()('web-search')
