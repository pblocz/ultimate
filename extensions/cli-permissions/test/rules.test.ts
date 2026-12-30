import type { ConversationId } from '@earendil-works/pi-durable'
import type { BashGuardCall } from '@ultimate/ext/coding-tools/api.ts'
import { expect, it } from 'vitest'
import { refusalText, permissionCheck } from '../check.ts'
import {
  commandWords,
  matchesPattern,
  parseCommand,
  resolveCommand,
  savedRuleApplies,
  sourceText,
  specificity,
} from '../matching.ts'
import type { Rule } from '../matching.ts'

const user = { kind: 'user' as const }
const callIds = { conversationId: 5 as ConversationId, callId: 'call-5' }
const bash = (command: string, words: string[][]): BashGuardCall => ({
  tool: 'bash',
  command,
  commands: words,
  ...callIds,
})

it('parses skipped words, the marker and the refusal display text', () => {
  expect(parseCommand(['do', 'sudo', 'x'])).toEqual({
    display: 'sudo x',
    words: ['sudo', 'x'],
    approved: false,
  })
  expect(parseCommand(['time', '-p', 'sudo', 'x'])).toEqual({
    display: 'time -p sudo x',
    words: ['sudo', 'x'],
    approved: false,
  })
  expect(parseCommand(['USER_APPROVED=1', 'sudo', 'x'])).toEqual({
    display: 'USER_APPROVED=1 sudo x',
    words: ['sudo', 'x'],
    approved: true,
  })
  expect(parseCommand(['do'])).toEqual({ display: '', words: [], approved: false })
  expect(parseCommand(['FOO=1'])).toEqual({ display: 'FOO=1', words: [], approved: false })
})

it('skips wrapper options, -- and sudo options without dropping words of other commands', () => {
  expect(parseCommand(['/usr/bin/env', '--', 'sudo', 'x']).words).toEqual(['sudo', 'x'])
  expect(parseCommand(['env', '--', '-i', 'sudo', 'x']).words).toEqual(['-i', 'sudo', 'x'])
  expect(parseCommand(['env', '-u']).words).toEqual([])
  expect(parseCommand(['env', '-i']).words).toEqual([])
  expect(parseCommand(['env', '-u', 'FOO', 'sudo', 'x']).words).toEqual(['sudo', 'x'])
  expect(parseCommand(['env', '-', 'sudo', 'x']).words).toEqual(['-', 'sudo', 'x'])
  expect(
    parseCommand(['timeout', '-k', '5', '300', 'sudo', '-n', '-E', '-H', '-S', 'x']).words,
  ).toEqual(['sudo', 'x'])
  expect(parseCommand(['echo', '-n', 'hi']).words).toEqual(['echo', '-n', 'hi'])
  expect(parseCommand(['env', 'USER_APPROVED=1', 'sudo', 'x']).approved).toBe(true)
  expect(parseCommand(['/usr/bin/sudo', '-n', 'x']).words).toEqual(['sudo', 'x'])
})

it('splits a command into words on any whitespace', () => {
  expect(commandWords('  sudo\t-n  ls ')).toEqual(['sudo', '-n', 'ls'])
  expect(commandWords('   ')).toEqual([])
})

it('tells when a saved rule would be the one that resolves a command', () => {
  const hard = { pattern: 'sudo x *', level: 'hard' as const, source: user }
  expect(savedRuleApplies('sudo x y', 'sudo x *', 'allow', user, [])).toBe(true)
  expect(savedRuleApplies('sudo x y', 'sudo x *', 'soft', user, [])).toBe(true)
  expect(savedRuleApplies('sudo x y', 'sudo x *', 'other' as never, user, [])).toBe(false)
  expect(savedRuleApplies('other', 'sudo x *', 'allow', user, [])).toBe(false)
  expect(savedRuleApplies('sudo x y', 'sudo *', 'allow', user, [hard])).toBe(false)
  expect(
    savedRuleApplies('sudo x y', 'sudo *', 'allow', user, [
      { pattern: 'sudo x *', level: 'allow', source: user },
    ]),
  ).toBe(false)
  expect(savedRuleApplies('sudo x y', 'sudo x *', 'allow', user, [hard])).toBe(false)
  expect(
    savedRuleApplies('sudo x y', 'sudo x *', 'allow', user, [
      { pattern: 'sudo x *', level: 'allow', source: { kind: 'project' } },
    ]),
  ).toBe(false)
})

