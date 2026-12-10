/** The Git panel: the commits of one tracked repository, on its branch and on its upstream. */
import { ChevronDownIcon } from 'lucide-react'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn, useAction, useExtensionUiState, useNow, usePanels } from '@/sdk'
import { HistoryAction } from './refs.ts'
import type { Commit, History, HistorySide } from './refs.ts'
import { layoutLanes } from './lanes.tsx'
import type { GraphRow } from './lanes.tsx'
import { short } from './label.tsx'

/**
 * What the panel keeps: the repository it shows, the side, and how many commits it asked for. A read without a count
 * lists the first page, and its `page` says how big that page is.
 */
export type PanelState = { path: string | null; side: HistorySide; count?: number }

const INITIAL: PanelState = { path: null, side: 'local' }

/** The drawing's own height, in its coordinates: each row of the list is drawn as tall as the row it sits in. */
const ROW = 36
/** The lane spacing, the dot's radius and the left pad of the drawing, in px. */
const LANE = 11
const RADIUS = 4.2
const PAD = 6
/** At most this many lanes are drawn; a deeper history folds its later lanes onto the last one. */
const FOLD = 4

/** The colour of a lane and of its dot, green and blue as a graph in an editor; the marks keep violet and amber. */
const lanes = [
  { line: 'stroke-emerald-500', dot: 'bg-emerald-500' },
  { line: 'stroke-sky-500', dot: 'bg-sky-500' },
] as const
const laneStyle = (lane: number) => lanes[lane % lanes.length]

/** The x of a lane: lanes past the last drawn one share its column, so the rows keep their width. */
const at = (lane: number) => PAD + Math.min(lane, FOLD - 1) * LANE

/** The width of a drawing that uses `width` lanes. */
export const drawingWidth = (width: number) => at(Math.max(1, Math.min(width, FOLD)) - 1) + PAD

/** The props of one row's drawing, so a test draws a page without the panel's reads. */
export type GraphProps = {
  row: GraphRow
  /** The lanes the whole page uses: every row of a page is drawn as wide as the widest one. */
  width: number
  /** The class of this commit's own line: its lane's colour, or the mark's. */
  line: string
}

/**
 * One commit's lines: the lanes that pass it and the curves that join and open. It fills the row it is drawn in, with a
 * viewBox as tall as the drawing, so the lines of two rows meet and read as one continuous line.
 */
export function Graph({ row, width, line }: GraphProps) {
  const own = at(row.lane)
  const middle = ROW / 2
  return (
    <svg
      aria-hidden
      className="absolute inset-0 size-full"
      preserveAspectRatio="none"
      viewBox={`0 0 ${drawingWidth(width)} ${ROW}`}
    >
      {row.through.map((lane) => (
        <line
          className={laneStyle(lane).line}
          key={`t${lane}`}
          strokeWidth={1.4}
          x1={at(lane)}
          x2={at(lane)}
          y1={0}
          y2={ROW}
        />
      ))}
      {row.up && (
        <line className={line} strokeWidth={1.4} x1={own} x2={own} y1={-1} y2={middle - RADIUS} />
      )}
      {row.down && (
        <line
          className={line}
          strokeWidth={1.4}
          x1={own}
          x2={own}
          y1={middle + RADIUS}
          y2={ROW + 1}
        />
      )}
      {row.joins.map((lane) => (
        <path
          className={laneStyle(lane).line}
          d={`M ${at(lane)} 0 C ${at(lane)} ${ROW * 0.42}, ${own} ${ROW * 0.3}, ${own} ${middle}`}
          fill="none"
          key={`j${lane}`}
          strokeWidth={1.4}
        />
      ))}
      {row.opens.map((lane) => (
        <path
          className={laneStyle(lane).line}
          d={`M ${own} ${middle} C ${own} ${ROW * 0.82}, ${at(lane)} ${ROW * 0.58}, ${at(lane)} ${ROW}`}
          fill="none"
          key={`o${lane}`}
          strokeWidth={1.4}
        />
      ))}
    </svg>
  )
}

/** The dot of one commit, at the middle of its row: round, whatever the stretch of the drawing around it. */
export function Dot({ lane, className }: { lane: number; className: string }) {
  const size = RADIUS * 2
  return (
    <span
      aria-hidden
      className={cn('absolute rounded-full', className)}
      style={{
        height: size,
        left: at(lane),
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: size,
      }}
    />
  )
}

