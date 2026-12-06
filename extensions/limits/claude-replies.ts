import type {
  Api,
  ApiStreamOptions,
  Model,
  Provider,
  SimpleStreamOptions,
  TranscriptContext,
} from '@earendil-works/pi-ai'
import type { ModelRuntime } from '@earendil-works/pi-coding-agent'
import { claudeProviders } from './claude-usage.ts'
import { claudeHeaderReading } from './readings.ts'
import type { Reading } from './refs.ts'

/**
 * Read the plan limits that Anthropic sends on every reply, without changing the request or its result.
 *
 * Pi passes the provider response to `onResponse` before its body is consumed. The same provider object is spread
 * again, so auth, models, discovery and every other operation stay as the provider defines them.
 */
export function watchClaudeProvider(
  provider: Provider,
  onHeaders: (headers: Record<string, string>) => void,
): Provider {
  const report = (headers: Record<string, string>) => {
    try {
      onHeaders(headers)
    } catch {
      // A usage reading is advisory. It must not fail the request that carried it.
    }
  }
  return {
    ...provider,
    stream: <T extends Api>(
      model: Model<T>,
      context: TranscriptContext,
      options?: ApiStreamOptions<T>,
    ) =>
      // A per-API option map cannot be proven to hold one observer for every API; the observer shape is the same.
      provider.stream(model, context, {
        ...options,
        onResponse: async (response, responseModel) => {
          report(response.headers)
          await options?.onResponse?.(response, responseModel)
        },
      } as ApiStreamOptions<T>),
    streamSimple: (model: Model<Api>, context: TranscriptContext, options?: SimpleStreamOptions) =>
      provider.streamSimple(model, context, {
        ...options,
        onResponse: async (response, responseModel) => {
          report(response.headers)
          await options?.onResponse?.(response, responseModel)
        },
      }),
  }
}

type Runtime = Pick<
  ModelRuntime,
  | 'getProviders'
  | 'getModels'
  | 'getProviderAuthStatus'
  | 'isUsingOAuth'
  | 'registerNativeProvider'
  | 'unregisterProvider'
>

type Host = {
  modelRuntime: Runtime
  resource<T>(key: string, create: () => T): T
  onClose(cleanup: () => Promise<void>): void
}

/** The state one host keeps across its facets: which providers are wrapped, and where a reading goes now. */
function watchOf(host: Pick<Host, 'resource'>) {
  return {
    installed: host.resource('limits.installed', () => new Map<string, Provider>()),
    facets: host.resource('limits.facets', () => new Set<symbol>()),
    sink: host.resource('limits.sink', (): { save: (reading: Reading) => void } => ({
      save: () => {},
    })),
  }
}

/**
 * Wrap each Anthropic provider that has a subscription login and no wrapper yet. It runs again when a login arrives,
 * so a provider logged in while the host runs starts reporting too.
 */
export function watchClaudeReplies(host: Pick<Host, 'modelRuntime' | 'resource'>): void {
  const watch = watchOf(host)
  for (const provider of claudeProviders(host.modelRuntime)) {
    if (watch.installed.has(provider.id)) continue
    if (!host.modelRuntime.isUsingOAuth(provider.id)) continue
    const wrapped = watchClaudeProvider(provider, (headers) => {
      const status = host.modelRuntime.getProviderAuthStatus(provider.id)
      const reading = claudeHeaderReading(
        headers,
        Date.now(),
        'label' in status ? status.label : undefined,
      )
      if (reading) watch.sink.save(reading)
    })
    host.modelRuntime.registerNativeProvider(wrapped)
    watch.installed.set(provider.id, wrapped)
  }
}

/**
 * Watch Claude replies for as long as any facet holds the extension. A reload keeps the wrapper it already
 * registered, so the provider is wrapped once, and the last facet to close restores it.
 */
export function installClaudeReplies(host: Host, save: (reading: Reading) => void): void {
  const watch = watchOf(host)
  watch.sink.save = save
  const facet = Symbol('limits')
  watch.facets.add(facet)
  watchClaudeReplies(host)
  host.onClose(async () => {
    watch.facets.delete(facet)
    if (watch.facets.size) return
    for (const id of watch.installed.keys()) host.modelRuntime.unregisterProvider(id)
    watch.installed.clear()
    watch.sink.save = () => {}
  })
}
