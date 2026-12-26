/**
 * The env assignment scan (`lib/env.ts`): each assignment's key, key offset and value end, including quoted values
 * that span lines, trailing comments and spaces, an empty value and an unclosed quote. The env extension's set and
 * delete actions change exactly those spans.
 */
import { expect, it } from 'vitest'
import { envAssignments } from '@ultimate/lib/env.ts'

it('scans each assignment key, key offset, value end and line span', () => {
  const lines = [
    'PLAIN=old',
    'QUOTED="old" # note',
    'UNQUOTED=old # note',
    'PAD=old   ',
    'TAB=old\t',
    'EMPTY=   ',
    'MULTI="first',
    'second" # tail',
    'export EXPORTED=1',
    'export   SPACED = value',
    'TRAIL_TAB=old\t # note',
    '  INDENTED=value',
    'UNCLOSED="tail',
    'AFTER=ok',
  ]
  const content = lines.join('\n')
  const assignments = envAssignments(content)
  expect(assignments.map((assignment) => assignment.key)).toEqual([
    'PLAIN',
    'QUOTED',
    'UNQUOTED',
    'PAD',
    'TAB',
    'EMPTY',
    'MULTI',
    'EXPORTED',
    'SPACED',
    'TRAIL_TAB',
    'INDENTED',
    'UNCLOSED',
    'AFTER',
  ])
  expect(
    assignments.map((assignment) => content.slice(assignment.keyStart, assignment.valueEnd)),
  ).toEqual([
    'PLAIN=old',
    'QUOTED="old"',
    'UNQUOTED=old',
    'PAD=old',
    'TAB=old',
    'EMPTY=   ',
    'MULTI="first\nsecond"',
    'EXPORTED=1',
    'SPACED = value',
    'TRAIL_TAB=old',
    'INDENTED=value',
    'UNCLOSED="tail',
    'AFTER=ok',
  ])
  expect(
    assignments.map((assignment) => content.slice(assignment.lineStart, assignment.lineStop)),
  ).toEqual([
    'PLAIN=old\n',
    'QUOTED="old" # note\n',
    'UNQUOTED=old # note\n',
    'PAD=old   \n',
    'TAB=old\t\n',
    'EMPTY=   \n',
    'MULTI="first\nsecond" # tail\n',
    'export EXPORTED=1\n',
    'export   SPACED = value\n',
    'TRAIL_TAB=old\t # note\n',
    '  INDENTED=value\n',
    'UNCLOSED="tail\n',
    'AFTER=ok',
  ])
})
