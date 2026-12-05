import type { AnyModel, AuthResult } from '@earendil-works/pi-ai'
import { anthropicProvider } from '@earendil-works/pi-ai/providers/anthropic'
import { expect, it, vi } from 'vitest'
import { fetchClaude } from '../claude-usage.ts'
import { claudeApiReading, claudeReading } from '../readings.ts'
import type { LimitsState } from '../refs.ts'
import { applyClaude } from '../server.ts'

const now = 1_800_000_000_000
const usage = {
  five_hour: { utilization: 82, resets_at: new Date(now + 60_000).toISOString() },
  seven_day: null,
  seven_day_opus: { utilization: 'invalid', resets_at: 'invalid' },
  seven_day_sonnet: { utilization: 100, resets_at: null },
  extra_usage: { utilization: 100 },
}
const oauth = (apiKey = 'fixture-oauth'): AuthResult => ({ auth: { apiKey }, source: 'OAuth' })
const runtime = () => {
  const provider = { ...anthropicProvider(), id: 'direct-claude' }
  type Runtime = Parameters<typeof fetchClaude>[0]
  return {
    getProviders: vi.fn<Runtime['getProviders']>(() => [provider]),
    getModels: vi.fn<Runtime['getModels']>(() => provider.getModels()),
    getProviderAuthStatus: vi.fn<Runtime['getProviderAuthStatus']>(() => ({ configured: true })),
    isUsingOAuth: vi.fn<Runtime['isUsingOAuth']>(() => true),
    getAuth: vi.fn<(id: string | AnyModel) => Promise<AuthResult | undefined>>(async () => oauth()),
  }
}

it('uses the Pi OAuth token of a direct Claude provider and saves only normalized windows', async () => {
  const pi = runtime()
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(usage))
  const result = await fetchClaude(pi, () => now, request)
  expect(pi.getAuth).toHaveBeenCalledWith('direct-claude', { signal: expect.any(AbortSignal) })
  expect(request).toHaveBeenCalledExactlyOnceWith('https://api.anthropic.com/api/oauth/usage', {
    headers: { authorization: 'Bearer fixture-oauth', 'anthropic-beta': 'oauth-2025-04-20' },
    redirect: 'error',
    signal: expect.any(AbortSignal),
  })
  expect(result).toEqual({
    at: now,
    windows: [
      { id: 'five_hour', name: 'five_hour', used: 82, resetsAt: now + 60_000 },
      { id: 'seven_day_sonnet', name: 'seven_day_sonnet', used: 100, limited: true },
    ],
  })
})

it('uses the Anthropic origin when the built-in provider has no base URL', async () => {
  const pi = runtime()
  const [direct] = pi.getProviders()
  pi.getProviders.mockReturnValue([{ ...direct, id: 'anthropic', baseUrl: undefined }])
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(usage))
  expect(await fetchClaude(pi, () => now, request)).toEqual(claudeApiReading(usage, now))
  expect(pi.getAuth).toHaveBeenCalledWith('anthropic', { signal: expect.any(AbortSignal) })
  expect(request).toHaveBeenCalledTimes(1)
})

it.each([
  { id: 'anthropic', baseUrl: 'https://gateway.invalid' },
  { id: 'direct-claude', baseUrl: undefined },
])('does not assume the Anthropic origin for $id with URL $baseUrl', async (provider) => {
  const pi = runtime()
  const [direct] = pi.getProviders()
  pi.getProviders.mockReturnValue([{ ...direct, ...provider }])
  const request = vi.fn<typeof fetch>()
  expect(await fetchClaude(pi, () => now, request)).toBeUndefined()
  expect(pi.getAuth).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})

it('does not send requests without a configured direct Claude OAuth login', async () => {
  const pi = runtime()
  const [direct] = pi.getProviders()
  pi.getProviders.mockReturnValue([
    { ...direct, id: 'gateway', baseUrl: 'https://gateway.invalid' },
    { ...direct, id: 'other-catalog' },
    direct,
  ])
  pi.getModels.mockImplementation((id) => (id === 'other-catalog' ? [] : direct.getModels()))
  const request = vi.fn<typeof fetch>()
  pi.getProviderAuthStatus.mockReturnValueOnce({ configured: false })
  expect(await fetchClaude(pi, () => now, request)).toBeUndefined()
  pi.isUsingOAuth.mockReturnValueOnce(false)
  expect(await fetchClaude(pi, () => now, request)).toBeUndefined()
  expect(pi.getAuth).not.toHaveBeenCalled()
  pi.getAuth.mockResolvedValueOnce(undefined)
  expect(await fetchClaude(pi, () => now, request)).toBeUndefined()
  pi.getAuth.mockResolvedValueOnce({
    source: 'Claude Code CLI',
    auth: { apiKey: 'external-process' },
  })
  expect(await fetchClaude(pi, () => now, request)).toBeUndefined()
  expect(request).not.toHaveBeenCalled()
})