/** `Dec 08`, with the year when the commit is not of this year: a date, never an age. */
export function dayOf(date: string, now: number) {
  const when = new Date(date)
  const sameYear = when.getFullYear() === new Date(now).getFullYear()
  return when.toLocaleDateString(
    undefined,
    sameYear
      ? { month: 'short', day: '2-digit' }
      : { month: 'short', day: '2-digit', year: 'numeric' },
  )
}

/** One commit: the drawing, the subject, then the short hash, the author with the email and the date. */
export function CommitRow({
  commit,
  lane,
  now,
  side,
  width,
}: {
  commit: Commit
  lane: GraphRow
  now: number
  side: HistorySide
  width: number
}) {
  const marked = commit.unshared === true
  const mark = side === 'local' ? 'stroke-brand' : 'stroke-warning'
  const dot = marked ? (side === 'local' ? 'bg-brand' : 'bg-warning') : laneStyle(lane.lane).dot
  return (
    <li
      className="flex gap-1.5 pr-3 pl-1"
      data-git-commit={commit.sha}
      title={new Date(commit.date).toLocaleString()}
    >
      <span className="relative shrink-0" style={{ width: drawingWidth(width) }}>
        <Graph line={marked ? mark : laneStyle(lane.lane).line} row={lane} width={width} />
        <Dot className={dot} lane={lane.lane} />
      </span>
      <span className="min-w-0 flex-1 py-2 sm:py-1.5">
        <span
          className={cn(
            'block truncate text-[12px] leading-snug text-foreground/90',
            marked && 'text-foreground',
          )}
        >
          {commit.subject}
        </span>
        {/* The hash and the date come first: a narrow phone cuts the author's email, never these. */}
        <span className="mt-px block truncate font-mono text-[10.5px] text-muted-foreground/70">
          <span className="text-muted-foreground">{commit.short}</span> · {dayOf(commit.date, now)}{' '}
          · {commit.author} {`<${commit.email}>`}
        </span>
      </span>
    </li>
  )
}

/** The side of the panel: the commits of the branch, or those of its upstream. */
export function Sides({ side, pick }: { side: HistorySide; pick: (side: HistorySide) => void }) {
  return (
    <div
      aria-label="Side"
      className="flex shrink-0 rounded-md border border-border/70 p-px"
      role="radiogroup"
    >
      {(['local', 'remote'] as const).map((one) => (
        <button
          aria-checked={side === one}
          className={cn(
            'h-5 cursor-pointer rounded-[5px] px-1.5 font-mono text-[10.5px] text-muted-foreground transition-colors hover:text-foreground',
            side === one && 'bg-accent text-foreground',
          )}
          key={one}
          onClick={() => pick(one)}
          role="radio"
          type="button"
        >
          {one === 'local' ? 'Local' : 'Remote'}
        </button>
      ))}
    </div>
  )
}

