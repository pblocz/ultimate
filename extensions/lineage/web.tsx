import {
  BrainIcon,
  CircleCheckIcon,
  GitForkIcon,
  SearchIcon,
  StickyNoteIcon,
  SunriseIcon,
  Trash2Icon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MessageResponse } from '@/components/ai/message'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  api,
  cn,
  column,
  ComposerModes,
  defineWebExtension,
  events,
  errorMessage,
  formatAgo,
  Header,
  provide,
  Provided,
  Sidebar,
  StatusLine,
  useDocOf,
  useNow,
  useUiState,
  useUltimate,
} from '@/sdk'
import type { EntryRecord, ToolCallView } from '@/sdk'
import { store } from '@/sdk/client'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { ModelTargetPoint } from '@ultimate/ext/models/ui.tsx'
import { Unlisted } from '@ultimate/ext/sidebar/ui.tsx'
import { BranchFolderPicker, useBranchMode, useBranchTarget } from './branchmode.tsx'
import { ForgetAction, MemoryDoc } from './refs.ts'
import type { MemoryItem } from './refs.ts'
import { Conversations, Seen } from './sidebar.tsx'
import { MEMORY_FOCUS, MEMORY_SURFACE, MemoryHeader } from './ui.tsx'
import { MemoryCall, NotifyCall, RememberCall } from './calls.tsx'

/** The project's keeper conversation, which no sidebar list shows: the project bar stands for it. */
const keeperRows = new Set([ROOT_CONVERSATION_ID])

/** A branch started from this conversation: a quiet divider, never a model message. */
function Branched({ entry }: { entry: EntryRecord }) {
  const { switchConversation } = useUltimate()
  const { branch, intent } = entry.data as { branch: number; intent: string }
  return (
    <button
      className="flex w-full min-w-0 cursor-pointer items-center gap-3 font-mono text-[11px] text-muted-foreground/70 before:h-px before:flex-1 before:bg-border/70 after:h-px after:flex-1 after:bg-border/70 hover:text-foreground"
      data-lineage-branched={branch}
      onClick={() => switchConversation(branch)}
      title={`Open #${branch}`}
      type="button"
    >
      <span className="flex max-w-[70%] min-w-0 items-center gap-1.5">
        <GitForkIcon className="size-3 shrink-0" />
        <span className="shrink-0">Branched →</span>
        <ConversationRef id={branch} title={intent} />
      </span>
    </button>
  )
}

/** The wake-up after a manual compaction of @ultimate: a quiet divider, not a user bubble. */
function Woken() {
  return (
    <div
      className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground/70 before:h-px before:flex-1 before:bg-border/70 after:h-px after:flex-1 after:bg-border/70"
      data-lineage-woken
    >
      <span className="flex items-center gap-1.5">
        <SunriseIcon className="size-3 shrink-0" />
        woke after compaction
      </span>
    </div>
  )
}

/** A conversation this one asked `notify` about has finished: its title and last answer. */
function Finished({ entry }: { entry: EntryRecord }) {
  const { switchConversation } = useUltimate()
  const { from, title, text } = entry.data as { from: number; title?: string; text: string }
  return (
    <section
      className="min-w-0 rounded-md border border-l-2 border-border border-l-success/70 bg-muted/20"
      data-lineage-finished={from}
    >
      <header className="flex min-w-0 items-center gap-2 border-b border-border/60 px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <CircleCheckIcon className="size-3.5 shrink-0 text-success" />
        <button
          className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-foreground hover:underline"
          onClick={() => switchConversation(from)}
          title={`Open #${from}`}
          type="button"
        >
          <ConversationRef id={from} title={title} />
          <span className="shrink-0">finished</span>
        </button>
      </header>
      <div className="min-w-0 px-3 py-2.5 text-[13px] leading-relaxed">
        <MessageResponse>{text}</MessageResponse>
      </div>
    </section>
  )
}

/** A note between conversations, tinted yellow: as received (`Note from #N`) and as left (`Note → #N`). */
function NoteCard({
  label,
  id,
  text,
  note,
}: {
  label: string
  id?: number | string
  text: string
  note: 'received' | 'left'
}) {
  const { switchConversation } = useUltimate()
  return (
    <section
      className="min-w-0 rounded-md border border-l-2 border-note/25 border-l-note/60 bg-note/6"
      data-lineage-note={note}
    >
      <header className="flex min-w-0 items-center gap-2 border-b border-note/15 px-3 py-2 font-mono text-[11px] text-foreground">
        <StickyNoteIcon className="size-3.5 shrink-0 text-note" />
        {label}
        {typeof id === 'number' ? (
          <button
            className="min-w-0 cursor-pointer hover:underline"
            onClick={() => switchConversation(id)}
            title={`Open #${id}`}
            type="button"
          >
            <ConversationRef id={id} />
          </button>
        ) : (
          id
        )}
      </header>
      <div className="min-w-0 px-3 py-2.5 text-[13px] leading-relaxed">
        <MessageResponse>{text}</MessageResponse>
      </div>
    </section>
  )
}

