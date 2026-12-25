import { ArrowLeftIcon, CheckIcon, ExternalLinkIcon, GitBranchIcon, InboxIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import {
  AllProvided,
  api,
  cn,
  defineWebExtension,
  events,
  formatTime,
  Header,
  PhonePaletteButton,
  Sidebar,
  useDocOf,
  useEvent,
  useNow,
  useUltimate,
  useViewport,
} from '@/sdk'
import { FeatureTag, useOverview, useStandingName } from '@ultimate/ext/conversations/ui.tsx'
import {
  Body,
  emptyMessages,
  MessageFiles,
  MessageImages,
  MessagesDoc,
  questionLine,
} from '@ultimate/ext/messages/ui.tsx'
import type { Message } from '@ultimate/ext/messages/refs.ts'
import { DismissAction, MessageQuestions } from '@ultimate/ext/questions/ui.tsx'
import { openDefaultConversation, useDefaultConversation } from '@ultimate/ext/subagents/ui.tsx'
import { amber, InboxSidebarLabel, ItemRow, KindTag, Waited } from './row.tsx'
import {
  alertsOnly,
  answeredToday,
  lead,
  oldestWait,
  previewUrl,
  questionsOnly,
  rows,
  rowSelection,
  tagOf,
  titleOf,
  viewRows,
} from './items.tsx'
import type { Row } from './items.tsx'
import { DismissAll, DismissItem, OpenItems } from './refs.ts'
import { showQuestions, wanted } from './show.ts'
import type { InboxView } from './show.ts'
import { ProvidedItems } from './ui.tsx'
import { AppBadge } from './badge.tsx'
import type { ProvidedItem } from './ui.tsx'

/** The console keeps the detail, and the rejection still reaches the page's handler, which shows the notice. */
const reported = (error: unknown) => {
  console.warn('Inbox action', error)
  throw error
}

const SURFACE = 'inbox'

/**
 * Every row the Inbox lists, oldest first: the open questions from the Messages log, the server's notices and failed
 * runs, and the rows other extensions provide.
 */
function useRows(provided: readonly ProvidedItem[]) {
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
  const items = useDocOf(1, OpenItems)?.items ?? []
  return { messages: log.messages, rows: rows(log.messages, items, provided) }
}

/** Who a row is about, as the sidebar draws a branch: its feature chip (or a standing agent's `@name`) and `#id`. */
function Asker({ id }: { id: number | string }) {
  const overview = useOverview()
  const agent = useStandingName(typeof id === 'number' ? id : 0)
  if (typeof id !== 'number') return <span className="font-mono text-[10.5px]">{id}</span>
  const feature = agent ? undefined : overview[id]?.feature
  return (
    <span className="flex min-w-0 items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground/70">
      {feature && <FeatureTag className="max-w-40 shrink" feature={feature} />}
      {agent && <span className="shrink-0 text-foreground/80">{agent}</span>}
      <span className="shrink-0">#{id}</span>
    </span>
  )
}

/** The row's origin: the branch that asked, the extension that reported a notice, or a provided row's conversation. */
function Origin({ row }: { row: Row }) {
  if (row.kind === 'notice')
    return (
      <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground/70">
        {row.item.extension}
      </span>
    )
  if (row.kind === 'provided')
    return row.item.conversation === undefined ? null : <Asker id={row.item.conversation} />
  return <Asker id={row.kind === 'failure' ? row.item.conversation : row.message.from} />
}

/** The line under the title: a question's first question, or the gist a provider gives its row. */
function gistOf(row: Row) {
  if (row.kind === 'question') return questionLine(row.message)
  return row.kind === 'provided' ? row.item.gist : undefined
}

function RowButton({
  row,
  now,
  selected,
  onSelect,
}: {
  row: Row
  now: number
  selected: boolean
  onSelect: () => void
}) {
  const asked = row.kind === 'question' ? (row.message.questions?.length ?? 0) : 0
  return (
    <ItemRow
      at={row.at}
      gist={gistOf(row)}
      messageId={row.kind === 'question' ? row.message.id : undefined}
      more={asked > 1 ? ` +${asked - 1}` : undefined}
      now={now}
      onSelect={onSelect}
      origin={<Origin row={row} />}
      rowKey={row.key}
      selected={selected}
      tag={tagOf(row)}
      title={titleOf(row)}
    />
  )
}

const Key = ({ children }: { children: string }) => (
  <Kbd className="h-4 min-w-4 rounded-[3px] px-1 font-mono text-[10px]">{children}</Kbd>
)

function List({
  rows: listed,
  counts,
  dismissible,
  onDismissAll,
  view,
  onView,
  now,
  selected,
  onSelect,
  phone,
}: {
  rows: readonly Row[]
  counts: { all: number; questions: number; alerts: number }
  /** How many rows of the shown tab **Dismiss all** closes: the server's items, the open questions, or both. */
  dismissible: number
  onDismissAll: () => void
  view: InboxView
  onView: (view: InboxView) => void
  now: number
  selected: string | undefined
  onSelect: (key: string) => void
  phone: boolean
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <span className="section-label">
          {view === 'questions' ? 'Questions' : view === 'alerts' ? 'Alerts' : 'Waiting on you'} ·{' '}
          <span className={amber}>{counts[view]}</span>
        </span>
        <span className="section-label">oldest first</span>
      </div>
      <div className="flex items-center gap-1 px-5 pb-2">
        {(['all', 'questions', 'alerts'] as const).map((each) => (
          <button
            aria-pressed={view === each}
            className={cn(
              'cursor-pointer rounded border border-border/70 px-1.5 font-mono text-[10px] leading-4 outline-none focus-visible:ring-1 focus-visible:ring-ring',
              view === each
                ? 'bg-accent/60 text-foreground'
                : 'text-muted-foreground hover:bg-accent/40',
            )}
            data-inbox-view={each}
            key={each}
            onClick={() => onView(each)}
            type="button"
          >
            {each === 'all' ? 'All' : each === 'questions' ? 'Questions' : 'Alerts'} ·{' '}
            {counts[each]}
          </button>
        ))}
      </div>
      {dismissible > 0 && (
        <div className="px-5 pb-2">
          <button
            className="cursor-pointer rounded border border-border/70 px-2 font-mono text-[10px] leading-5 text-muted-foreground outline-none hover:bg-accent/40 focus-visible:ring-1 focus-visible:ring-ring"
            data-inbox-dismiss-all
            onClick={onDismissAll}
            title="Close every row this list holds: every notice and failed run, and every open question"
            type="button"
          >
            Dismiss all
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4" data-inbox-list>
        {listed.map((row) => (
          <RowButton
            key={row.key}
            now={now}
            onSelect={() => onSelect(row.key)}
            row={row}
            selected={row.key === selected}
          />
        ))}
      </div>
      {!phone && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 px-5 py-2 font-mono text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Key>j</Key>
            <Key>k</Key> next
          </span>
          <span className="flex items-center gap-1">
            <Key>⇧D</Key> dismiss
          </span>
          <span className="flex items-center gap-1">
            <Key>⇧O</Key> open branch
          </span>
        </div>
      )}
    </div>
  )
}

/** Opens the asking conversation, at its message when there is one: messages scrolls to that card. */
function useOpenBranch() {
  const { showSurface, switchConversation } = useUltimate()
  return (conversation: number, message?: number) => {
    events.emit('messages:open', { conversation, ...(message === undefined ? {} : { message }) })
    showSurface('agent')
    switchConversation(conversation)
  }
}

function PaneHeader({ row, now }: { row: Row; now: number }) {
  return (
    <header className="flex min-w-0 flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
      <Origin row={row} />
      <span>·</span>
      <KindTag text={tagOf(row)} />
      <span className="ml-auto flex items-center gap-1">
        waited <Waited at={row.at} now={now} />
      </span>
    </header>
  )
}

const Title = ({ children }: { children: ReactNode }) => (
  <h2 className="mt-3 text-[17px] leading-7 font-semibold tracking-[-0.01em]">{children}</h2>
)

/** The rest of a text under its title, in the reading pane's prose rather than a message card's. */
const Prose = ({ text }: { text: string }) => (
  // Body's own card padding and 13px give way to the reading pane's prose.
  <div className="mt-1 [&>div]:px-0 [&>div]:py-0 [&>div]:text-[15px] [&>div]:leading-6">
    <Body text={text} />
  </div>
)

function Dismiss({ itemKey }: { itemKey: string }) {
  return (
    <Button
      className="mt-4"
      // An action failure no caller handles shows as a notice, from the page's own handler.
      onClick={() => void api.action(DismissItem, { key: itemKey }).catch(reported)}
      size="sm"
      variant="outline"
    >
      Dismiss
    </Button>
  )
}

/** The reading pane of an open question: its text, its images and files, a preview's link and the card that answers it. */
export function QuestionPane({
  row,
  now,
  phone,
}: {
  row: Extract<Row, { kind: 'question' }>
  now: number
  phone: boolean
}) {
  const { message } = row
  const openBranch = useOpenBranch()
  const { title, body } = lead(message.text)
  const preview = previewUrl(message.text)
  return (
    <>
      <PaneHeader now={now} row={row} />
      <Title>{title}</Title>
      {body && <Prose text={body} />}
      {message.images && typeof message.from === 'number' && (
        <div className="mt-4 overflow-hidden rounded-lg border border-border/70 bg-card/60 [&>div]:border-t-0">
          <MessageImages conversation={message.from} entry={message.images.entry} />
        </div>
      )}
      {message.files && message.files.length > 0 && (
        <div
          className="mt-4 overflow-hidden rounded-lg border border-border/70 bg-card/60"
          data-inbox-files=""
        >
          <MessageFiles files={message.files} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {preview && (
          <Button asChild size="sm" variant="outline">
            <a href={preview} rel="noreferrer" target="_blank">
              <ExternalLinkIcon className="size-3.5" />
              Open preview
            </a>
          </Button>
        )}
        {typeof message.from === 'number' && (
          <Button
            className="text-muted-foreground"
            onClick={() => openBranch(message.from as number, message.id)}
            size="sm"
            variant="ghost"
          >
            <GitBranchIcon className="size-3.5" />
            Open in branch #{message.from}
          </Button>
        )}
      </div>
      {/* The card takes the desktop keys here, whatever conversation is shown behind the Inbox; keyed by message so a
          new item starts with a fresh draft. */}
      <div className="mt-6 overflow-hidden rounded-lg border border-border/70 bg-card/60">
        <MessageQuestions key={message.id} keys={!phone} message={message} />
      </div>
    </>
  )
}

/** The reading pane of a server item: a notice's text, or a failed run's error, with Dismiss. */
function ServerPane({
  row,
  now,
}: {
  row: Extract<Row, { kind: 'notice' | 'failure' }>
  now: number
}) {
  const openBranch = useOpenBranch()
  const { title, body } = lead(row.item.text)
  return (
    <>
      <PaneHeader now={now} row={row} />
      <Title>{title}</Title>
      {row.kind === 'notice' ? (
        body && <Prose text={body} />
      ) : (
        <p className="mt-2 text-[15px] leading-6 text-destructive">{row.item.error}</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Dismiss itemKey={row.item.key} />
        {row.kind === 'failure' && (
          <Button
            className="text-muted-foreground"
            onClick={() => openBranch(row.item.conversation)}
            size="sm"
            variant="ghost"
          >
            <GitBranchIcon className="size-3.5" />
            Open in branch #{row.item.conversation}
          </Button>
        )}
      </div>
    </>
  )
}

/** The reading pane of a row another extension provides: its title, its gist and its own pane, which owns its buttons. */
function ProvidedPane({ item, now }: { item: ProvidedItem; now: number }) {
  return (
    <>
      <PaneHeader
        now={now}
        row={{ kind: 'provided', key: `provided:${item.key}`, at: item.at, item }}
      />
      <Title>{item.title}</Title>
      {item.gist && <p className="mt-1 text-[15px] leading-6 text-muted-foreground">{item.gist}</p>}
      <div className="mt-4">{item.pane}</div>
    </>
  )
}

function Reading({
  row,
  now,
  phone,
  onBack,
}: {
  row: Row
  now: number
  phone: boolean
  onBack: () => void
}) {
  const pane =
    row.kind === 'question' ? (
      <QuestionPane now={now} phone={phone} row={row} />
    ) : row.kind === 'provided' ? (
      <ProvidedPane item={row.item} now={now} />
    ) : (
      <ServerPane now={now} row={row} />
    )
  if (phone)
    return (
      <div className="flex min-h-0 flex-1 flex-col" data-inbox-item={row.key}>
        <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border/70 px-2">
          <Button aria-label="Back to the Inbox" onClick={onBack} size="icon" variant="ghost">
            <ArrowLeftIcon className="size-4" />
          </Button>
          <span className="section-label">Inbox</span>
          <PhonePaletteButton className="ml-auto" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {pane}
        </div>
      </div>
    )
  return (
    <div className="min-h-0 flex-1 overflow-y-auto" data-inbox-item={row.key}>
      <div className="mx-auto w-full max-w-[44rem] px-8 pt-8 pb-12">{pane}</div>
    </div>
  )
}

function Zero({ messages, now }: { messages: readonly Message[]; now: number }) {
  const actions = useUltimate()
  const { address, label } = useDefaultConversation()
  const today = answeredToday(messages, now)
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto" data-inbox-zero>
      <div className="m-auto flex w-full max-w-md flex-col items-center px-6 py-12 text-center">
        <span className="flex size-10 items-center justify-center rounded-full bg-muted/60">
          <CheckIcon className="size-5 text-muted-foreground" />
        </span>
        <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.01em]">Nothing waits on you</h2>
        <p className="mt-1 text-[14px] text-muted-foreground">Every branch has what it needs.</p>
        {address !== undefined && (
          <Button
            className="mt-6"
            // oxlint-disable-next-line typescript/no-floating-promises -- an uncaught action failure becomes a notice.
            onClick={() => void openDefaultConversation(actions)}
          >
            Back to {label}
          </Button>
        )}
        {today.length > 0 && (
          <div className="mt-10 w-full text-left">
            <div className="section-label px-1 pb-2">Answered today · {today.length}</div>
            {today.map(({ message, at }) => (
              <div className="flex min-w-0 items-center gap-2 px-1 py-1.5" key={message.id}>
                <CheckIcon className="size-3 shrink-0 text-muted-foreground/70" />
                <span className="max-w-44 shrink-0">
                  <Asker id={message.from} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
                  {lead(message.text).title}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground/70">
                  {formatTime(at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function InboxSurface({ provided }: { provided: readonly ProvidedItem[] }) {
  const phone = useViewport() === 'phone'
  const now = useNow(60_000)
  const openBranch = useOpenBranch()
  const { messages, rows: all } = useRows(provided)
  const [view, setView] = useState<InboxView>(() => wanted.view ?? 'all')
  // What the user picked, and where it stood: when it leaves (answered, dismissed), the one now at that place shows.
  const [picked, setPicked] = useState<string | null>(() => wanted.row ?? null)
  const [index, setIndex] = useState(0)
  // A link's row that the log has not delivered yet: the selection must wait for it, not take the first row.
  const [pending, setPending] = useState<string | undefined>(() => wanted.row)
  // On a phone the list comes first; a row opens full screen only once tapped or linked.
  const [open, setOpen] = useState(() => wanted.row !== undefined)
  useEffect(() => {
    wanted.row = undefined
    wanted.view = undefined
  }, [])
  const listed = viewRows(all, view)
  const selected = rowSelection(listed, picked, index)
  const at = listed.findIndex((row) => row.key === selected)
  const row = listed[at]
  // Hold on to the row shown, also one that took a dismissed row's place, so a later change elsewhere in the list does
  // not move the selection (and drop a half-answered card).
  useEffect(() => {
    if (pending !== undefined) {
      if (listed.some((each) => each.key === pending)) setPending(undefined)
      return
    }
    if (at >= 0) setIndex(at)
    if (selected !== undefined && selected !== picked) setPicked(selected)
  }, [at, selected, picked, pending, listed])
  const select = (key: string) => {
    setPicked(key)
    setOpen(true)
  }
  /** **Dismiss all** closes the rows of the shown tab: the server's items at once, and every open question one by one. */
  const dismissList = (shown: InboxView) => {
    const alerts = listed.filter((each) => each.kind === 'notice' || each.kind === 'failure')
    if (shown !== 'questions' && alerts.length)
      void api
        .action(DismissAll, {
          keys: alerts.flatMap((each) =>
            each.kind === 'notice' || each.kind === 'failure' ? [each.item.key] : [],
          ),
        })
        .catch(reported)
    if (shown === 'alerts') return
    for (const each of listed)
      if (each.kind === 'question')
        void api.action(DismissAction, { messageId: each.message.id }).catch(reported)
  }
  useEvent('inbox:show', (message) => {
    wanted.row = undefined
    setView((shown) => (shown === 'alerts' ? 'all' : shown))
    select(`question:${message as number}`)
  })
  useEvent('inbox:view', (value) => setView(value as InboxView))

  // j/k move the selection, ⇧D dismisses a notice or a failed run, ⇧O opens its branch; the answer card keeps 1–9,
  // letters and Enter.
  const keys = useRef({ listed, at, row, openBranch })
  keys.current = { listed, at, row, openBranch }
  useEffect(() => {
    if (phone) return undefined
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest('input, textarea, select, [contenteditable="true"]') ||
        // A dialog, menu or popover (the palette, a picker) owns the keys while it is open.
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
        )
      )
        return
      const current = keys.current
      if (event.key === 'D' && current.row) {
        // A question keeps its own card and a provided row its own buttons: only a server item is dismissed here.
        if (current.row.kind !== 'notice' && current.row.kind !== 'failure') return
        event.preventDefault()
        void api.action(DismissItem, { key: current.row.item.key }).catch(reported)
      } else if (event.key === 'O' && current.row) {
        const conversation =
          current.row.kind === 'question'
            ? current.row.message.from
            : current.row.kind === 'failure'
              ? current.row.item.conversation
              : current.row.kind === 'provided'
                ? current.row.item.conversation
                : undefined
        if (typeof conversation !== 'number') return
        event.preventDefault()
        current.openBranch(
          conversation,
          current.row.kind === 'question' ? current.row.message.id : undefined,
        )
      } else if ((event.key === 'j' || event.key === 'k') && current.listed.length) {
        event.preventDefault()
        const step = event.key === 'j' ? 1 : -1
        const next = Math.max(0, Math.min(current.listed.length - 1, current.at + step))
        setPicked(current.listed[next].key)
      }
    }
    // Capture: a choice letter j or k on the card stays j/k here, the Inbox's own navigation.
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [phone])

  const counts = {
    all: all.length,
    questions: questionsOnly(all).length,
    alerts: alertsOnly(all).length,
  }
  const title = (
    <span className="flex shrink-0 items-center gap-2 text-[13px] font-medium">
      <InboxIcon className="size-4 text-muted-foreground" />
      Inbox
      {counts[view] > 0 && (
        <span className={cn('font-mono text-[11px]', amber)}>{counts[view]}</span>
      )}
    </span>
  )
  // Keyed by row: each item starts fresh, its images included.
  const reading = row && (
    <Reading key={row.key} now={now} onBack={() => setOpen(false)} phone={phone} row={row} />
  )
  const list = (
    <List
      counts={counts}
      dismissible={listed.filter((each) => each.kind !== 'provided').length}
      onDismissAll={() => dismissList(view)}
      now={now}
      onSelect={select}
      onView={setView}
      phone={phone}
      rows={listed}
      selected={selected}
      view={view}
    />
  )
  return (
    <div className="flex min-h-0 flex-1">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        {!(phone && open && row) && <Header>{title}</Header>}
        {!all.length ? (
          <Zero messages={messages} now={now} />
        ) : phone ? (
          open && row ? (
            reading
          ) : (
            list
          )
        ) : (
          <div className="flex min-h-0 flex-1">
            <div className="flex w-[24rem] shrink-0 flex-col border-r border-border/70">{list}</div>
            {reading}
          </div>
        )}
      </main>
    </div>
  )
}

/** Rows another extension provides are gathered first: the list, the counts and the reading pane are one list. */
function Inbox() {
  return (
    <AllProvided input={null} point={ProvidedItems}>
      {(isolated) => <InboxSurface provided={isolated.flat()} />}
    </AllProvided>
  )
}

/** Shows the Inbox at `message`: a mounted Inbox selects it, else the one about to mount starts there. */
function show(message: number | undefined, showSurface: (id: string) => void) {
  if (message !== undefined) {
    wanted.row = `question:${message}`
    events.emit('inbox:show', message)
  }
  showSurface(SURFACE)
}

/**
 * `?inbox=<message>` on load, and the `inbox:open {message}` event at runtime (a push's tap), open the Inbox at that
 * item; the parameter then leaves the address, so a reload does not jump again.
 */
function InboxLink() {
  const { showSurface } = useUltimate()
  useEvent('inbox:open', (value) => show((value as { message?: number }).message, showSurface))
  useEffect(() => {
    const url = new URL(location.href)
    if (!url.searchParams.has('inbox')) return
    const message = Number(url.searchParams.get('inbox'))
    url.searchParams.delete('inbox')
    history.replaceState(history.state, '', url)
    show(Number.isSafeInteger(message) && message > 0 ? message : undefined, showSurface)
  }, [showSurface])
  return null
}

/**
 * The sidebar row under @ultimate's counts every open row: the questions, the notices, the failed runs and every
 * provided one.
 */
function InboxSidebarRow({ provided }: { provided: readonly ProvidedItem[] }) {
  const actions = useUltimate()
  const now = useNow(60_000)
  const { rows: all } = useRows(provided)
  return (
    <InboxSidebarLabel
      active={actions.surface === SURFACE}
      count={all.length}
      now={now}
      oldest={oldestWait(all)}
      onClick={() => actions.showSurface(SURFACE)}
    />
  )
}

/** The Inbox row of the sidebar header, under @ultimate's row. */
export function InboxRow() {
  return (
    <div className="-mt-px mb-1 border-b border-border/60 pb-1" data-inbox-row>
      <AllProvided input={null} point={ProvidedItems}>
        {(isolated) => <InboxSidebarRow provided={isolated.flat()} />}
      </AllProvided>
    </div>
  )
}

export default defineWebExtension({
  slots: {
    overlay: [InboxLink, AppBadge],
    'sidebar.header': [{ id: 'inbox.row', component: InboxRow }],
  },
  surfaces: [
    {
      id: SURFACE,
      title: 'Inbox',
      icon: InboxIcon,
      description: 'Everything that waits on you, oldest first, answered in place',
      order: 10,
      component: Inbox,
    },
  ],
  commands: [
    { id: 'inbox.open', title: 'Open Inbox', run: (context) => context.showSurface(SURFACE) },
    {
      id: 'inbox.questions',
      title: 'Show open questions',
      run: (context) => showQuestions(context.showSurface),
    },
  ],
})