it('uses the newest valid sample if more than one direct OAuth provider serves Claude', async () => {
  const pi = runtime()
  const [direct] = pi.getProviders()
  pi.getProviders.mockReturnValue([direct, { ...direct, id: 'second-claude' }])
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(usage))
    .mockResolvedValueOnce(Response.json({ five_hour: { utilization: 11 } }))
  const clock = vi
    .fn<() => number>()
    .mockReturnValueOnce(now)
    .mockReturnValueOnce(now + 1)
  expect(await fetchClaude(pi, clock, request)).toEqual({
    at: now + 1,
    windows: [{ id: 'five_hour', name: 'five_hour', used: 11 }],
  })
})

it('re-reads the runtime credential once on 401', async () => {
  const pi = runtime()
  pi.getAuth.mockResolvedValueOnce(oauth('old')).mockResolvedValueOnce(oauth('new'))
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('not authorized', { status: 401 }))
    .mockResolvedValueOnce(Response.json(usage))
  expect(await fetchClaude(pi, () => now, request)).toEqual(claudeApiReading(usage, now))
  expect(pi.getAuth).toHaveBeenCalledTimes(2)
  expect(
    request.mock.calls.map(([, init]) => new Headers(init?.headers).get('authorization')),
  ).toEqual(['Bearer old', 'Bearer new'])
  request.mockReset().mockImplementation(async () => new Response(null, { status: 401 }))
  pi.getAuth.mockClear()
  expect(await fetchClaude(pi, () => now, request)).toBeUndefined()
  expect(pi.getAuth).toHaveBeenCalledTimes(2)
  expect(request).toHaveBeenCalledTimes(2)
})

it.each([
  ['404', () => new Response('not found', { status: 404 })],
  ['500', () => new Response('server error', { status: 500 })],
  [
    'HTML',
    () => new Response('<html>unavailable</html>', { headers: { 'Content-Type': 'text/html' } }),
  ],
  ['invalid JSON', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
  ['different shape', () => Response.json({ usage: { remaining: 12 } })],
  ['bad reset', () => Response.json({ five_hour: { utilization: 20, resets_at: 1 } })],
  [
    'timeout',
    () => {
      throw new DOMException('timeout', 'TimeoutError')
    },
  ],
  [
    'redirect',
    () => {
      throw new TypeError('unexpected redirect')
    },
  ],
] as const)('keeps the last reading on API failure: %s', async (_failure, respond) => {
  const previous = claudeApiReading(usage, now)!
  const state: LimitsState = { claude: previous }
  const request = vi.fn<typeof fetch>().mockImplementation(async () => respond())
  applyClaude(state, await fetchClaude(runtime(), () => now + 1, request))
  expect(state.claude).toBe(previous)
  expect(request).toHaveBeenCalledTimes(1)
})

it('keeps the last reading if auth or catalog lookup fails', async () => {
  const previous = claudeApiReading(usage, now)!
  const state: LimitsState = { claude: previous }
  const pi = runtime()
  const request = vi.fn<typeof fetch>()
  pi.getAuth.mockRejectedValueOnce(new Error('sensitive auth detail'))
  applyClaude(state, await fetchClaude(pi, () => now + 1, request))
  pi.getProviders.mockImplementationOnce(() => {
    throw new Error('catalog unavailable')
  })
  applyClaude(state, await fetchClaude(pi, () => now + 2, request))
  expect(state.claude).toBe(previous)
  expect(request).not.toHaveBeenCalled()
})

it('retains the newer API or response reading even when the older one arrives last', () => {
  const response = (at: number) =>
    claudeReading(
      {
        diagnostics: [
          {
            type: 'claude-code.rate-limit',
            timestamp: at,
            details: { unifiedWindows: { five_hour: { utilization: 0.17 } } },
          },
        ],
      },
      at,
    )!
  const diagnostic = response(now + 1)
  const state: LimitsState = {}
  applyClaude(state, diagnostic)
  applyClaude(state, claudeApiReading(usage, now))
  expect(state.claude).toBe(diagnostic)
  const api = claudeApiReading(usage, now + 2)
  applyClaude(state, api)
  applyClaude(state, response(now + 1))
  expect(state.claude).toBe(api)
})
