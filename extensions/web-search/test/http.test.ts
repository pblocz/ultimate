import { afterEach, expect, it, vi } from 'vitest'
import { fetchWithDeadline } from '../http.ts'

afterEach(() => vi.useRealTimers())

it('clears the deadline once fetch and its response body finish before the timeout', async () => {
  vi.useFakeTimers()
  let aborted = false
  const fakeFetch: typeof fetch = async (_input, init) => {
    init?.signal?.addEventListener('abort', () => {
      aborted = true
    })
    return new Response('ok')
  }
  const text = await fetchWithDeadline(
    fakeFetch,
    'https://example.com',
    {},
    30_000,
    'Page fetch',
    (response) => response.text(),
  )
  expect(text).toBe('ok')
  await vi.advanceTimersByTimeAsync(30_000)
  expect(aborted).toBe(false)
})

it('keeps the deadline active while the response body is read', async () => {
  vi.useFakeTimers()
  const fakeFetch: typeof fetch = async () =>
    new Response(
      new ReadableStream<Uint8Array>({
        start() {},
      }),
    )
  const pending = fetchWithDeadline(
    fakeFetch,
    'https://example.com',
    {},
    20,
    'Page fetch',
    (response) => response.text(),
  ).then(
    () => 'resolved',
    (error: unknown) => `error:${error instanceof Error ? error.message : String(error)}`,
  )
  await vi.advanceTimersByTimeAsync(20)
  expect(await Promise.race([pending, Promise.resolve('still pending')])).toBe(
    'error:Page fetch timed out after 20 ms',
  )
})
