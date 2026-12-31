import type { EntryRecord } from '@earendil-works/pi-durable'
import { MessagesSquareIcon, XIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  api,
  cn,
  ComposerModes,
  Conversation,
  ConversationScope,
  defineWebExtension,
  errorMessage,
  formatAgo,
  ParkedRuns,
  provide,
  Provided,
  useConversations,
  useNow,
  useStore,
  useTranscript,
  useUiState,
  useUltimate,
} from '@/sdk'
import type { ComposerMode } from '@/sdk'
import { store } from '@/sdk/client'
import {
  ConcludeAction,
  ConversationUnderRow,
  ConversationsListed,
} from '@ultimate/ext/conversations/ui.tsx'
import {
  isMessageEntry,
  lineText,
  rowWindow,
  threadsByMessage,
  threadsBySource,
  unlistedIds,
} from './logic.ts'
import type { Thread } from './logic.ts'
import { StartAction } from './refs.ts'

const panel = 'threads'
/** The open thread, kept per tab so a reload reopens it. */
const openKey = 'ext.threads.open'

const useOpenThread = () => useUiState<number | null>(openKey, null)

/** One list for a source without threads, so its rows share the memoized scan instead of each making its own. */
const noThreads: readonly Thread[] = []
const noLines = new Map<number, Thread[]>()

const fail = (error: unknown) => store.notify({ level: 'error', message: errorMessage(error) })

/** The threads of conversation `source`, the newest first, closed ones included. */
function useSourceThreads(source: number | undefined): readonly Thread[] {
  const conversations = useConversations()
  const [concluded] = useUiState<number[]>('ext.conversations.concluded', [])
  const bySource = useMemo(
    () => threadsBySource(conversations, concluded),
    [conversations, concluded],
  )
  return useMemo(
    () => (source === undefined ? noThreads : (bySource.get(source) ?? noThreads)),
    [bySource, source],
  )
}

/** Opens thread `id` in the right panel, beside its source, from wherever a thread is reached. */
function useOpenIn() {
  const actions = useUltimate()
  const [, setOpen] = useOpenThread()
  const conversations = useConversations()
  const shown = useStore((state) => state.view?.conversation.id)
  return (id: number) => {
    const source = conversations.find((item) => item.id === id)?.branchOf?.conversationId
    // A thread opens beside its source: a row from the sidebar also brings the source in front.
    if (source !== undefined && shown !== undefined && shown !== source)
      actions.switchConversation(source)
    setOpen(id)
    actions.openPanel(panel)
  }
}

// ---- in the source: the line under the message a thread was forked at ----------------------------------------------

/** The thread action on a stored message: a click forks a thread here, or opens the thread it already has. */
function ThreadAction({ entry }: { entry: EntryRecord }) {
  const threads = useThreadsOfMessage(entry)
  const existing = threads[0]
  const openIn = useOpenIn()
  const [pending, setPending] = useState(false)
  if (!isMessageEntry(entry)) return null
  const label = existing ? 'Open the thread' : 'Start a thread'
  return (
    <button
      aria-label={label}
      className="cursor-pointer rounded p-0.5 transition-colors hover:text-foreground disabled:opacity-50 [&_svg]:size-3"
      data-thread-action={entry.id}
      disabled={pending}
      onClick={() => {
        if (existing) return openIn(existing.id)
        setPending(true)
        api
          .action(StartAction, { at: entry.id }, { conversationId: entry.conversationId })
          .then(
            ({ id }) => openIn(id),
            (failure: unknown) => fail(failure),
          )
          .finally(() => setPending(false))
      }}
      title={label}
      type="button"
    >
      <MessagesSquareIcon className={cn(existing && 'text-brand')} />
    </button>
  )
}

/**
 * The threads of the source by the message they fork after. Its fork origin is the entry that closes that message, a
 * tool result when the message called tools, so each origin is read through the transcript.
 */
function useThreadsOfMessage(entry: EntryRecord): readonly Thread[] {
  const entries = useTranscript()
  const threads = useSourceThreads(entry.conversationId)
  const byMessage = useMemo(
    () => (threads.length === 0 ? noLines : threadsByMessage(entries, threads)),
    [entries, threads],
  )
  return byMessage.get(entry.id) ?? noThreads
}

/** The line under a message a thread was forked at: the only trace of a thread in its source. */
function ThreadLine({ entry, core }: { entry: EntryRecord; core: ReactNode }) {
  const threads = useThreadsOfMessage(entry)
  const show = threads.length > 0
  return (
    <>
      {core}
      {show && <ThreadLines threads={threads} />}
    </>
  )
}

function ThreadLines({ threads }: { threads: readonly Thread[] }) {
  const openIn = useOpenIn()
  return (
    <div className="mt-1 flex flex-col items-start gap-0.5">
      {threads.map((thread) => (
        <button
          className="flex w-fit max-w-full cursor-pointer items-center gap-1.5 rounded-sm px-1 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground [&_svg]:size-3"
          data-thread-line={thread.id}
          key={thread.id}
          onClick={() => openIn(thread.id)}
          type="button"
        >
          <MessagesSquareIcon className="shrink-0 text-brand" />
          <span className="truncate">{lineText(thread)}</span>
        </button>
      ))}
    </div>
  )
}

// ---- the panel: the thread beside its source -----------------------------------------------------------------------

