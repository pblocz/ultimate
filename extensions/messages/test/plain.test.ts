import { expect, it } from 'vitest'
import { plainText, questionLine, replyOf } from '../plain.ts'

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

it("shows a message's first question on one line, without its marks", () => {
  expect(
    questionLine({
      questions: [
        {
          text: 'Use **bold** and `code`?\n\nHere are the facts:\n\n- one\n- two',
        },
      ],
    }),
  ).toBe('Use bold and code? Here are the facts: one two')
  expect(questionLine({})).toBeUndefined()
})

const scope = { text: 'Scope', ref: '1' }
const suites = { text: 'Suites', ref: '2' }
const name = { text: 'Name', ref: '5' }

it('reads each answer by the number the card wrote, not by the question text', () => {
  expect(
    replyOf([scope, suites, name], '1a. all of it\n\n2b. e2e\n\n5: only the keyboard one'),
  ).toEqual({
    parts: [
      { keys: 'a', answer: 'all of it' },
      { keys: 'b', answer: 'e2e' },
      { keys: '', answer: 'only the keyboard one' },
    ],
  })
  // A question its message numbered not is named by its own text, which reads on one line.
  expect(replyOf([{ text: 'Land it?' }], 'Land it?: Yes')).toEqual({
    parts: [{ keys: '', answer: 'Yes' }],
  })
  expect(replyOf([{ text: 'Land it: now?' }], 'Land it: now?: Yes')).toEqual({
    parts: [{ keys: '', answer: 'Yes' }],
  })
})

it('keeps a list of labels whole, and an answer that runs over several lines', () => {
  expect(replyOf([suites], '2a,c. unit, fast, lint')).toEqual({
    parts: [{ keys: 'a,c', answer: 'unit, fast, lint' }],
  })
  expect(replyOf([name, scope], '5: one\n\nstill five\n1a. all of it')).toEqual({
    parts: [
      { keys: '', answer: 'one\nstill five' },
      { keys: 'a', answer: 'all of it' },
    ],
  })
})

it('reads a note after the answers, and answers a text that names no question with nothing', () => {
  expect(replyOf([scope], '1a. all of it\n\nNote: a thought\nand more')).toEqual({
    parts: [{ keys: 'a', answer: 'all of it' }],
    note: 'a thought\nand more',
  })
  expect(replyOf([scope], 'Go ahead')).toEqual({ parts: [undefined] })
})

it('finds a question by its number whatever its text holds', () => {
  const long = {
    text: 'The audit blocked the submit.\n\nHere are the facts:\n\n- criterion 10\n- three files',
    ref: '1',
  }
  expect(replyOf([long], '1a. Override it\n\n2: tomorrow').parts[0]).toEqual({
    keys: 'a',
    answer: 'Override it',
  })
})
