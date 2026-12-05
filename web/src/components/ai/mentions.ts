/**
 * `#157029` and `#157029/158003` in running text: a conversation, and an entry in it. Never part of a word, a path, a
 * URL fragment or an HTML entity; ids under three digits stay text, since `#1 priority` or `#12` is usually not a
 * conversation.
 */
export const mentionPattern = /(?<![\w/#&])#(\d{3,})(?:\/(\d+))?(?![\w/])/g

/**
 * The shape of a task ID: a short lettered prefix, a hyphen and a number, with dots for a subtask. The prefix and the
 * number belong to the project's ledger, which alone knows which IDs exist, so the core only makes the link or names the
 * code, and an extension decides.
 */
const taskIdSource = '[A-Za-z][A-Za-z0-9]{0,9}-\\d+(?:\\.\\d+)*'

/**
 * `ULT-15` and `ULT-2.1` in running text: never part of a word, a path or another ID. An ID the ledger lacks stays its
 * text.
 */
export const taskMentionPattern = new RegExp(`(?<![\\w/#&.-])(${taskIdSource})(?![\\w/-])`, 'g')

/** The whole text as a task ID, or undefined: an inline code span a person wrote for a task shows the same chip. */
export function taskIdOf(text: string) {
  return new RegExp(`^(${taskIdSource})$`).exec(text)?.[1]
}

/**
 * The link a mention becomes in Markdown; the conversations extension's `link` renderer turns it into a chip. A bare
 * fragment, since Streamdown's hardening blocks other relative links, and no other link renderer reads one.
 */
export const mentionHref = (conversation: string, entry?: string) =>
  `#conversation-${conversation}${entry ? `-${entry}` : ''}`

/** The link a task ID becomes in Markdown; the ledger's own extension decides what it becomes. */
export const taskMentionHref = (id: string) => `#task-${id}`

/** A mention link's conversation and entry, or undefined for any other href. */
export function parseMention(href: string) {
  const match = /^#conversation-(\d+)(?:-(\d+))?$/.exec(href)
  return match
    ? { conversation: Number(match[1]), entry: match[2] ? Number(match[2]) : undefined }
    : undefined
}

/** A task mention link's ID as written, or undefined for any other href. */
export function parseTaskMention(href: string) {
  return /^#task-([A-Za-z][A-Za-z0-9]{0,9}-\d+(?:\.\d+)*)$/.exec(href)?.[1]
}

/** A mention in running text: the link it becomes and the text it replaces. */
export type Mention = { href: string; text: string }

/** Splits text into strings and mentions, in order. */
export function splitMentions(text: string) {
  const found: { at: number; mention: Mention }[] = []
  for (const match of text.matchAll(mentionPattern)) {
    found.push({
      at: match.index ?? 0,
      mention: { href: mentionHref(match[1], match[2]), text: match[0] },
    })
  }
  for (const match of text.matchAll(taskMentionPattern)) {
    found.push({
      at: match.index ?? 0,
      mention: { href: taskMentionHref(match[1]), text: match[0] },
    })
  }
  found.sort((left, right) => left.at - right.at)
  const parts: (string | Mention)[] = []
  let last = 0
  for (const { at, mention } of found) {
    if (at < last) continue
    if (at > last) parts.push(text.slice(last, at))
    parts.push(mention)
    last = at + mention.text.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

type Node = { type: string; value?: string; children?: Node[]; url?: string }

/**
 * Remark plugin: mentions in text become links to `mentionHref` or `taskMentionHref`. Code, inline code and existing
 * links keep their text, since only plain `text` nodes outside links are rewritten.
 */
export function remarkMentions() {
  const visit = (node: Node) => {
    if (!node.children || node.type === 'link' || node.type === 'linkReference') return
    node.children = node.children.flatMap((child) => {
      if (child.type !== 'text' || !child.value?.match(/[#-]/)) {
        visit(child)
        return [child]
      }
      return splitMentions(child.value).map((part) =>
        typeof part === 'string'
          ? { type: 'text', value: part }
          : {
              type: 'link',
              url: part.href,
              children: [{ type: 'text', value: part.text }],
            },
      )
    })
  }
  return visit
}
