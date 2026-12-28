/** A sleep of this many seconds or more is a wait the bash tool refuses. */
export const LONG_SLEEP_SECONDS = 25

/** Words after which the next word is again a command, such as `do sleep 60`; a `NAME=value` word does too (also when quoted: that command fails anyway, so refusing it is harmless). */
const keywords = new Set(['do', 'then', 'else', 'elif', 'if', 'while', 'until', '!', '{', 'time'])
const unit = { s: 1, m: 60, h: 3600, d: 86400 }

/** A word, or `null` for an operator. */
type Token = { word: string; quoted: boolean } | null

/**
 * Split a command into words and operators, the way Bash reads it: quotes join into one word, a `#` comment and a
 * heredoc body are dropped, and `;`, `&`, `|`, `(`, `)`, a backtick and a newline end a command. It does not expand anything.
 */
function tokens(command: string): Token[] {
  const out: Token[] = []
  const heredocs: { delimiter: string; tabs: boolean }[] = []
  let word: string | undefined
  let quoted = false
  let expectDelimiter: { tabs: boolean } | undefined
  /** End the word being read, if any. */
  const finish = () => {
    if (word === undefined) return
    if (expectDelimiter) heredocs.push({ delimiter: word, tabs: expectDelimiter.tabs })
    expectDelimiter = undefined
    out.push({ word, quoted })
    word = undefined
    quoted = false
  }
  const operator = () => {
    finish()
    out.push(null)
  }
  for (let i = 0; i < command.length; i++) {
    const char = command[i]
    if (char === '\\') {
      if (command[i + 1] === '\n') i++
      else {
        word = (word ?? '') + (command[i + 1] ?? '')
        quoted = true
        i++
      }
    } else if (char === "'") {
      const close = command.indexOf("'", i + 1)
      word = (word ?? '') + command.slice(i + 1, close < 0 ? undefined : close)
      quoted = true
      i = close < 0 ? command.length : close
    } else if (char === '"') {
      word ??= ''
      quoted = true
      for (i++; i < command.length && command[i] !== '"'; i++) {
        if (command[i] === '\\' && i + 1 < command.length) i++
        word += command[i]
      }
    } else if (char === '#' && word === undefined) {
      while (i < command.length && command[i] !== '\n') i++
      i--
    } else if (char === '\n') {
      operator()
      // A heredoc body runs to a line that holds only its delimiter.
      for (const { delimiter, tabs } of heredocs.splice(0)) {
        for (i++; i < command.length;) {
          const next = command.indexOf('\n', i)
          const line = command.slice(i, next < 0 ? undefined : next)
          i = next < 0 ? command.length : next + 1
          if ((tabs ? line.replace(/^\t+/, '') : line) === delimiter) break
        }
        i--
      }
    } else if (/\s/.test(char)) {
      finish()
    } else if (command.startsWith('<<<', i)) {
      // A here-string has no delimiter and no body.
      finish()
      i += 2
    } else if (command.startsWith('<<', i)) {
      finish()
      const tabs = command[i + 2] === '-'
      i += tabs ? 2 : 1
      expectDelimiter = { tabs }
    } else if (';&|()`'.includes(char)) {
      operator()
    } else word = (word ?? '') + char
  }
  finish()
  return out
}

/** The word lists of each simple command in `command`, in order; an operator ends a simple command. */
export function simpleCommands(command: string): string[][] {
  const commands: string[][] = []
  let words: string[] = []
  for (const token of tokens(command)) {
    if (token === null) {
      if (words.length) commands.push(words)
      words = []
    } else words.push(token.word)
  }
  if (words.length) commands.push(words)
  return commands
}

/** The seconds one `sleep` argument names; `undefined` when it is not a plain duration, such as `$wait`. */
function seconds(argument: string) {
  if (argument === 'infinity' || argument === 'inf') return Infinity
  const match = /^(\d+\.?\d*|\.\d+)([smhd]?)$/.exec(argument)
  return match ? Number(match[1]) * unit[(match[2] || 's') as keyof typeof unit] : undefined
}

/**
 * The first `sleep` in a command position that waits `LONG_SLEEP_SECONDS` or more, as written (`sleep 4m`), or
 * `undefined`. A `sleep` in quotes, a heredoc, a comment or an argument (`rg "sleep 30"`) is no command and does not count.
 */
export function longSleep(command: string) {
  let atCommand = true
  const list = tokens(command)
  for (let i = 0; i < list.length; i++) {
    const token = list[i]
    if (token === null) atCommand = true
    else if (!atCommand) continue
    else if ((!token.quoted && keywords.has(token.word)) || /^\w+=/.test(token.word)) continue
    else {
      atCommand = false
      if (token.word !== 'sleep') continue
      const args: string[] = []
      for (let next = list[i + 1]; next; next = list[i + 1]) {
        args.push(next.word)
        i++
      }
      const total = args.reduce((sum, arg) => sum + (seconds(arg) ?? 0), 0)
      if (total >= LONG_SLEEP_SECONDS) return `sleep ${args.join(' ')}`
    }
  }
  return undefined
}
