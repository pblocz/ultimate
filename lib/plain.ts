/**
 * Markdown read as one line of plain text: a text read on one line for an input strip, an Inbox row, a push, a notice
 * or a spoken line. Pure, so browser and server code share it.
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
