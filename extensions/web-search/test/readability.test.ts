import { expect, it } from 'vitest'
import { articleToMarkdown, readResponseText, truncateExtract } from '../readability.ts'

it('accepts a multi-chunk response body that is exactly at the byte limit', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('123'))
      controller.enqueue(new TextEncoder().encode('45'))
      controller.close()
    },
  })
  const response = new Response(body)
  expect(await readResponseText(response, 5)).toBe('12345')
  expect(response.body?.locked).toBe(false)
})

it('reads an empty body when the response has none', async () => {
  expect(await readResponseText(new Response(null), 5)).toBe('')
  expect(await readResponseText(new Response('abc'), 5)).toBe('abc')
})

it('rejects a response body over the byte limit', async () => {
  await expect(readResponseText(new Response('123456'), 5)).rejects.toThrow(/5 bytes/)
})

it('cancels the response stream and releases its reader over the byte limit', async () => {
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('123456'))
    },
    cancel() {
      cancelled = true
    },
  })
  const response = new Response(body)
  await expect(readResponseText(response, 5)).rejects.toThrow(/5 bytes/)
  expect(cancelled).toBe(true)
  expect(response.body?.locked).toBe(false)
})

it('keeps extract output of exactly 50,000 characters and cuts one more with a truncation note', () => {
  const text = 'a'.repeat(50_000)
  expect(truncateExtract(text)).toBe(text)
  expect(truncateExtract(`${text}x`)).toBe(`${text}\n[Output truncated at 50000 characters]`)
})

it('converts a Readability article with a title to Markdown', () => {
  expect(articleToMarkdown({ title: 'Title', content: '<p>Body</p>' })).toBe('# Title\n\nBody')
})

it('converts an article without a title or content to empty Markdown', () => {
  expect(articleToMarkdown({ title: null, content: null })).toBe('')
  expect(articleToMarkdown({ title: '', content: '<p>Body</p>' })).toBe('Body')
})
