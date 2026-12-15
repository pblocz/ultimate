/** The source text a compaction summary reads: its entry blocks, message lines and the token budget. */
import type { Message } from '@earendil-works/pi-ai'
import { expect, it } from 'vitest'
import { sourceText } from '../compaction.ts'

const user = { role: 'user', content: 'hello', timestamp: 1 } as Message
const blocks = {
  role: 'user',
  content: [
    { type: 'text', text: 'A' },
    { type: 'image', data: 'x', mimeType: 'image/png' },
  ],
  timestamp: 2,
} as unknown as Message
const assistant = {
  role: 'assistant',
  content: [
    { type: 'text', text: 'Checking' },
    { type: 'toolCall', id: 'c1', name: 'read', arguments: { path: 'a.ts' } },
  ],
  timestamp: 3,
} as unknown as Message
const result = { role: 'toolResult', content: 'file text', timestamp: 4 } as unknown as Message

it('tags each entry block with its id and renders user text, assistant text and tool calls, and tool results', () => {
  expect(
    sourceText(
      7,
      [{ id: 11 }, { id: 12 }, { id: 13 }],
      [[user], [assistant], [result]],
      Number.POSITIVE_INFINITY,
    ),
  ).toBe(
    '#7/11\n[User]: hello\n\n#7/12\n[Assistant]: Checking\n\n[Assistant tool calls]: read({"path":"a.ts"})\n\n#7/13\n[Tool result]: file text',
  )
})

it('reads text blocks of a user message and drops entries with no text', () => {
  const empty: Message[] = []
  expect(
    sourceText(
      7,
      [{ id: 1 }, { id: 2 }, { id: 3 }],
      [[blocks], empty, [user]],
      Number.POSITIVE_INFINITY,
    ),
  ).toBe('#7/1\n[User]: A\n\n#7/3\n[User]: hello')
})

it('caps a tool result at 2000 characters', () => {
  const big = { role: 'toolResult', content: 'x'.repeat(2100), timestamp: 1 } as unknown as Message
  expect(sourceText(7, [{ id: 1 }], [[big]], Number.POSITIVE_INFINITY)).toBe(
    `#7/1\n[Tool result]: ${'x'.repeat(2000)}`,
  )
})

it('renders assistant text alone, tool calls alone and no text for another role', () => {
  const said = { role: 'assistant', content: [{ type: 'text', text: 'Only text' }] } as Message
  const calls = {
    role: 'assistant',
    content: [{ type: 'toolCall', id: 'c2', name: 'bash', arguments: { command: 'ls' } }],
  } as unknown as Message
  const system = { role: 'system', content: 'hidden' } as Message
  expect(
    sourceText(
      7,
      [{ id: 1 }, { id: 2 }, { id: 3 }],
      [[said], [calls], [system]],
      Number.POSITIVE_INFINITY,
    ),
  ).toBe('#7/1\n[Assistant]: Only text\n\n#7/2\n[Assistant tool calls]: bash({"command":"ls"})')
})

it('keeps every block when they fit the budget, drops the oldest until they fit, and keeps the newest', () => {
  const long = { role: 'user', content: 'word '.repeat(500), timestamp: 1 } as Message
  expect(sourceText(7, [{ id: 1 }, { id: 2 }], [[long], [user]], 100000)).toBe(
    `#7/1\n[User]: ${'word '.repeat(500)}\n\n#7/2\n[User]: hello`,
  )
  const next = { role: 'user', content: 'next', timestamp: 2 } as Message
  expect(sourceText(7, [{ id: 1 }, { id: 2 }, { id: 3 }], [[long], [user], [next]], 100)).toBe(
    '#7/2\n[User]: hello\n\n#7/3\n[User]: next',
  )
})