/** The right panel's thread: its transcript and its own composer, beside the source that keeps running. */
function ThreadPanel() {
  const [open, setOpen] = useOpenThread()
  const conversations = useConversations()
  const actions = useUltimate()
  const thread = conversations.find((conversation) => conversation.id === open)
  if (open === null || thread === undefined)
    return (
      <p className="px-3 pt-3 font-sans text-[12px] leading-relaxed text-muted-foreground/70">
        No thread is open. Start one from a message, or with the Thread mode in a conversation's
        composer.
      </p>
    )
  const source = thread.branchOf?.conversationId
  const of = conversations.find((conversation) => conversation.id === source)
  // The panel keeps the thread until the conclude request succeeds, so a failure leaves a way back to it.
  const close = () => {
    api.action(ConcludeAction, { ids: [open] }).then(() => {
      setOpen(null)
      actions.closePanel()
    }, fail)
  }
  return (
    <div className="flex h-full min-h-0 flex-col" data-thread-panel={open}>
      <header className="flex h-9 shrink-0 items-center gap-1.5 border-b border-border/60 px-2.5">
        <MessagesSquareIcon className="size-3.5 shrink-0 text-brand" />
        <span className="min-w-0 truncate text-[12.5px] font-semibold">
          {thread.title ?? `Thread #${open}`}
        </span>
        <span className="min-w-0 truncate font-mono text-[10.5px] text-muted-foreground">
          of {of?.title ?? `#${source}`}
        </span>
        <button
          aria-label="Close the thread"
          className="ml-auto flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3.5"
          data-thread-close={open}
          onClick={close}
          title="Close the thread"
          type="button"
        >
          <XIcon />
        </button>
      </header>
      <ConversationScope id={open}>
        <Conversation />
      </ConversationScope>
    </div>
  )
}

// ---- the composer: the Thread mode ---------------------------------------------------------------------------------

/**
 * The Thread mode of a conversation's composer: Send forks a thread at its last finished answer, or at its newest
 * complete message entry when there is no finished answer (while a card is parked, the message before the card, and the
 * card stays open), posts the draft's text and uploaded images as the thread's first message and opens the panel. Never
 * in a thread's own composer.
 */
function useThreadMode({ conversation }: { conversation: number | undefined; dock: boolean }) {
  const conversations = useConversations()
  const openIn = useOpenIn()
  const current = conversations.find((candidate) => candidate.id === conversation)
  if (conversation === undefined || current?.label === 'thread') return undefined
  return {
    id: 'threads',
    label: 'Thread',
    icon: MessagesSquareIcon,
    order: 10,
    placeholder: 'Ask in a thread (this conversation keeps running)…',
    hint: 'starts a thread',
    files: true,
    send: async (text: string, images) => {
      const started = await api.action(
        StartAction,
        { text },
        { conversationId: conversation, ...(images.length ? { images } : {}) },
      )
      openIn(started.id)
    },
  } satisfies ComposerMode
}

// ---- the sidebar: open threads under their source's row ------------------------------------------------------------

/** Rows for the open threads of `source`, under its own row; a closed thread leaves the list. */
function useThreadRows(source: number): ReactNode {
  const threads = useSourceThreads(source)
  const [open] = useOpenThread()
  const conversations = useConversations()
  const openIn = useOpenIn()
  const now = useNow(60_000)
  const [expanded, setExpanded] = useState(false)
  const live = threads.filter((thread) => !thread.closed)
  if (source === undefined || live.length === 0) return null
  const { shown, more } = expanded ? { shown: live, more: 0 } : rowWindow(live)
  return (
    <Provided input={null} key={`threads-${source}`} point={ParkedRuns}>
      {(parked) => (
        <div
          aria-label="Threads"
          className="flex flex-col gap-px pt-0.5 pb-0.5 pl-[30px]"
          data-thread-rows={source}
          key={`threads-${source}`}
          role="group"
        >
          {shown.map((thread) => {
            const busy = conversations.find((candidate) => candidate.id === thread.id)?.busy
            const latest = thread.latest
            const paused = parked?.has(thread.id) === true
            return (
              <button
                aria-current={thread.id === open ? 'true' : undefined}
                className={cn(
                  'flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-sm py-0.5 pr-1.5 text-left outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring',
                  thread.id === open && 'bg-sidebar-accent',
                )}
                data-thread-row={thread.id}
                key={thread.id}
                onClick={() => openIn(thread.id)}
                type="button"
              >
                <MessagesSquareIcon className="size-3 shrink-0 text-brand" />
                <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-foreground/80">
                  {thread.title}
                </span>
                {paused ? (
                  <span className="shrink-0 font-mono text-[9.5px] text-warning">paused</span>
                ) : busy ? (
                  <span className="shrink-0 font-mono text-[9.5px] text-brand">replying…</span>
                ) : (
                  latest !== undefined && (
                    <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground/70">
                      {formatAgo(latest, now)}
                    </span>
                  )
                )}
              </button>
            )
          })}
          {more > 0 && (
            <button
              className="w-fit cursor-pointer rounded-sm px-1 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
              onClick={() => setExpanded(true)}
              type="button"
            >
              +{more} more
            </button>
          )}
        </div>
      )}
    </Provided>
  )
}

/** Every thread, and every stored side chat: none is a row of the sidebar's own sections. */
function useUnlisted() {
  const conversations = useConversations()
  return useMemo(() => unlistedIds(conversations), [conversations])
}

export default defineWebExtension({
  entries: {
    'board.message': ThreadLine,
    'pi.assistant': ThreadLine,
    'pi.user': ThreadLine,
  },
  messageActions: [ThreadAction],
  panels: [
    { component: ThreadPanel, icon: MessagesSquareIcon, id: panel, tab: false, title: 'Thread' },
  ],
  provides: [
    provide(ConversationUnderRow, useThreadRows),
    provide(ConversationsListed, useUnlisted),
    provide(ComposerModes, useThreadMode),
  ],
})
