import { expect, it } from 'vitest'
import { plainText } from '../lib/plain-text.ts'

it('keeps the words of a Markdown text and drops its marks', () => {
  expect(plainText('**Bold** and `pnpm check` and [the guide](https://example.test).')).toBe(
    'Bold and pnpm check and the guide.',
  )
  expect(plainText('# The heading\n\n- one\n- two\n\nA second paragraph.')).toBe(
    'The heading one two A second paragraph.',
  )
  expect(plainText('1. first\n2. second')).toBe('first second')
  expect(plainText('A *quiet* word, a ~~struck~~ one, and 1_000 in snake_case.')).toBe(
    'A quiet word, a struck one, and 1_000 in snake_case.',
  )
  expect(plainText('![A sketch](sketch.png) and <https://example.test>')).toBe(
    'A sketch and https://example.test',
  )
})

it('keeps what only a code span or an escape holds aside', () => {
  expect(plainText('`**not bold**`')).toBe('**not bold**')
  expect(plainText('A \\*star\\* and a \\_line\\_.')).toBe('A *star* and a _line_.')
  // A fenced block keeps its own lines, without the fences.
  expect(plainText('Before.\n\n```\nconst a = 1\n```\n\nAfter.')).toBe('Before. const a = 1 After.')
})

it('drops a line that is only marks, and reads a link by its text', () => {
  expect(plainText('---\n<!-- hidden -->\nDone.')).toBe('Done.')
  expect(plainText('| a | b |\n| --- | --- |\n| 1 | 2 |')).toBe('| a | b | | 1 | 2 |')
})