/** A note another conversation (or the lander, or a quiet `notify`) left here. */
export function Note({ entry, core }: { entry: EntryRecord; core: React.ReactNode }) {
  const { from, text, source } = entry.data as {
    from?: number
    text: string
    source?: 'lander' | 'finished' | 'main'
  }
  if (source === 'lander') return core
  if (source === 'finished') return <Finished entry={entry} />
  // A note an older conversation received when it resumed: its text, without a card that names what it was.
  if (source === 'main')
    return (
      <p
        className="min-w-0 text-[12.5px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground"
        data-lineage-note="main"
      >
        {text}
      </p>
    )
  return <NoteCard id={from} label="Note from" note="received" text={text} />
}

/** The `note` tool as the note it left; a failed call keeps the generic card with its error. */
function NoteCall({ call, core }: { call: ToolCallView; core: ReactNode }) {
  if (call.status === 'error' || call.status === 'interrupted') return core
  const left = /^Left a note in #(\d+)\.$/.exec(call.output)
  const to = left ? Number(left[1]) : call.args.to
  return (
    <NoteCard
      id={typeof to === 'number' ? to : typeof to === 'string' ? to : undefined}
      label="Note →"
      note="left"
      text={typeof call.args.text === 'string' ? call.args.text : ''}
    />
  )
}

/** Where a memory was learned, `#conversation/entry`, as that conversation's chip; a click opens it at the entry. */
function MemorySource({ source }: { source: string }) {
  const { switchConversation, showSurface } = useUltimate()
  const [conversation, entry] = source.slice(1).split('/').map(Number)
  return (
    <p className="mt-1 flex min-w-0 items-center gap-1 font-mono text-[10.5px] text-muted-foreground/70">
      <span className="shrink-0">learned in</span>
      <button
        className="flex min-w-0 cursor-pointer items-center rounded-sm px-0.5 text-[11px] text-foreground hover:bg-accent"
        data-memory-source={source}
        onClick={() => {
          if (entry !== undefined) events.emit('messages:open', { conversation, entry })
          showSurface('agent')
          switchConversation(conversation)
        }}
        title={`Open ${source}`}
        type="button"
      >
        <ConversationRef className="gap-1" id={conversation} />
        {entry !== undefined && <span className="shrink-0 text-muted-foreground/70">/{entry}</span>}
      </button>
    </p>
  )
}

/** One memory under its kind's heading: slug, line and age; a click shows its body and source. The trash icon forgets it. */
function MemoryRow({ slug, item, now }: { slug: string; item: MemoryItem; now: number }) {
  const [open, setOpen] = useState(false)
  const [forgetting, setForgetting] = useState(false)
  // A recall chip asks for this memory: unfold it, bring it into view, and take the request.
  const [focus, setFocus] = useUiState<string | null>(MEMORY_FOCUS, null)
  const row = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (focus !== slug) return
    setOpen(true)
    row.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setFocus(null)
  }, [focus, slug, setFocus])
  return (
    <li className="group/memory min-w-0 rounded-md hover:bg-muted/40" data-memory={slug} ref={row}>
      <div className="flex min-w-0 items-start">
        <button
          aria-expanded={open}
          className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
          onClick={() => setOpen((current) => !current)}
          title={open ? 'Show less' : 'Show the memory'}
          type="button"
        >
          <span className="flex w-full min-w-0 items-center gap-1.5 font-mono text-[10.5px] leading-4 text-muted-foreground">
            <span className="min-w-0 truncate">{slug}</span>
            <span
              className="ml-auto shrink-0 pl-1 text-muted-foreground/60"
              title={new Date(item.updated).toLocaleString()}
            >
              {formatAgo(item.updated, now)}
            </span>
          </span>
          <span
            className={cn(
              'block text-[13px] leading-snug break-words text-foreground/90',
              !open && 'line-clamp-2',
            )}
          >
            {item.line}
          </span>
        </button>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              aria-label={`Forget ${slug}`}
              className="invisible mt-1.5 mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground/70 outline-none group-focus-within/memory:visible group-hover/memory:visible pointer-coarse:visible hover:bg-muted hover:text-error focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
              disabled={forgetting}
              onClick={() => {
                setForgetting(true)
                void api
                  .action(ForgetAction, { slug })
                  .catch((error: unknown) =>
                    store.notify({ level: 'error', message: errorMessage(error) }),
                  )
                  .finally(() => setForgetting(false))
              }}
              type="button"
            >
              <Trash2Icon className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="font-mono text-[11px]" side="left">
            Forget this memory
          </TooltipContent>
        </Tooltip>
      </div>
      {open && (
        <div className="min-w-0 px-2 pb-3">
          <div className="min-w-0 text-[13px] leading-relaxed text-muted-foreground">
            <MessageResponse>{item.body}</MessageResponse>
          </div>
          {item.source && <MemorySource source={item.source} />}
        </div>
      )}
    </li>
  )
}

