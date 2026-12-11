import { expect, it } from 'vitest'
import type { Question } from '@ultimate/ext/messages/refs.ts'
import { answerText } from '@ultimate/ext/questions/server.ts'

const questions: Question[] = [
  {
    text: 'Scope',
    kind: 'choice',
    ref: '1',
    options: [
      { label: 'all of it', key: 'a' },
      { label: 'the format only', key: 'b' },
    ],
  },
  {
    text: 'Suites',
    kind: 'multi',
    ref: '2',
    options: [
      { label: 'unit', key: 'a' },
      { label: 'lint', key: 'c' },
    ],
  },
  { text: 'Name', kind: 'text', ref: '5' },
  { text: 'Land it?', kind: 'confirm' },
]

/** The one-line form of a question is messages'; this test passes its own, which keeps a marked topic on one line. */
const oneLine = (text: string) =>
  text
    .replaceAll('**', '')
    .replaceAll('`', '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()

it('names each answer by its number alone, and the note after them', () => {
  expect(
    answerText(
      [
        { question: 'Scope', answer: 'all of it' },
        { question: 'Suites', answer: ['unit', 'lint'] },
        { question: 'Name', answer: 'Questions' },
        { question: 'Land it?', answer: 'Yes' },
      ],
      questions,
      oneLine,
      'Also rename the tab.',
    ),
  ).toBe(
    '1a. all of it\n\n2a,c. unit, lint\n\n5: Questions\n\nLand it?: Yes\n\nNote: Also rename the tab.',
  )
  // A typed answer that names no option keeps its number; a note on its own is the whole reply.
  expect(answerText([{ question: 'Scope', answer: 'neither' }], questions, oneLine)).toBe(
    '1: neither',
  )
  expect(answerText([], questions, oneLine, 'Just a thought.')).toBe('Just a thought.')
})

it('names an unnumbered question by its topic on one line', () => {
  const marked = { text: '**Land it?**\n\n- now or never', kind: 'confirm' as const }
  expect(answerText([{ question: marked.text, answer: 'Yes' }], [marked], oneLine)).toBe(
    'Land it? now or never: Yes',
  )
})
