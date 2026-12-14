/** What the Inbox lists and how its selection moves: pure, over the Messages log, the server items and provided rows. */
import { waiting } from '@ultimate/ext/questions/ui.tsx'
import type { Message } from '@ultimate/ext/messages/refs.ts'
import type { InboxItem, NoticeItem } from './refs.ts'
import type { ProvidedItem } from './ui.tsx'

/** Every message that waits on the user, oldest first: the Inbox's question rows. */
export const inboxItems = (messages: readonly Message[]) => waiting(messages).toReversed()

/** What an installed app's icon takes: the browser's Badging API, which a browser without it does not have. */
export type AppBadge = Partial<Pick<Navigator, 'setAppBadge' | 'clearAppBadge'>>

/** A browser's Badging API: its two methods arrive together, so one of them stands for both. */
function badging(badge: AppBadge): badge is Required<AppBadge> {
  return 'setAppBadge' in badge && 'clearAppBadge' in badge
}

/**
 * Shows the Inbox's count on the installed app's icon: the number while items wait, cleared at zero. Nothing happens
 * before the messages arrive (`undefined`), so a page load does not blank a count another window set, and nothing
 * happens in a browser without the Badging API.
 */
export function showOnAppIcon(messages: readonly Message[] | undefined, badge: AppBadge) {
  if (messages === undefined || !badging(badge)) return
  const count = inboxItems(messages).length
  const shown = count > 0 ? badge.setAppBadge(count) : badge.clearAppBadge()
  // The icon is a hint: a browser that denies the badge (iOS before notifications are allowed) needs no notice.
  shown.catch((error: unknown) => console.warn('App icon badge', error))
}

/** One row of the Inbox list, oldest first: a question, a notice, a failed run or a row another extension provides. */
export type Row =
  | { kind: 'question'; key: string; at: number; message: Message }
  | { kind: 'notice'; key: string; at: number; item: NoticeItem }
  | { kind: 'failure'; key: string; at: number; item: Extract<InboxItem, { kind: 'failure' }> }
  | { kind: 'provided'; key: string; at: number; item: ProvidedItem }

/** The row of a question, named apart from the server items: a notice's id and a message's id can be equal. */
export const questionRow = (message: Message): Row => ({
  kind: 'question',
  key: `question:${message.id}`,
  at: message.at,
  message,
})

/** Every row the Inbox lists, oldest first: the open questions, the server items and every provided row. */
export function rows(
  messages: readonly Message[],
  items: readonly InboxItem[] = [],
  provided: readonly ProvidedItem[] = [],
): Row[] {
  return [
    ...inboxItems(messages).map(questionRow),
    ...items.map((item): Row =>
      item.kind === 'notice'
        ? { kind: 'notice', key: item.key, at: item.at, item }
        : { kind: 'failure', key: item.key, at: item.at, item },
    ),
    ...provided.map(
      (item): Row => ({ kind: 'provided', key: `provided:${item.key}`, at: item.at, item }),
    ),
  ].toSorted((a, b) => a.at - b.at)
}

/** The `Questions` tab: what the palette command "Show open questions" opens. */
export const questionsOnly = (all: readonly Row[]) => all.filter((row) => row.kind === 'question')

/** The `Alerts` tab: the server's notices and failed runs, the rows **Dismiss all** closes in one go. */
export const alertsOnly = (all: readonly Row[]) =>
  all.filter((row) => row.kind === 'notice' || row.kind === 'failure')

/** The rows a tab lists: all of them, the questions, or the alerts. */
export const viewRows = (all: readonly Row[], view: 'all' | 'questions' | 'alerts') =>
  view === 'questions' ? questionsOnly(all) : view === 'alerts' ? alertsOnly(all) : all

/**
 * The item to show: `selected` while it still waits, else the one that took its place (`index`, where it was), so
 * answering an item moves on to the next oldest; the newest when it was the last. None on an empty Inbox.
 */
export function selection(
  items: readonly { id: number }[],
  selected: number | null,
  index: number,
) {
  return at(items, selected, index, (item) => item.id)
}

/** The row to show, by key, with the rules of `selection`. */
export function rowSelection(listed: readonly Row[], selected: string | null, index: number) {
  return at(listed, selected, index, (row) => row.key)
}

function at<I, K>(items: readonly I[], selected: K | null, index: number, key: (item: I) => K) {
  if (selected !== null && items.some((item) => key(item) === selected)) return selected
  const item = items[Math.min(Math.max(index, 0), items.length - 1)]
  return item === undefined ? undefined : key(item)
}

/** The oldest row's wait, for the sidebar row: none while nothing waits. */
export const oldestWait = (all: readonly Row[]) => all[0]?.at

/** A local preview the text links to (`http://127.0.0.1:…` or `localhost`), which makes the item a preview. */
export const previewUrl = (text: string) =>
  /https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/[^\s)<>\]`*]*)?/.exec(text)?.[0]

/**
 * A message split into its title and the rest: a bold lead (`**Title** …`) or else its first line, without Markdown
 * marks; the body keeps what follows, so the reading pane does not say the title twice.
 */
export function lead(text: string) {
  const trimmed = text.trimStart()
  const bold = /^\*\*(.+?)\*\*[:.]?\s*/.exec(trimmed)
  if (bold) return { title: bold[1].trim(), body: trimmed.slice(bold[0].length) }
  const [first = '', ...rest] = trimmed.split('\n')
  return {
    title: first
      .replace(/^[#>\-*\s]+/, '')
      .replace(/[*_`]/g, '')
      .trim(),
    body: rest.join('\n').trim(),
  }
}

/** The user's questions settled today (answered or dismissed), newest first, with when they replied. */
export function answeredToday(messages: readonly Message[], now: number) {
  const midnight = new Date(now).setHours(0, 0, 0, 0)
  return messages
    .filter((m) => m.to === 'user' && (m.state === 'answered' || m.state === 'dismissed'))
    .flatMap((m) => {
      const reply = messages.find((r) => r.from === 'user' && r.re === m.id)
      return reply && reply.at >= midnight ? [{ message: m, at: reply.at }] : []
    })
    .toSorted((a, b) => b.at - a.at)
}

/** What the row is: `question` (or `preview`), `notice`, `failure`, or the tag its provider gives it. */
export function tagOf(row: Row) {
  if (row.kind === 'provided') return row.item.tag
  if (row.kind === 'question') return previewUrl(row.message.text) ? 'preview' : 'question'
  return row.kind
}

/** What the row says in one line: a question's title, a notice's first line or branch, a provided title. */
export function titleOf(row: Row) {
  if (row.kind === 'question') return lead(row.message.text).title
  if (row.kind === 'provided') return row.item.title
  return lead(row.item.text).title
}
