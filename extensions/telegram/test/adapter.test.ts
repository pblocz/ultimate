import type { Logger } from 'chat'
import { afterEach, expect, it, vi } from 'vitest'
import { UltimateTelegramAdapter } from '../adapter.ts'

const quiet: Logger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
  child() {
    return this
  },
}

class TestAdapter extends UltimateTelegramAdapter {
  fetch(method: string, request?: { signal?: AbortSignal; timeoutMs?: number }) {
    return this.telegramFetch(method, {}, request)
  }
}

const config = { botToken: '42:token', apiBaseUrl: 'http://telegram.test', logger: quiet }

afterEach(() => {
  vi.unstubAllGlobals()
})

it('reports each successful getUpdates call and no other method', async () => {
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response(JSON.stringify({ ok: true, result: [] }), { status: 200 }),
  )
  vi.stubGlobal('fetch', fetchMock)
  const succeeded = vi.fn<() => void>()
  const adapter = new TestAdapter({ ...config, onPollingSuccess: succeeded })
  const controller = new AbortController()
  await adapter.fetch('getUpdates', { signal: controller.signal })
  expect(succeeded).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(controller.signal)
  await adapter.fetch('getMe')
  expect(succeeded).toHaveBeenCalledTimes(1)
})

it('does not report a failed getUpdates call', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ ok: false, description: 'Unauthorized' }), { status: 401 }),
    ),
  )
  const succeeded = vi.fn<() => void>()
  const adapter = new TestAdapter({ ...config, onPollingSuccess: succeeded })
  await expect(adapter.fetch('getUpdates')).rejects.toThrow('Unauthorized')
  expect(succeeded).not.toHaveBeenCalled()
})

it('ignores successful polls when no callback is set', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ ok: true, result: [] }), { status: 200 }),
    ),
  )
  const adapter = new TestAdapter(config)
  await expect(adapter.fetch('getUpdates')).resolves.toEqual([])
})
