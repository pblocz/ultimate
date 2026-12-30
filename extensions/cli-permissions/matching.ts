/** Command matching of CLI permission rules: skipped shell words, wildcards, specificity and source precedence. */
import { basename } from 'node:path'
import type { CliPermissionLevel } from './api.ts'

/** The source of a CLI permission rule: one of the settings files, an extension, or built-in defaults. */
export type RuleSource =
  | { kind: 'project' }
  | { kind: 'user' }
  | { kind: 'extension'; name: string }
  | { kind: 'built-in' }

/** A rule with its source, as the check compares rules. */
export type Rule = {
  pattern: string
  level: CliPermissionLevel
  message?: string
  source: RuleSource
}

/** The shell keywords that long-sleep.ts skips: a word after one of these starts another command. */
const keywords = new Set(['do', 'then', 'else', 'elif', 'if', 'while', 'until', '!', '{', 'time'])

/** The assignment that approves the command directly after it. */
const approvedWord = 'USER_APPROVED=1'

const assignment = /^[A-Za-z_][A-Za-z0-9_]*=/

/** The options of the sudo command that do not change the command it runs. */
const sudoOptions = new Set(['-n', '-E', '-H', '-S'])

type WrapperSpec = {
  shortArgs: readonly string[]
  longArgs: readonly string[]
  operands?: number
}

/** The wrappers skipped before matching, with the options and operands each one takes before the wrapped command. */
const wrappers = new Map<string, WrapperSpec>([
  ['env', { shortArgs: ['-u', '-C', '-S'], longArgs: ['--unset', '--chdir', '--split-string'] }],
  ['timeout', { shortArgs: ['-k', '-s'], longArgs: ['--kill-after', '--signal'], operands: 1 }],
  ['nohup', { shortArgs: [], longArgs: [] }],
  ['nice', { shortArgs: ['-n'], longArgs: ['--adjustment'] }],
  ['time', { shortArgs: ['-f', '-o'], longArgs: ['--format', '--output'] }],
  [
    'xargs',
    {
      shortArgs: ['-a', '-d', '-E', '-I', '-L', '-n', '-P', '-s'],
      longArgs: [
        '--arg-file',
        '--delimiter',
        '--eof',
        '--replace',
        '--max-lines',
        '--max-args',
        '--max-procs',
        '--max-chars',
        '--process-slot-var',
      ],
    },
  ],
])

/** The words of one simple command text, split on whitespace as a refusal writes them. */
export function commandWords(command: string): string[] {
  return command.match(/\S+/g) ?? []
}

/** The index after a wrapper, its options and the operands it takes before the wrapped command. */
function skipWrapper(words: readonly string[], index: number, spec: WrapperSpec): number {
  let i = index + 1
  while (i < words.length) {
    const word = words[i]
    if (word === '--') {
      i++
      break
    }
    if (!word.startsWith('-') || word === '-') break
    i++
    if (spec.shortArgs.includes(word) || spec.longArgs.includes(word)) i++
  }
  return i + (spec.operands ?? 0)
}

/** A simple command split into the text for a refusal, the words for matching and whether the marker covers it. */
export type ParsedCommand = {
  /** The command text for a refusal, without leading shell keywords. */
  display: string
  /** The words for matching, with skipped words and the basename of the first word. */
  words: string[]
  /** Whether `USER_APPROVED=1` stands directly before the command. */
  approved: boolean
}

