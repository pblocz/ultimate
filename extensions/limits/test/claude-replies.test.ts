import type { Provider } from '@earendil-works/pi-ai'
import { anthropicProvider } from '@earendil-works/pi-ai/providers/anthropic'
import { expect, it, vi } from 'vitest'
import { installClaudeReplies, watchClaudeProvider, watchClaudeReplies } from '../claude-replies.ts'
import type { Reading } from '../refs.ts'

const headers = {
  'anthropic-ratelimit-unified-5h-utilization': '0.14',
  'anthropic-ratelimit-unified-5h-reset': '1800001800',
  'anthropic-ratelimit-unified-7d-utilization': '0.92',
  'anthropic-ratelimit-unified-7d-reset': '1800604800',
  'anthropic-ratelimit-unified-7d-status': 'rejected',
}

/** A Claude provider whose transport is a spy, so a test can hand it a response. */
function claudeProvider(id = 'anthropic', modelIds = ['claude-opus-5-5']) {
  const stream = vi.fn<Provider['stream']>()
  const streamSimple = vi.fn<Provider['streamSimple']>()
  const provider = {
    ...anthropicProvider(),
    id,
    baseUrl: undefined,
    getModels: () => modelIds.map((modelId) => ({ id: modelId })) as never,
    stream,
    streamSimple,
  } as Provider
  return { provider, stream, streamSimple }
}

function runtime(providers: Provider[]) {
  const registered: Provider[] = []
  const unregistered: string[] = []
  const resources = new Map<string, unknown>()
  const cleanups: (() => Promise<void>)[] = []
  const signedIn = new Set<string>()
  return {
    registered,
    unregistered,
    cleanups,
    signedIn,
    host: {
      modelRuntime: {
        getProviders: () => providers,
        getModels: (id: string) => providers.find((item) => item.id === id)?.getModels() ?? [],
        getProviderAuthStatus: (id: string) =>
          signedIn.has(id) ? { configured: true, label: 'Claude Code Max' } : { configured: false },
        isUsingOAuth: (id: string) => signedIn.has(id),
        registerNativeProvider: (provider: Provider) => {
          registered.push(provider)
        },
        unregisterProvider: (id: string) => {
          unregistered.push(id)
        },
      },
      resource<T>(key: string, create: () => T): T {
        if (!resources.has(key)) resources.set(key, create())
        return resources.get(key) as T
      },
      onClose: (cleanup: () => Promise<void>) => {
        cleanups.push(cleanup)
      },
    },
  }
}

it('passes each response to the caller as the provider reports it', async () => {
  const { provider, streamSimple } = claudeProvider()
  let reported: Record<string, string> | undefined
  const watched = watchClaudeProvider({ ...provider, streamSimple }, (value) => {
    reported = value
  })
  const caller = vi.fn<() => void>()
  watched.streamSimple({} as never, {} as never, { onResponse: caller })
  const options = streamSimple.mock.calls[0][2]!
  await options.onResponse!({ status: 200, headers }, {} as never)
  expect(reported).toEqual(headers)
  expect(caller).toHaveBeenCalledWith({ status: 200, headers }, expect.anything())
})

it('keeps the request alive when a reading throws', async () => {
  const { provider, streamSimple } = claudeProvider()
  const watched = watchClaudeProvider({ ...provider, streamSimple }, () => {
    throw new Error('usage is advisory')
  })
  const caller = vi.fn<() => void>()
  watched.streamSimple({} as never, {} as never, { onResponse: caller })
  const options = streamSimple.mock.calls[0][2]!
  await options.onResponse!({ status: 200, headers }, {} as never)
  expect(caller).toHaveBeenCalledOnce()
})

it('reads one rating per reply from the Anthropic provider and nothing from a gateway', async () => {
  const claude = claudeProvider()
  const gateway = claudeProvider('direct-claude')
  gateway.provider = { ...gateway.provider, baseUrl: 'https://gateway.invalid' }
  const pi = runtime([claude.provider, gateway.provider])
  pi.signedIn.add('anthropic')
  const saved: Reading[] = []
  installClaudeReplies(pi.host, (reading) => saved.push(reading))

  expect(pi.registered.map((provider) => provider.id)).toEqual(['anthropic'])
  expect(pi.registered[0]).not.toBe(claude.provider)

  const watched = pi.registered[0]
  watched.streamSimple({} as never, {} as never, undefined)
  await claude.streamSimple.mock.calls[0][2]!.onResponse!({ status: 200, headers }, {} as never)
  expect(saved).toEqual([
    {
      at: expect.any(Number),
      plan: 'Max',
      windows: [
        { id: 'five_hour', name: 'five_hour', used: 14, resetsAt: 1_800_001_800_000 },
        {
          id: 'seven_day',
          name: 'seven_day',
          used: 92,
          resetsAt: 1_800_604_800_000,
          limited: true,
        },
      ],
    },
  ])
})

it('registers once, saves through the current facet, and restores on the last close', async () => {
  const claude = claudeProvider()
  const pi = runtime([claude.provider])
  pi.signedIn.add('anthropic')
  const first: Reading[] = []
  const second: Reading[] = []
  installClaudeReplies(pi.host, (reading) => first.push(reading))
  installClaudeReplies(pi.host, (reading) => second.push(reading))
  expect(pi.registered).toHaveLength(1)
  expect(pi.registered[0]).not.toBe(claude.provider)

  // The wrapper outlives the first facet: a reading must reach the facet that holds the extension now.
  pi.registered[0].streamSimple({} as never, {} as never, undefined)
  await claude.streamSimple.mock.calls[0][2]!.onResponse!({ status: 200, headers }, {} as never)
  expect(first).toEqual([])
  expect(second).toHaveLength(1)

  await pi.cleanups[0]()
  expect(pi.unregistered).toEqual([])
  await pi.cleanups[1]()
  expect(pi.unregistered).toEqual(['anthropic'])
})

it('leaves a provider without a subscription login alone until one arrives', () => {
  const pi = runtime([claudeProvider().provider])
  installClaudeReplies(pi.host, () => {})
  expect(pi.registered).toEqual([])
  pi.signedIn.add('anthropic')
  watchClaudeReplies(pi.host)
  expect(pi.registered.map((provider) => provider.id)).toEqual(['anthropic'])
  // A second watch finds its own wrapper and registers nothing more.
  watchClaudeReplies(pi.host)
  expect(pi.registered).toHaveLength(1)
})

it('ignores a provider that is not Anthropic or serves no Claude model', () => {
  const gateway = {
    ...claudeProvider('direct-claude').provider,
    baseUrl: 'https://gateway.invalid',
  }
  const other = claudeProvider('anthropic', ['gpt-6.2-sol']).provider
  for (const providers of [[gateway], [other]]) {
    const pi = runtime(providers)
    pi.signedIn.add('anthropic').add('direct-claude')
    installClaudeReplies(pi.host, () => {})
    expect(pi.registered).toEqual([])
  }
})
