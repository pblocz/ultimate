import { afterEach, expect, it, vi } from 'vitest'
import { fetchWithDeadline } from '../http.ts'

afterEach(() => vi.useRealTimers())

it('clears the deadline once fetch answers before the timeout', async () => {
  vi.useFakeTimers()
  let aborted = false
  const fakeFetch: typeof fetch = async (_input, init) => {
    init?.signal?.addEventListener('abort', () => {
      aborted = true
    })
    return new Response('ok')
  }
  const response = await fetchWithDeadline(fakeFetch, 'https://example.com', {}, 30_000, 'Page fetch')
  expect(await response.text()).toBe('ok')
  await vi.advanceTimersByTimeAsync(30_000)
  expect(aborted).toBe(false)
})