/** Find the command word of a simple command after the skipped words and the sudo options. */
export function parseCommand(words: readonly string[]): ParsedCommand {
  let isApproved = false
  const mark = (word: string) => {
    if (word === approvedWord) isApproved = true
  }
  let i = 0
  while (i < words.length) {
    const word = words[i]
    const wrapper = wrappers.get(basename(word))
    if (wrapper) {
      i = skipWrapper(words, i, wrapper)
      continue
    }
    if (assignment.test(word)) {
      mark(word)
      i++
      continue
    }
    if (keywords.has(word)) {
      i++
      continue
    }
    break
  }
  // The refusal text drops leading shell keywords, but keeps `time` and other wrappers so the suggested rerun works.
  let displayStart = 0
  for (const word of words) {
    if (!keywords.has(word) || wrappers.has(basename(word))) break
    displayStart++
  }
  const display = words.slice(displayStart).join(' ')
  const rest = words.slice(i)
  let matched: string[] = []
  if (rest.length) {
    const first = basename(rest[0])
    let tail = rest.slice(1)
    if (first === 'sudo') {
      let options = 0
      for (const word of tail) {
        if (!sudoOptions.has(word)) break
        options++
      }
      tail = tail.slice(options)
    }
    matched = [first, ...tail]
  }
  return { display, words: matched, approved: isApproved }
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether `pattern` matches the normalized `command`: `*` matches any characters, also spaces; words otherwise
 * match whole, and a pattern that ends in ` *` also matches a command with no more words.
 */
export function matchesPattern(pattern: string, command: string): boolean {
  const trailing = pattern.endsWith(' *')
  const body = trailing ? pattern.slice(0, -2) : pattern
  const source = body.split('*').map(escapeRegExp).join('.*')
  return new RegExp(`^${source}${trailing ? '(?: .*)?' : ''}$`, 's').test(command)
}

/**
 * Whether `pattern` is equal to or broader than one of the `banned` patterns: its range covers every command of a banned
 * entry, such as `sudo *` for banned `sudo *` or `s* *` for banned `sudo *`.
 */
export function isBannedPattern(pattern: string, banned: readonly string[]): boolean {
  return banned.some((entry) => matchesPattern(pattern, entry))
}

/** The number of literal characters in a pattern: its length without the `*` wildcards. */
export function specificity(pattern: string): number {
  return pattern.replaceAll('*', '').length
}

const sourceRank: Record<RuleSource['kind'], number> = {
  project: 4,
  user: 3,
  extension: 2,
  'built-in': 1,
}

const strictness: Record<CliPermissionLevel, number> = { allow: 0, soft: 1, hard: 2 }

function stronger(candidate: Rule, current: Rule): boolean {
  const literal = specificity(candidate.pattern) - specificity(current.pattern)
  if (literal > 0) return true
  if (literal < 0) return false
  const rank = sourceRank[candidate.source.kind] - sourceRank[current.source.kind]
  if (rank > 0) return true
  if (rank < 0) return false
  return strictness[candidate.level] > strictness[current.level]
}

/**
 * The rule that applies to the normalized `command`: the most specific pattern wins, then the source order project,
 * user, extension, built-in, and then the stricter level.
 */
export function resolveCommand(command: string, rules: readonly Rule[]): Rule | undefined {
  let best: Rule | undefined
  for (const rule of rules) {
    if (!matchesPattern(rule.pattern, command)) continue
    if (!best || stronger(rule, best)) best = rule
  }
  return best
}

/** The settings layer that a saved permanent rule goes to. */
export type SettingSource = { kind: 'project' } | { kind: 'user' }

/** Whether a saved rule of `pattern` and `level` at `source` would be the rule that resolves `command`. */
export function savedRuleApplies(
  command: string,
  pattern: string,
  level: 'allow' | 'soft',
  source: SettingSource,
  rules: readonly Rule[],
): boolean {
  if (level !== 'allow' && level !== 'soft') return false
  const resolved = resolveCommand(command, [...rules, { pattern, level, source }])
  if (resolved === undefined || resolved.pattern !== pattern || resolved.level !== level)
    return false
  return resolved.source.kind === source.kind
}

const sourceNames: Record<Exclude<RuleSource['kind'], 'extension'>, string> = {
  project: 'project settings',
  user: 'user settings',
  'built-in': 'built-in rules',
}

/** How a refusal names the source of a rule. */
export function sourceText(source: RuleSource): string {
  return source.kind === 'extension' ? source.name : sourceNames[source.kind]
}