/** The tracked repositories, as a plain line when one is tracked and as a menu when there are more. */
export function Repos({
  repos,
  shown,
  pick,
}: {
  repos: History['repos']
  shown?: string
  pick: (path: string) => void
}) {
  const current = repos.find((repo) => repo.path === shown) ?? repos[0]
  if (!current) return null
  const label = (
    <>
      <span className="max-w-[45%] shrink-0 truncate text-[12px] text-foreground/90">
        {current.name}
      </span>
      <span
        className="min-w-0 truncate font-mono text-[10px] text-muted-foreground/70"
        title={current.path}
      >
        {short(current.path)}
      </span>
    </>
  )
  if (repos.length < 2)
    return (
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5" data-git-repo-line>
        {label}
      </span>
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Repository: ${current.name}`}
          className="flex min-w-0 flex-1 cursor-pointer items-baseline gap-1.5 rounded-sm text-left hover:text-foreground data-[state=open]:bg-accent"
          data-git-repo-pick
          type="button"
        >
          {label}
          <ChevronDownIcon className="size-2.5 shrink-0 self-center text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="font-mono">
        <DropdownMenuRadioGroup value={current.path} onValueChange={pick}>
          {repos.map((repo) => (
            <DropdownMenuRadioItem className="text-xs break-all" key={repo.path} value={repo.path}>
              {repo.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The one line above the list: the ref this side reads, and how many commits it has alone. */
function RefsLine({ data, side }: { data: History; side: HistorySide }) {
  const count = side === 'local' ? data.ahead : data.behind
  const name =
    side === 'local'
      ? [data.branch ?? 'HEAD', data.upstream].filter(Boolean).join(' → ')
      : data.upstream
  if (!name) return null
  return (
    <div className="flex items-center gap-2 border-b border-border/60 px-3 py-1.5 font-mono text-[10.5px] text-muted-foreground/70">
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {count !== undefined && count > 0 && (
        <span className={side === 'local' ? 'shrink-0 text-brand' : 'shrink-0 text-warning'}>
          {count} {side === 'local' ? 'ahead' : 'behind'}
        </span>
      )}
    </div>
  )
}

/** A quiet line in place of the list: why nothing is here, and what to do about it. */
function Quiet({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p
      className="px-3 py-2 text-[11.5px] leading-relaxed text-muted-foreground"
      data-git-quiet={testId}
    >
      {children}
    </p>
  )
}

/** Why no commit can be listed at all: nothing tracked, a folder Git does not hold, or a repository with no commit. */
function Empty({ empty, path }: { empty: NonNullable<History['empty']>; path?: string }) {
  if (empty === 'no-tracked')
    return (
      <Quiet testId="no-tracked">
        No repository is tracked. Add folders to <code>trackedRepos</code> in the project's{' '}
        <code>.ultimate/settings.json</code>.
      </Quiet>
    )
  if (empty === 'no-commits')
    return <Quiet testId="no-commits">This repository has no commit yet.</Quiet>
  return (
    <Quiet testId="not-a-repository">
      Git does not find a repository at <code>{path}</code>.
    </Quiet>
  )
}

/** The last answer the panel drew, and the repository and side it was for. */
export type Kept = { path: string | null; side: HistorySide; data: History }

/**
 * The answer of the same repository and side as the one the panel shows now, else undefined. Load more asks for a
 * larger count, which is a read of its own: without this the list would go while the next page arrives.
 */
export function keptFor(
  kept: Kept | undefined,
  wanted: { path: string | null; side: HistorySide },
): History | undefined {
  if (!kept || kept.path !== wanted.path || kept.side !== wanted.side) return undefined
  return kept.data
}

/**
 * The panel: a row per commit, newest first, with the lanes of the merges; the reasoning of an empty side or of an
 * unreadable one; and Load more, which reads the next page. It reads nothing while the panel is closed, also on a
 * phone, where the overlay keeps it mounted.
 */
export function GitPanel() {
  const [stored, setStored] = useExtensionUiState<PanelState>('panel', INITIAL)
  const { open } = usePanels()
  const now = useNow(60_000, open)
  const read = useAction(HistoryAction, stored, {
    every: 30_000,
    enabled: open,
    onError: () => {},
  })
  const drawn = useRef<Kept | undefined>(undefined)
  if (read.data) drawn.current = { path: stored.path, side: stored.side, data: read.data }
  const data = read.data ?? keptFor(drawn.current, stored)
  const side = stored.side
  const pickSide = (next: HistorySide) => setStored({ ...stored, side: next, count: undefined })
  const pickRepo = (path: string) => setStored({ ...stored, path, count: undefined })
  const more = () =>
    setStored({
      ...stored,
      count: (data?.commits.length ?? 0) + (data?.page ?? 0),
    })
  const graph = layoutLanes(data?.commits ?? [])
  return (
    <div className="pb-2" data-git-panel>
      {data?.empty === 'no-tracked' ? (
        <Empty empty="no-tracked" />
      ) : (
        <div className="flex items-center gap-2 border-b border-border/60 py-1.5 pr-2 pl-3">
          {data && <Repos pick={pickRepo} repos={data.repos} shown={data.path} />}
          {data?.empty === undefined && <Sides pick={pickSide} side={side} />}
        </div>
      )}
      {data?.empty !== undefined && data.empty !== 'no-tracked' && (
        <Empty empty={data.empty} path={data.path} />
      )}
      {read.error && (
        <Quiet testId="error">
          <span className="text-error">{read.error.message}</span>
        </Quiet>
      )}
      {data && data.empty === undefined && (
        <>
          <RefsLine data={data} side={side} />
          {data.note !== undefined && <Quiet testId="note">{data.note}</Quiet>}
          {data.commits.length > 0 && (
            <ol>
              {data.commits.map((commit, index) => (
                <CommitRow
                  commit={commit}
                  key={commit.sha}
                  lane={graph.rows[index]}
                  now={now}
                  side={side}
                  width={graph.width}
                />
              ))}
            </ol>
          )}
          {data.more && (
            <div className="px-3 pt-1">
              <Button
                className="h-7 w-full text-[11px] font-normal text-muted-foreground"
                data-git-more
                onClick={more}
                size="sm"
                type="button"
                variant="ghost"
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
