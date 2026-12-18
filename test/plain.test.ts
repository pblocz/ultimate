import { expect, it } from 'vitest'
import { plainText } from '../lib/plain.ts'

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

it('drops the block marks of headings, quotes and lists with up to three leading spaces', () => {
  expect(plainText('## Two')).toBe('Two')
  expect(plainText('###   Three')).toBe('Three')
  expect(plainText('first\n  ## Spaced')).toBe('first Spaced')
  expect(plainText('first\n    ## Four')).toBe('first ## Four')
  expect(plainText('first\n>> Nested')).toBe('first Nested')
  expect(plainText('first\n  > Quoted')).toBe('first Quoted')
  expect(plainText('>tight')).toBe('tight')
  expect(plainText('first\n12. Twelve')).toBe('first Twelve')
  expect(plainText('first\n  - Indented')).toBe('first Indented')
  expect(plainText('first\n123456789. Big')).toBe('first Big')
  expect(plainText('1) Paren')).toBe('Paren')
})

it('keeps fenced block lines without their marks or fences', () => {
  expect(
    plainText('Before.\n  ```\n# in code\n---\n**bold**\n  ```\nAfter.'),
  ).toBe('Before. # in code --- bold After.')
  // A triple backtick inside a text line is not a fence.
  expect(plainText('Before\nx ``` y\n# heading\nAfter')).toBe(
    'Before x ``` y heading After',
  )
  expect(plainText('Before.\n~~~\n# in code\n~~~\nAfter.')).toBe(
    'Before. # in code After.',
  )
})

it('drops triple, double and underscore emphasis marks', () => {
  expect(plainText('***strong*** and ___also___')).toBe('strong and also')
  expect(plainText('__bold__ and ~~gone~~')).toBe('bold and gone')
  expect(plainText('An _em_ word and _one_.')).toBe('An em word and one.')
  expect(plainText('snake_case and a_b_c and _ x _')).toBe(
    'snake_case and a_b_c and _ x _',
  )
  expect(plainText('__bold__ and _two words_')).toBe('bold and two words')
  expect(plainText('(_x_) and _y_!')).toBe('(x) and y!')
})

it('reads reference links and http autolinks by their text', () => {
  expect(plainText('Read [the guide][ref] and <http://example.test>.')).toBe(
    'Read the guide and http://example.test.',
  )
  expect(plainText('a  b\tc')).toBe('a b c')
})

it('keeps code spans with multiple backticks around marks', () => {
  expect(plainText('``**not bold**`` and ` **x** `')).toBe('**not bold** and **x**')
})

it('drops triple emphasis around spaces, trims the line and drops an unknown placeholder', () => {
  expect(plainText('*** bold *** and ___ also ___')).toBe('bold and also')
  expect(plainText('  spaced  ')).toBe('spaced')
  expect(plainText('a \uE00099\uE000 b and \uE0000\uE000 c')).toBe('a b and c')
})
