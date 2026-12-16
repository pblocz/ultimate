/**
 * The project memory and recall in the browser: the Memory surface with its header point, the `memory` and `remember`
 * tool cards, and the recall bubble with its `recall.memories` entry renderer.
 */
import { BrainIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MessageResponse } from '@/components/ai/message'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  api,
  cn,
  column,
  defineWebExtension,
  errorMessage,
  events,
  formatAgo,
  Header,
  Provided,
  Sidebar,
  StatusLine,
  useDoc,
  useDocOf,
  useNow,
  useTranscript,
  useUiState,
  useUltimate,
} from '@/sdk'
import type { EntryRecord } from '@/sdk'
import { store } from '@/sdk/client'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { ForgetAction, MemoryDoc, RecallDoc } from './refs.ts'
import type { MemoryItem } from './refs.ts'
import { MEMORY_FOCUS, MEMORY_SURFACE, MemoryChip, MemoryHeader } from './ui.tsx'
import { MemoryButton } from './button.tsx'
import { RECALL_ENTRY } from './types.ts'
import type { Recalled } from './types.ts'
import { MemoryCall, RememberCall } from './calls.tsx'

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

/**
 * On the user's bubble: while recall checks the message, a band of light runs around its border and fades; recalled
 * memories then fly in as chips hanging on its bottom edge, each opening the Memory surface. Nothing when none applies.
 */
function RecallBubble({ entry }: { entry: EntryRecord }) {
  const pending = useDoc(RecallDoc)?.pending === entry.id
  const recalled = useTranscript().find(
    (other) => other.kind === RECALL_ENTRY && (other.data as Recalled).input === entry.id,
  )?.data as Recalled | undefined
  // Mounted once this view saw the check start, so the fade-out and the fly-in play; history shows chips still.
  const [watched, setWatched] = useState(false)
  // A check takes about 0.2 s: the light runs at least one lap so it reads as a check, not a flicker.
  const [lap, setLap] = useState(false)
  // Started when the check starts and left running when it ends early; only unmounting cancels it.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    if (!pending) return
    setWatched(true)
    setLap(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setLap(false), 1200)
  }, [pending])
  useEffect(() => () => clearTimeout(timer.current), [])
  const checking = pending || lap
  return (
    <>
      {watched && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 rounded-lg p-px transition-opacity duration-700',
            checking ? 'opacity-100' : 'opacity-0',
          )}
          data-recall-checking={checking || undefined}
          style={{
            // One lap of the band across the border per minimum check time.
            animation: checking ? 'sweep 1.2s linear infinite' : undefined,
            background:
              'linear-gradient(90deg, transparent 30%, var(--color-brand) 50%, transparent 70%) 0 0 / 300% 100%',
            mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
          }}
        />
      )}
      {recalled && !checking && <Chips animate={watched} recalled={recalled} />}
    </>
  )
}

function Chips({ recalled, animate }: { recalled: Recalled; animate: boolean }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!animate) return
    row.current?.querySelectorAll('button').forEach((chip, index) =>
      chip.animate(
        [
          { opacity: 0, transform: 'translateY(-8px) scale(0.9)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 450,
          delay: index * 80,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        },
      ),
    )
  }, [animate])
  return (
    <div
      className="absolute -bottom-2.5 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1"
      data-recall={recalled.input}
      ref={row}
    >
      {recalled.memories.map(({ slug, line }) => (
        <MemoryChip
          data-recall-memory={slug}
          key={slug}
          slug={slug}
          title={`Recalled from memory: ${line}`}
        />
      ))}
    </div>
  )
}

export default defineWebExtension({
  tools: { memory: MemoryCall, remember: RememberCall },
  slots: {
    'sidebar.title.actions': [{ id: 'memory.button', component: MemoryButton }],
  },
  // The bubble shows what was recalled; the entry carries the memories for the model.
  entries: { [RECALL_ENTRY]: () => null },
  userBubble: [RecallBubble],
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
