/**
 * The Inbox's rows as the app draws them: one list row and the sidebar row, presentational so a static render can check
 * what a reader sees.
 */
import { ChevronRightIcon, InboxIcon } from 'lucide-react'
import { cn, formatAgo } from '@/sdk'
import { stateTone } from '@ultimate/ext/conversations/ui.tsx'

const HOUR = 60 * 60_000
/** The amber a wait over an hour takes, and in which the sidebar row shows a waiting count. */
export const amber = stateTone.waits

/** How long it has waited; amber once it is over an hour. */
export function Waited({ at, now }: { at: number; now: number }) {
  return (
    <time
      className={cn(
        'shrink-0 font-mono text-[11px] tabular-nums',
        now - at > HOUR ? amber : 'text-muted-foreground',
      )}
      dateTime={new Date(at).toISOString()}
      title={`Waited since ${new Date(at).toLocaleString()}`}
    >
      {formatAgo(at, now)}
    </time>
  )
}

/** What kind of row it is: `question`, `preview`, `notice`, `failure`, or the tag a provider gives its own row. */
export const KindTag = ({ text }: { text: string }) => (
  <span className="shrink-0 rounded border border-border/70 px-1 font-mono text-[10px] leading-4 text-muted-foreground">
    {text}
  </span>
)

/**
 * One row of the Inbox list: who it is about and its tag on the first line, its title, and its gist under it. A question
 * row carries its message id, which the `?inbox=` link and the row test name; every row carries its key.
 */
export function ItemRow({
  rowKey,
  messageId,
  origin,
  tag,
  title,
  gist,
  more,
  at,
  now,
  selected,
  onSelect,
}: {
  rowKey: string
  messageId?: number
  origin: React.ReactNode
  tag: string
  title: string
  gist?: string
  more?: string
  at: number
  now: number
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-1 rounded-md px-3 py-2.5 text-left outline-none hover:bg-accent/40 focus-visible:ring-1 focus-visible:ring-ring',
        selected && 'bg-accent/60 hover:bg-accent/60',
      )}
      data-inbox-key={rowKey}
      data-inbox-row={messageId}
      onClick={(event) => {
        // A focused row would keep the answer card's keys for itself (the card leaves other buttons theirs).
        event.currentTarget.blur()
        onSelect()
      }}
      type="button"
    >
      <span className="flex min-w-0 items-center gap-2">
        {origin}
        <span className="ml-auto flex shrink-0 items-center gap-2">
          <KindTag text={tag} />
          <Waited at={at} now={now} />
        </span>
      </span>
      <span className="truncate text-[13px] font-medium text-foreground">{title}</span>
      {gist && (
        <span className="truncate text-[12px] text-muted-foreground">
          {gist}
          {more && <span className="font-mono text-[11px]">{more}</span>}
        </span>
      )}
    </button>
  )
}

/**
 * The sidebar row under @ultimate's: amber with the count and the oldest wait while anything waits on the user, a quiet
 * `Inbox` at zero.
 */
export function InboxSidebarLabel({
  count,
  oldest,
  now,
  active,
  onClick,
}: {
  count: number
  oldest: number | undefined
  now: number
  active: boolean
  onClick: () => void
}) {
  const waits = oldest !== undefined && count > 0
  return (
    <button
      aria-current={active ? 'true' : undefined}
      className={cn(
        'mx-2 flex w-[calc(100%-1rem)] cursor-pointer items-center gap-1.5 rounded-md py-1.5 pr-2 pl-9 text-left outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring',
        active && 'bg-sidebar-accent',
      )}
      data-inbox-sidebar
      onClick={onClick}
      type="button"
    >
      <InboxIcon className={cn('size-3 shrink-0', waits ? amber : 'text-muted-foreground')} />
      <span
        className={cn(
          'min-w-0 flex-1 truncate font-mono text-[10.5px]',
          waits ? amber : 'text-foreground/70',
        )}
      >
        Inbox{waits && ` · ${count}`}
      </span>
      {waits && (
        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
          oldest {formatAgo(oldest, now)}
        </span>
      )}
      <ChevronRightIcon className="size-3 shrink-0 text-muted-foreground/60" />
    </button>
  )
}
