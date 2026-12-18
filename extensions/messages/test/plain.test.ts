import { expect, it } from 'vitest'
import { questionLine, replyOf } from '../plain.ts'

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