it('escapes regex characters in patterns and counts only literal characters as specificity', () => {
  expect(matchesPattern('echo a.b', 'echo a.b')).toBe(true)
  expect(matchesPattern('echo a.b', 'echo axb')).toBe(false)
  expect(specificity('sudo *')).toBe(5)
  expect(specificity('* * *')).toBe(2)
  expect(matchesPattern('sudo apt-get *', 'sudo apt-get')).toBe(true)
  expect(matchesPattern('sudo apt-get *', 'sudo apt-getx')).toBe(false)
})

it('resolves rules by pattern specificity, source and stricter level in both orders', () => {
  const rule = (
    pattern: string,
    level: Rule['level'],
    source: Rule['source'],
    message?: string,
  ): Rule => ({ pattern, level, ...(message ? { message } : {}), source })
  expect(
    resolveCommand('sudo x y', [rule('sudo *', 'soft', user), rule('sudo x *', 'allow', user)])?.[
      'pattern'
    ],
  ).toBe('sudo x *')
  expect(
    resolveCommand('sudo x y', [
      rule('sudo x *', 'soft', user),
      rule('sudo x *', 'allow', { kind: 'project' }),
    ])?.['level'],
  ).toBe('allow')
  expect(
    resolveCommand('sudo x y', [
      rule('sudo x *', 'allow', user),
      rule('sudo x *', 'hard', { kind: 'extension', name: 'other' }),
    ])?.['level'],
  ).toBe('allow')
  expect(
    resolveCommand('sudo x y', [
      rule('sudo x *', 'soft', { kind: 'built-in' }),
      rule('sudo x *', 'hard', { kind: 'extension', name: 'other' }),
    ])?.['level'],
  ).toBe('hard')
  expect(
    resolveCommand('sudo x y', [rule('sudo x *', 'soft', user), rule('sudo x *', 'hard', user)])?.[
      'level'
    ],
  ).toBe('hard')
  expect(
    resolveCommand('sudo x y', [rule('sudo x *', 'hard', user), rule('sudo x *', 'soft', user)])?.[
      'level'
    ],
  ).toBe('hard')
  const first = rule('sudo * x', 'soft', user, 'first')
  const second = rule('sudo y *', 'soft', user, 'second')
  expect(resolveCommand('sudo y x', [first, second])).toBe(first)
})

it('names every rule source in a refusal', () => {
  expect(sourceText({ kind: 'project' })).toBe('project settings')
  expect(sourceText({ kind: 'user' })).toBe('user settings')
  expect(sourceText({ kind: 'extension', name: 'example' })).toBe('example')
  expect(sourceText({ kind: 'built-in' })).toBe('built-in rules')
})

it('checks bash calls only, skips an empty command and keeps the first strictest command', () => {
  const rules: Rule[] = [
    { pattern: '*', level: 'soft', source: user },
    { pattern: 'sudo a *', level: 'hard', source: user },
    { pattern: 'sudo b *', level: 'soft', source: user },
    { pattern: 'sudo c *', level: 'hard', source: user },
  ]
  const check = permissionCheck(
    () => rules,
    () => false,
  )
  expect(check({ tool: 'read', path: 'x', cwd: '/' })).toBeUndefined()
  expect(check(bash('FOO=1', [['FOO=1']]))).toBeUndefined()
  expect(
    check(
      bash('sudo b x && sudo a y && sudo c z', [
        ['sudo', 'b', 'x'],
        ['sudo', 'a', 'y'],
        ['sudo', 'c', 'z'],
      ]),
    ),
  ).toBe(refusalText('sudo a y', rules[1], 'hard'))
  expect(
    permissionCheck(
      () => [],
      () => false,
    )(bash('sudo a x', [['sudo', 'a', 'x']])),
  ).toBeUndefined()
})