const kindSections = [
  ['decision', 'Decisions'],
  ['fact', 'Facts'],
  ['lesson', 'Lessons'],
] as const

/**
 * The Memory surface: the project's memory, kept in conversation 1 and read by every branch, in a reading column beside
 * the sidebar, grouped into decisions, facts and lessons, newest first. A row unfolds its body and source; @ultimate
 * maintains it. The filter narrows every group to the memories whose slug, line or body contain its text.
 */
function MemorySurface() {
  const [filter, setFilter] = useState('')
  return (
    <>
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <Header>
            <span className="flex shrink-0 items-center gap-2 text-[13px] font-medium">
              <BrainIcon className="size-4 text-muted-foreground" />
              Memory
            </span>
          </Header>
          <div className="min-h-0 flex-1 overflow-y-auto" data-lineage-memory-surface>
            <div className={cn(column(), 'pt-4 pb-10')}>
              {/* The header pads itself for a panel; in the column it aligns with the rows' edges. */}
              <div className="[&>*]:px-0">
                <Provided input={null} point={MemoryHeader}>
                  {(header) => header}
                </Provided>
              </div>
              <ProjectMemory filter={filter} setFilter={setFilter} />
            </div>
          </div>
        </main>
      </div>
      <StatusLine />
    </>
  )
}

function ProjectMemory({
  filter,
  setFilter,
}: {
  filter: string
  setFilter: (text: string) => void
}) {
  const needle = filter.trim().toLowerCase()
  const memories = useDocOf(ROOT_CONVERSATION_ID, MemoryDoc)?.memories ?? {}
  const now = useNow(60_000)
  const slugs = Object.keys(memories).toSorted(
    (a, b) => memories[b].updated - memories[a].updated || a.localeCompare(b),
  )
  const matches = slugs.filter(
    (slug) =>
      !needle ||
      [slug, memories[slug].line, memories[slug].body].some((text) =>
        text.toLowerCase().includes(needle),
      ),
  )
  if (slugs.length === 0)
    return (
      <p className="py-8 text-[12.5px] text-muted-foreground">
        No memories yet. @ultimate keeps decisions, facts and lessons here as branches land.
      </p>
    )
  return (
    <section data-lineage-memory={ROOT_CONVERSATION_ID}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-3">
        <p className="min-w-0 font-mono text-[10.5px] text-muted-foreground">
          {needle ? `${matches.length} of ${slugs.length}` : slugs.length} memories
        </p>
        <label className="ml-auto flex h-7 min-w-0 items-center gap-1.5 rounded-md border border-border/70 px-2 focus-within:border-ring max-sm:w-full sm:w-56">
          <SearchIcon className="size-3 shrink-0 text-muted-foreground" />
          <input
            aria-label="Filter memories"
            className="min-w-0 flex-1 bg-transparent font-mono text-[11px] outline-none placeholder:text-muted-foreground/60"
            onChange={(event) => setFilter(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setFilter('')}
            placeholder="filter"
            value={filter}
          />
        </label>
      </div>
      {matches.length === 0 && (
        <p className="py-8 font-mono text-[11.5px] text-muted-foreground/70">
          No memory mentions “{filter.trim()}”.
        </p>
      )}
      {kindSections.map(([kind, title]) => {
        const shown = matches.filter((slug) => memories[slug].kind === kind)
        if (!shown.length) return null
        return (
          <div className="mt-6" data-memory-kind={kind} key={kind}>
            <h3 className="flex items-center gap-1.5 border-b border-border/60 pb-1.5 section-label">
              <span className={cn('size-1.5 rounded-full', kindDots[kind])} />
              {title}
              <span className="text-muted-foreground/60">{shown.length}</span>
            </h3>
            <ul className="-mx-2 flex flex-col pt-1">
              {shown.map((slug) => (
                <MemoryRow item={memories[slug]} key={slug} now={now} slug={slug} />
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

const kindDots: Record<MemoryItem['kind'], string> = {
  decision: 'bg-brand',
  fact: 'bg-muted-foreground/60',
  lesson: 'bg-amber-500',
}

export default defineWebExtension({
  slots: {
    'composer.toolbar': [{ component: BranchFolderPicker, order: -1 }],
    sidebar: [{ component: Conversations, order: 100 }],
    overlay: [Seen],
  },
  provides: [
    provide(ComposerModes, useBranchMode),
    provide(ModelTargetPoint, useBranchTarget),
    provide(Unlisted, () => keeperRows),
  ],
  tools: { note: NoteCall, notify: NotifyCall, memory: MemoryCall, remember: RememberCall },
  entries: {
    'lineage.branched': Branched,
    'lineage.note': Note,
    'lineage.finished': Finished,
    'lineage.woken': Woken,
  },
  // After Review, so the switcher's existing mod+1…9 keys stay put.
  surfaces: [
    {
      id: MEMORY_SURFACE,
      title: 'Memory',
      icon: BrainIcon,
      description: "Decisions, facts and lessons every branch reads: the project's memory",
      order: 70,
      component: MemorySurface,
    },
  ],
})
