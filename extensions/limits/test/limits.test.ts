import type { AssistantMessage } from '@earendil-works/pi-ai'
import { expect, it, vi } from 'vitest'
import { claudeHeaderReading, claudeReading, codexReading } from '../readings.ts'
import type { LimitsState } from '../refs.ts'
import { applyCodex, claimCodex, clearCodex, fetchCodex } from '../server.ts'

const now = 1_800_000_000_000
const usage = {
  plan_type: 'plus',
  rate_limit: {
    primary_window: { used_percent: 81, limit_window_seconds: 18_000, reset_at: now / 1000 + 60 },
    secondary_window: null,
  },
}

it('uses Claude diagnostics only when the response carries real windows', () => {
  expect(claudeReading({}, now)).toBeUndefined()
  const response = (details: NonNullable<AssistantMessage['diagnostics']>[number]['details']) => ({
    diagnostics: [{ type: 'claude-code.rate-limit', timestamp: now, details }],
  })
  expect(claudeReading(response({}), now)).toBeUndefined()
  expect(
    claudeReading(
      response({
        unifiedWindows: {
          five_hour: { utilization: 0, resetsAt: now / 1000 + 60 },
          seven_day: { utilization: 0.83, status: 'rejected' },
          unknown: { utilization: 'not a number' },
        },
      }),
      now,
      'Claude Code Max',
    ),
  ).toEqual({
    at: now,
    plan: 'Max',
    windows: [
      { id: 'five_hour', name: 'five_hour', used: 0, resetsAt: now + 60_000 },
      { id: 'seven_day', name: 'seven_day', used: 83, limited: true },
    ],
  })
})

it('reads the unified rate-limit headers of a Claude reply as percent and epoch seconds', () => {
  expect(
    claudeHeaderReading(
      {
        'anthropic-ratelimit-unified-5h-utilization': '0.14',
        'anthropic-ratelimit-unified-5h-reset': String(now / 1000 + 60),
        'anthropic-ratelimit-unified-5h-status': 'allowed',
        'anthropic-ratelimit-unified-7d-utilization': '0.92',
        'anthropic-ratelimit-unified-7d-status': 'rejected',
      },
      now,
      'Claude Code Max',
    ),
  ).toEqual({
    at: now,
    plan: 'Max',
    windows: [
      { id: 'five_hour', name: 'five_hour', used: 14, resetsAt: now + 60_000 },
      { id: 'seven_day', name: 'seven_day', used: 92, limited: true },
    ],
  })
  // A missing header is not a window: `Number('')` would read as an empty one.
  expect(
    claudeHeaderReading({ 'anthropic-ratelimit-unified-status': 'allowed' }, now),
  ).toBeUndefined()
  expect(
    claudeHeaderReading({ 'anthropic-ratelimit-unified-5h-utilization': '' }, now),
  ).toBeUndefined()
  expect(claudeHeaderReading({ 'anthropic-ratelimit-unified-5h-utilization': '0' }, now)).toEqual({
    at: now,
    windows: [{ id: 'five_hour', name: 'five_hour', used: 0 }],
  })
})

it('normalizes the Codex window without inventing a second one and honors a reported limit', () => {
  expect(codexReading({}, now)).toBeUndefined()
  expect(
    codexReading({ ...usage, rate_limit: { ...usage.rate_limit, limit_reached: true } }, now),
  ).toEqual({
    at: now,
    plan: 'plus',
    limited: true,
    windows: [{ id: 'primary_window', name: 'five_hour', used: 81, resetsAt: now + 60_000 }],
  })
})

it('makes a bounded usage request only with an access token and discards the response body on error', async () => {
  const claims = { 'https://api.openai.com/auth': { chatgpt_account_id: 'test-account' } }
  const token = `a.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.c`
  const request = vi.fn<typeof fetch>()
  expect(
    await fetchCodex(
      async () => undefined,
      () => now,
      request,
    ),
  ).toBe('Login unavailable')
  expect(request).not.toHaveBeenCalled()
  request.mockResolvedValueOnce(Response.json(usage))
  const reading = await fetchCodex(
    async () => token,
    () => now,
    request,
  )
  expect(reading).toEqual(codexReading(usage, now))
  expect(request).toHaveBeenCalledWith(
    'https://chatgpt.com/backend-api/wham/usage',
    expect.objectContaining({
      headers: {
        authorization: `Bearer ${token}`,
        'chatgpt-account-id': 'test-account',
        originator: 'pi',
      },
      redirect: 'error',
      signal: expect.any(AbortSignal),
    }),
  )
  expect(JSON.stringify(reading)).not.toContain('test-account')
  request.mockResolvedValueOnce(new Response('provider error text', { status: 401 }))
  expect(
    await fetchCodex(
      async () => token,
      () => now,
      request,
    ),
  ).toBe('HTTP 401')
  request.mockRejectedValueOnce(new DOMException('request timed out', 'TimeoutError'))
  expect(
    await fetchCodex(
      async () => token,
      () => now,
      request,
    ),
  ).toBe('Request failed')
})

it('claims one attempt per ten minutes, retains the last success, and discards old login results', () => {
  const state: LimitsState = {}
  const version = claimCodex(state, now)!
  expect(claimCodex(state, now)).toBeUndefined()
  expect(claimCodex(structuredClone(state), now + 599_999)).toBeUndefined()
  const reading = codexReading(usage, now)!
  applyCodex(state, version, reading)
  expect(claimCodex(state, now + 600_000)).toBe(version)
  applyCodex(state, version, 'Request failed')
  expect(state).toMatchObject({ codex: reading, codexError: 'Request failed' })
  clearCodex(state)
  applyCodex(state, version, reading)
  expect(state.codex).toBeUndefined()
  expect(state.codexError).toBeUndefined()
  expect(state.codexLogin).toBeUndefined()
})
