/**
 * The text forms of a question and its answer, which the messages extension owns: a text read on one line for an Inbox
 * row, a push, a notice or a spoken line, and a card's answer reply read back one question at a time. Both are pure,
 * so the browser reaches them through `ui.tsx` and server code through `MessagesApi.oneLine`.
 */

/** A line that is only marks: a horizontal rule, a table's delimiter row, an HTML comment. */
const bare = /^\s{0,3}(?:([-*_])(?:\s*\1){2,}|<!--.*-->|\|?[\s:|-]*-[\s:|-]*\|?)\s*$/

/** A line with its block mark removed: a heading, a quote, or a list item. */
const block = (line: string) =>
  line
    .replace(/^\s{0,3}#{1,6}\s+/, '')
    .replace(/^\s{0,3}(?:>\s?)+/, '')
    .replace(/^\s{0,3}(?:[-*+]|\d{1,9}[.)])\s+/, '')

/** Stands in for a piece held aside while the other marks go: a character no text carries. */
const held = '\uE000'

/**
 * The words of a Markdown text on one line: the marks drop, a link reads as its text, headings lose their `#`, a list
 * item loses its mark, and the blocks join with one space.
 */
export function plainText(markdown: string): string {
  const lines: string[] = []
  let fenced = false
  for (const line of markdown.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      fenced = !fenced
      continue
    }
    if (!fenced && bare.test(line)) continue
    const text = fenced ? line : block(line)
    if (text.trim()) lines.push(text)
  }
  // An escape and a code span hold their own marks: the inline pass must not read them. A private-use character
  // stands in for each, and no control character is written into the text.
  const kept: string[] = []
  const hold = (value: string) => `${held}${kept.push(value) - 1}${held}`
  const inline = lines
    .join(' ')
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, (_, mark: string) => hold(mark))
    .replace(/`+([^`]+)`+/g, (_, code: string) => hold(code.trim()))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/<((?:https?|mailto):[^>]+)>/g, '$1')
    .replace(/(\*\*\*|___)(.+?)\1/g, '$2')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/(?<![\w*])\*([^\s*][^*]*?)\*(?![\w*])/g, '$1')
    .replace(/(?<![\w_])_([^\s_][^_]*?)_(?![\w_])/g, '$1')
  return inline
    .replace(
      new RegExp(`${held}(\\d+)${held}`, 'g'),
      (_, index: string) => kept[Number(index)] ?? '',
    )
    .replace(/\s+/g, ' ')
    .trim()
}

/** A question as a reply names it: its number and text. */
export type Asked = { ref?: string; text: string }

/** A message's question on one line, without its marks: the first question it asks, and none when it asks none. */
export const questionLine = (message: { questions?: { text: string }[] }) =>
  message.questions?.length ? plainText(message.questions[0].text) : undefined

/** What a reply says to one question: the option keys it names (`a`, `a,c`, empty for typed text) and the words. */
export type ReplyPart = { keys: string; answer: string }

/** A reply as the questions read it: a part per question by its place in `questions`, where it has one, and the note. */
export type Reply = { parts: (ReplyPart | undefined)[]; note?: string }

/** The number at the start of a line, the option keys after it, and the dot or colon that ends the mark. */
type Marker = { at: RegExp; keys: number }

/** A line that starts an answer of any number: where one answer's words end, the next can begin. */
const anyAnswer = /^\d+(?![0-9])[a-z,]*[.:](?:\s|$)/

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** How a line starts when it answers `question`: its `ref` and keys, or its own topic when the message numbered it not. */
function marker(question: Asked): Marker {
  if (question.ref !== undefined)
    return {
      at: new RegExp(`^${escape(question.ref)}(?![0-9])([a-z,]*)[.:](?:\\s|$)`),
      keys: 1,
    }
  return { at: new RegExp(`^${escape(plainText(question.text))}:(?:\\s|$)`), keys: -1 }
}

/** The words of a line after the mark that names its question. */
function words(question: Asked, line: string) {
  const match = marker(question).at.exec(line)
  return match ? line.slice(match[0].length).trim() : line.trim()
}

/**
 * A card's answer reply as `questions` read it: a line per answer, named by the message's own number (`1a. Fast path`
 * for an option, `2a,c. lint` for several, `3: tomorrow` for typed text or a rating), or by the question itself when
 * the message numbered nothing. A `Note:` line ends the reply, and a typed answer may run over more than one line.
 * Reading by the number keeps a question's own text out of the parse, so a blank line, a colon or a list in it cannot
 * split the answer.
 */
export function replyOf(questions: readonly Asked[], reply: string): Reply {
  const lines = reply.split('\n')
  const noteAt = lines.findIndex((line) => /^Note:(?:\s|$)/.test(line))
  const end = noteAt >= 0 ? noteAt : lines.length
  const startLines = questions.map((question) =>
    lines.findIndex((line, index) => index < end && marker(question).at.test(line)),
  )
  const bounds = [
    ...new Set([
      ...startLines.filter((at) => at >= 0),
      ...lines.flatMap((line, index) => (index < end && anyAnswer.test(line) ? [index] : [])),
    ]),
  ].toSorted((left, right) => left - right)
  const parts = questions.map((question, index) => {
    const at = startLines[index]
    if (at === undefined || at < 0) return undefined
    const next = bounds.find((other) => other > at) ?? end
    const rest = lines
      .slice(at + 1, next)
      .join('\n')
      .trim()
    const answer = [words(question, lines[at]), rest].filter(Boolean).join('\n')
    const found = marker(question)
    const keys = found.keys < 0 ? '' : (found.at.exec(lines[at])?.[found.keys] ?? '')
    return { keys, answer }
  })
  const note =
    noteAt >= 0
      ? lines
          .slice(noteAt)
          .join('\n')
          .replace(/^Note:\s?/, '')
          .trim()
      : ''
  return { parts, ...(note ? { note } : {}) }
}
