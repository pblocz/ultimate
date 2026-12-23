import { afterEach, expect, it, vi } from 'vitest'
import { readabilityProvider } from '../readability.ts'

afterEach(() => {
  vi.useRealTimers()
})

function providerWith(contentType: string | null, body: BodyInit) {
  return readabilityProvider({
    fetch: async () => {
      const response = new Response(body, { status: 200 })
      if (contentType === null) response.headers.delete('content-type')
      else response.headers.set('content-type', contentType)
      return response
    },
    timeoutMs: 1000,
  })
}

it('returns a plain-text body unchanged for standard and mixed-case media types', async () => {
  const snippet = `# -*- coding: utf-8 -*-\ndef load_env(path: str) -> dict[str, str]:\n    """Read KEY=VALUE lines, e.g. résumé, café and 東京."""\n    return {"greeting": "héllo 🌍"}\n`
  for (const contentType of ['text/plain; charset=utf-8', 'Text/Plain; Charset=UTF-8']) {
    const provider = providerWith(contentType, snippet)
    expect(await provider.extract!({ url: 'https://example.com/env_loader.py' })).toBe(snippet)
  }
})

it('returns a JSON body unchanged for JSON and structured JSON media types', async () => {
  const body = JSON.stringify({ name: 'example', nested: { answer: 42 }, text: 'héllo' })
  for (const contentType of [
    'application/json; charset=utf-8',
    'application/ld+json',
    'application/json; type=text/html',
  ]) {
    const provider = providerWith(contentType, body)
    expect(await provider.extract!({ url: 'https://example.com/data' })).toBe(body)
  }
})

it('returns other accepted text bodies unchanged', async () => {
  const types = [
    'text/markdown',
    'text/csv',
    'application/xml',
    'application/atom+xml',
    'application/javascript',
    'application/ecmascript',
    'application/yaml',
    'application/x-yaml',
    'application/toml',
  ]
  for (const contentType of types) {
    const body = `body for ${contentType}\nsecond line`
    const provider = providerWith(contentType, body)
    expect(await provider.extract!({ url: 'https://example.com/resource' })).toBe(body)
  }
})

it('rejects binary, unsupported and missing content types and names the type', async () => {
  const cases: [string | null, string][] = [
    ['image/png', 'Page response has unsupported content type image/png: expected HTML or text'],
    [
      'application/pdf',
      'Page response has unsupported content type application/pdf: expected HTML or text',
    ],
    [
      'application/octet-stream',
      'Page response has unsupported content type application/octet-stream: expected HTML or text',
    ],
    [
      'application/x-protobuf',
      'Page response has unsupported content type application/x-protobuf: expected HTML or text',
    ],
    [
      'fooapplication/json',
      'Page response has unsupported content type fooapplication/json: expected HTML or text',
    ],
    [
      'application/json-seq',
      'Page response has unsupported content type application/json-seq: expected HTML or text',
    ],
    [null, 'Page response has unsupported content type none: expected HTML or text'],
  ]
  for (const [contentType, message] of cases) {
    const provider = providerWith(contentType, 'body')
    await expect(provider.extract!({ url: 'https://example.com/binary' })).rejects.toThrow(message)
  }
})

it('fails a stalled text response body at the fetch deadline', async () => {
  vi.useFakeTimers()
  let markStarted = () => {}
  const started = new Promise<void>((resolve) => {
    markStarted = resolve
  })
  const provider = readabilityProvider({
    fetch: async () => {
      markStarted()
      return new Response(new ReadableStream<Uint8Array>({ start() {} }), {
        status: 200,
        headers: { 'content-type': 'text/plain' },
      })
    },
    timeoutMs: 20,
  })
  const pending = provider.extract!({ url: 'https://example.com/slow.txt' }).then(
    () => 'resolved',
    (error: unknown) => `error:${error instanceof Error ? error.message : String(error)}`,
  )
  await Promise.race([started, pending])
  await vi.advanceTimersByTimeAsync(20)
  expect(await Promise.race([pending, Promise.resolve('still pending')])).toBe(
    'error:Page fetch timed out after 20 ms',
  )
})

it('rejects a text response over the 5 MB limit', async () => {
  const provider = providerWith('text/plain; charset=utf-8', 'a'.repeat(6 * 1024 * 1024))
  await expect(provider.extract!({ url: 'https://example.com/big.txt' })).rejects.toThrow(
    'Page response exceeds the 5 MB limit (5242880 bytes)',
  )
})

it('cuts a long text response to 50,000 characters with a truncation note', async () => {
  const note = '\n[Output truncated at 50000 characters]'
  const provider = providerWith('text/plain', 'b'.repeat(50_010))
  const output = await provider.extract!({ url: 'https://example.com/long.txt' })
  expect(output).toBe(`${'b'.repeat(50_000)}${note}`)
})
