import type { Provider } from '@earendil-works/pi-ai'
import type { ModelRuntime } from '@earendil-works/pi-coding-agent'
import { claudeApiReading } from './readings.ts'
import type { Reading } from './refs.ts'

const ORIGIN = 'https://api.anthropic.com'
const USAGE_URL = `${ORIGIN}/api/oauth/usage`
type Runtime = Pick<
  ModelRuntime,
  'getProviders' | 'getModels' | 'getProviderAuthStatus' | 'isUsingOAuth' | 'getAuth'
>

/** The providers that reach Anthropic's own API for Claude models, on either source below. */
export function claudeProviders(
  runtime: Pick<ModelRuntime, 'getProviders' | 'getModels'>,
): readonly Provider[] {
  return runtime.getProviders().filter(({ id, baseUrl }) => {
    // Only the built-in has a known default. A configured gateway URL must still be checked.
    const url = baseUrl ?? (id === 'anthropic' ? ORIGIN : undefined)
    return (
      url !== undefined &&
      URL.canParse(url) &&
      new URL(url).origin === ORIGIN &&
      runtime.getModels(id).some((model) => /^claude-/i.test(model.id))
    )
  })
}

export async function fetchClaude(
  runtime: Runtime,
  now: () => number,
  request = fetch,
  cancel?: AbortSignal,
): Promise<Reading | undefined> {
  const deadline = AbortSignal.timeout(15_000)
  const signal = cancel ? AbortSignal.any([deadline, cancel]) : deadline
  const fromProvider = async (provider: string) => {
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted()
        if (!runtime.getProviderAuthStatus(provider).configured || !runtime.isUsingOAuth(provider))
          return undefined
        const auth = await runtime.getAuth(provider, { signal })
        // A provider can report OAuth for accounting but resolve ambient auth instead.
        if (auth?.source !== 'OAuth' || !auth.auth.apiKey) return undefined
        signal.throwIfAborted()
        const at = now()
        const response = await request(USAGE_URL, {
          headers: {
            authorization: `Bearer ${auth.auth.apiKey}`,
            'anthropic-beta': 'oauth-2025-04-20',
          },
          redirect: 'error',
          signal,
        })
        if (response.ok) return claudeApiReading(await response.json(), at)
        await response.body?.cancel()
        if (response.status !== 401) return undefined
        // Let Pi pick up a change to the login. Do not refresh credentials ourselves.
      }
    } catch {
      // Auth and request errors can contain the credential or response. Do not report them.
    }
    return undefined
  }
  try {
    const providers = claudeProviders(runtime).map(({ id }) => id)
    let newest: Reading | undefined
    for (const reading of await Promise.all(providers.map((id) => fromProvider(id)))) {
      if (reading && (!newest || reading.at > newest.at)) newest = reading
    }
    return newest
  } catch {
    // If the catalog is unavailable, keep the response diagnostic as a source.
    return undefined
  }
}
