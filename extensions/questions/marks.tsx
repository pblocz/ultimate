import type { ReactNode } from 'react'

/** A piece of an option's text: its words, and whether they are strong or a code span. */
export type InlinePart =
  | { text: string }
  | { text: string; strong: true }
  | { text: string; code: true }

/** A link's Markdown becomes its text: a click on an option picks it, so it cannot open anything. */
const linked = (text: string) =>
  text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')

/**
 * An option's label or detail in its inline marks: a code span and strong text; a link reads as its text. An option is
 * a button, which holds only phrasing content, so a paragraph or a list in it does not render as one.
 */
export function inlineMarks(text: string): InlinePart[] {
  const written = linked(text)
  const parts: InlinePart[] = []
  let last = 0
  for (const match of written.matchAll(/`+([^`]+)`+|\*\*([^*]+)\*\*|__([^_]+)__/g)) {
    if (match.index > last) parts.push({ text: written.slice(last, match.index) })
    const [whole, code, bold, deep] = match
    const words = code ?? bold ?? deep ?? ''
    parts.push(code !== undefined ? { text: words, code: true } : { text: words, strong: true })
    last = match.index + whole.length
  }
  if (last < written.length) parts.push({ text: written.slice(last) })
  return parts
}

/** An option's label or detail, with the inline marks it writes: a code element, strong text, and plain words. */
export function InlineMarks({ text }: { text: string }) {
  return inlineMarks(text).map((part, index): ReactNode => {
    if ('code' in part)
      return (
        // oxlint-disable-next-line react/no-array-index-key -- Marks follow each other in the same text.
        <code key={index} className="rounded-sm bg-muted px-1 py-px font-mono text-[0.86em]">
          {part.text}
        </code>
      )
    if ('strong' in part)
      return (
        // oxlint-disable-next-line react/no-array-index-key -- Marks follow each other in the same text.
        <strong key={index} className="font-semibold">
          {part.text}
        </strong>
      )
    return (
      // oxlint-disable-next-line react/no-array-index-key -- Marks follow each other in the same text.
      <span key={index}>{part.text}</span>
    )
  })
}
