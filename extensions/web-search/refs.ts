/** The actions of the web search extension. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** One registered web search provider: its ID and the operations it supports. */
export type ProviderSummary = {
  /** The registered provider ID. */
  id: string
  /** The operations the provider supports, from `search` and `extract`. */
  operations: ('search' | 'extract')[]
}

/** List the registered providers: no arguments returns each `{ id, operations }` sorted by ID. */
export const ListProvidersAction = actionRef<null, ProviderSummary[]>('web-search', 'list')
