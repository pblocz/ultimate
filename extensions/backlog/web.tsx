import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  Columns3Icon,
  FlagIcon,
  GitBranchPlusIcon,
  ListChecksIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { MessageResponse } from '@/components/ai/message'
import { Button } from '@/components/ui/button'
import {
  api,
  cn,
  Conversation,
  defineWebExtension,
  Dock,
  errorMessage,
  Header,
  provide,
  StatusLine,
  useAction,
  useDocOf,
  useExtensionUiState,
  useUltimate,
} from '@/sdk'
import { store } from '@/sdk/client'
import { LandingCardAdditions } from '@ultimate/ext/workspaces/ui.tsx'
import type { LandingCardAdditionsInput } from '@ultimate/ext/workspaces/ui.tsx'
import { Confirm, NewMilestoneDialog, NewTaskDialog, StartBranchDialog, useWrite } from './actions.tsx'
import { TaskMarks } from './marks.tsx'
import { TaskInlineCode, TaskMentionLink } from './mention.tsx'
import {
  ArchiveTaskAction,
  AuditReportsDoc,
  BoardAction,
  EditTaskAction,
  RemoveMilestoneAction,
  TaskAction,
} from './refs.ts'
import type {
  Board,
  BoardTask,
  ChecklistItem,
  Milestone,
  ReadError,
  TaskRelations,
  TaskSummary,
  Workflow,
  WriteResult,
} from './refs.ts'

const subscribe = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

const errorTitles = {
  'missing-ledger': 'No ledger found',
  'missing-cli': 'Backlog CLI not found',
  failed: 'Could not read the backlog',
} satisfies Record<ReadError['state'], string>

function Notice({
  title,
  children,
  error,
  action,
}: {
  title: string
  children?: ReactNode
  error?: boolean
  action?: ReactNode
}) {
  const Icon = error ? CircleAlertIcon : Columns3Icon
  return (
    <div className="rounded-lg border border-border/70 bg-card/40 px-4 py-8 text-center">
      <div role="status">
        <Icon className="mx-auto mb-2 size-4 text-muted-foreground" />
        <p className="text-[13px] font-medium">{title}</p>
        {children && (
          <p className="mx-auto mt-1 max-w-md text-[12px] text-muted-foreground">{children}</p>
        )}
      </div>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

function ErrorNotice({ result, retry }: { result?: ReadError; retry: () => void }) {
  return (
    <Notice
      action={
        <Button onClick={retry} size="sm" variant="outline">
          Retry
        </Button>
      }
      error
      title={errorTitles[result?.state ?? 'failed']}
    >
      {result?.message ?? 'The server did not return the requested data.'}
    </Notice>
  )
}

/** The milestone a task names, as the board shows it: its title, or the ID the ledger no longer lists. */
type MilestoneRef = { label: string; missing: boolean }

function milestoneOf(id: string | null, items: Milestone[]): MilestoneRef | undefined {
  if (!id) return undefined
  const found = items.find((item) => item.id === id)
  return found ? { label: found.title, missing: false } : { label: id, missing: true }
}

function Milestones({
  items,
  onAdd,
  onWrote,
}: {
  items: Milestone[]
  onAdd: () => void
  onWrote: (result: WriteResult) => void
}) {
  return (
    <section aria-labelledby="backlog-milestones" className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="section-label" id="backlog-milestones" tabIndex={-1}>
          Milestones
        </h2>
        <Button onClick={onAdd} size="xs" type="button" variant="ghost">
          <PlusIcon />
          New milestone
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-border/70 bg-card/40 px-3 py-3 text-[12px] text-muted-foreground">
          No milestones yet.
        </p>
      ) : (
        <ul className="grid gap-2 @min-[36rem]:grid-cols-2 @min-[64rem]:grid-cols-3">
          {items.map((item) => (
            <MilestoneRow item={item} key={item.id} onWrote={onWrote} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** One milestone: its progress, and the removal it offers behind the row's own confirm step. */
function MilestoneRow({
  item: { title, done, total },
  onWrote,
}: {
  item: Milestone
  onWrote: (result: WriteResult) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const { pending, failure, run } = useWrite(onWrote)
  return (
    <li className="group/milestone min-w-0 rounded-lg border border-border/70 bg-card/40 px-3 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium wrap-anywhere">{title}</span>
        <span className="flex shrink-0 items-center gap-1">
          <span className="font-mono text-[11px] text-muted-foreground">
            {done}/{total} done
          </span>
          {!confirming && (
            <button
              aria-label={`Remove milestone ${title}`}
              className="cursor-pointer rounded-sm p-0.5 text-muted-foreground/60 opacity-0 transition-opacity group-hover/milestone:opacity-100 pointer-coarse:opacity-100 hover:text-error focus-visible:opacity-100"
              onClick={() => setConfirming(true)}
              type="button"
            >
              <Trash2Icon className="size-3" />
            </button>
          )}
        </span>
      </div>
      <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-brand"
          style={{ width: `${total ? (done / total) * 100 : 0}%` }}
        />
      </div>
      {confirming && (
        <div className="mt-2">
          <Confirm
            busy="Removing…"
            confirm="Remove"
            failure={failure}
            label={`Remove milestone ${title}`}
            onCancel={() => setConfirming(false)}
            onConfirm={() => run(() => api.action(RemoveMilestoneAction, { milestone: title }))}
            pending={pending}
            question={
              <>
                Remove <span className="font-medium">{title}</span>? It leaves the board and the
                ledger archives it. Its tasks stay and keep the milestone name they have, so each
                one points at a milestone the ledger no longer lists.
              </>
            }
          />
        </div>
      )}
    </li>
  )
}

/** A quiet chip that opens a list: the detail view's Status and Milestone choices. */
function ChipChoice({
  label,
  value,
  onChange,
  disabled,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <span className="relative inline-flex min-w-0 items-center">
      <select
        aria-label={label}
        className="min-w-0 cursor-pointer appearance-none rounded bg-muted py-0.5 pr-5 pl-1.5 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60"
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-1 size-3 text-muted-foreground" />
    </span>
  )
}

function TaskMeta({
  task,
  relations,
  milestone,
  children,
}: {
  task: TaskSummary
  relations?: TaskRelations
  milestone?: MilestoneRef
  /** The detail view's Milestone choice, in place of the read-only milestone text of a card. */
  children?: ReactNode
}) {
  const ac = `${task.acceptanceCriteriaCompleted}/${task.acceptanceCriteriaCount}`
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1" title="Acceptance criteria complete">
        <ListChecksIcon className="size-3" />
        {ac}
        <span className="sr-only"> acceptance criteria complete</span>
      </span>
      <TaskMarks relations={relations} />
      {children}
      {!children && milestone && (
        <span
          className="inline-flex min-w-0 items-start gap-1"
          title={milestone.missing ? `Milestone ${milestone.label} is not in the ledger` : undefined}
        >
          <FlagIcon className="mt-0.5 size-3 shrink-0" />
          {/* A milestone the ledger no longer lists keeps its ID, marked as the reference it is: nothing throws. */}
          <span
            className={cn(
              'wrap-anywhere',
              milestone.missing && 'underline decoration-dashed underline-offset-2 opacity-75',
            )}
          >
            {milestone.label}
          </span>
        </span>
      )}
    </span>
  )
}

function Priority({ value }: { value: string }) {
  return (
    <span
      className={cn(
        'rounded border px-1.5 py-px font-mono text-[10px] wrap-anywhere capitalize',
        value === 'high'
          ? 'border-brand/25 bg-brand/10 text-brand'
          : 'border-border/70 text-muted-foreground',
      )}
    >
      {value}
    </span>
  )
}

/**
 * The fill and text of a type's chip, in the box of the priority chip: one hue for each of the ledger's seven kinds.
 * `task` and a project's own type keep the neutral chip of a `Medium` priority, so the ledger's word still shows.
 */
const typeTints: Record<string, string> = {
  bug: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300',
  feature: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  enhancement: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300',
  chore: 'border-amber-500/35 bg-amber-500/14 text-amber-700 dark:text-amber-300',
  docs: 'border-teal-500/30 bg-teal-500/12 text-teal-700 dark:text-teal-300',
  spike: 'border-orange-500/35 bg-orange-500/12 text-orange-700 dark:text-orange-300',
  epic: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300',
}

function TypeChip({ value }: { value: string }) {
  return (
    <span
      className={cn(
        'rounded border px-1.5 py-px font-mono text-[10px] wrap-anywhere capitalize',
        typeTints[value.toLowerCase()] ?? 'border-border/70 text-muted-foreground',
      )}
      data-task-type={value}
    >
      {value}
    </span>
  )
}

/**
 * The statuses a branch starts from, as the board's workflow names them: the server's `parseBranchTask` accepts the same
 * two, on the status it reads. A task in another status, or before the board is read, has no branch to start.
 */
const startable = (status: string | undefined, workflow: Workflow | undefined) =>
  !!workflow && (status === workflow.refine || status === workflow.implement)

/** A text field and a native select look the same, as they do in the dialogs of this surface. */
const input =
  'h-8 min-w-0 rounded-md border border-input bg-transparent px-2.5 text-[13px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

/** How many cards a column shows before it offers the rest: the mock's six keep the board short. */
const CARD_LIMIT = 6

/** The words of a filter text: each must match, so a second word narrows the board. */
const wordsOf = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean)

/** Whether a task holds every word: in its ID, its title, a label or its milestone title. */
function holdsWords(task: BoardTask, words: string[], milestone: MilestoneRef | undefined) {
  const text = [task.id, task.title, ...task.labels, milestone?.label ?? ''].join(' ').toLowerCase()
  return words.every((word) => text.includes(word))
}

/** Whether a task is in the milestone the choice names: every one, none, or the one milestone. */
function inMilestone(task: BoardTask, milestone: string) {
  if (milestone === '') return true
  if (milestone === 'none') return task.milestone === null
  return task.milestone === milestone
}

/** The date a task takes its place in the sort: its last change, or its creation while it never changed. */
const changedAt = (task: BoardTask) => Date.parse(task.updatedAt ?? task.createdAt)

/**
 * The tasks the board shows, in the chosen order: the text and the milestone choice both apply. The choice is `''`
 * for every milestone, `'none'` for a task without one, and a milestone ID otherwise. Tasks with the same date keep
 * the ledger order, because the sort is stable.
 */
function matchingTasks(
  tasks: BoardTask[],
  milestones: Milestone[],
  text: string,
  milestone: string,
  sort: string,
) {
  const words = wordsOf(text)
  const direction = sort === 'oldest' ? 1 : -1
  return tasks
    .filter(
      (task) =>
        inMilestone(task, milestone) &&
        holdsWords(task, words, milestoneOf(task.milestone, milestones)),
    )
    .toSorted((a, b) => direction * (changedAt(a) - changedAt(b)))
}

/**
 * What the board keeps while it is open: the filter, the sort, and the columns that show all their cards. The chosen
 * tab, the folded columns and the sort outlive the surface, since they are the way back into a long board. The filter
 * does not: a stale filter would hide tasks for a reason the person no longer sees.
 */
function useBoardView(statuses: string[]) {
  const [text, setText] = useState('')
  const [milestone, setMilestone] = useState('')
  const [expanded, setExpanded] = useState<string[]>([])
  const [tab, setTab] = useExtensionUiState<string>('tab', '')
  const [folded, setFolded] = useExtensionUiState<string[]>('folded', [])
  const [sort, setSort] = useExtensionUiState<string>('sort', 'newest')
  // A filter change returns each column to its first cards: the person asked for other tasks, not for more of these.
  const refilter = (apply: () => void) => {
    apply()
    setExpanded([])
  }
  return {
    text,
    milestone,
    sort,
    /** The status a phone shows: the chosen one, else the ledger's first, so a fresh board shows its first status. */
    chosen: statuses.includes(tab) ? tab : (statuses[0] ?? ''),
    expanded,
    folded,
    setText: (next: string) => refilter(() => setText(next)),
    setMilestone: (next: string) => refilter(() => setMilestone(next)),
    setSort,
    choose: setTab,
    toggleFold: (status: string) =>
      setFolded(
        folded.includes(status) ? folded.filter((name) => name !== status) : [...folded, status],
      ),
    expand: (status: string) => setExpanded([...expanded, status]),
  }
}

type BoardViewState = ReturnType<typeof useBoardView>

/** Where a status column sits on the page, in viewport pixels: the drag finds the column under the pointer from these. */
type ColumnBounds = { status: string; left: number; top: number; right: number; bottom: number }

/** How far the pointer moves before a press on a card becomes a drag, so a plain click still opens the task. */
const DRAG_THRESHOLD = 4

/** The bounds of each status column the layout shows: a column the phone layout hides has none. */
function columnBounds(
  statuses: string[],
  elements: Map<string, HTMLElement | null>,
): ColumnBounds[] {
  return statuses.flatMap((status) => {
    const rect = elements.get(status)?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return []
    return [{ status, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }]
  })
}

/** The status of the column under the pointer, when it is another column than the card's own. */
function dropTargetAt(bounds: ColumnBounds[], from: string, x: number, y: number) {
  const box = bounds.find(
    (item) => x >= item.left && x <= item.right && y >= item.top && y <= item.bottom,
  )
  if (!box || box.status === from) return null
  return box.status
}

/** A card that is being dragged follows the pointer with a small tilt and a shadow. */
type DragView = {
  task: BoardTask
  milestones: Milestone[]
  x: number
  y: number
  /** The status column under the pointer that would take the drop, or null over its own column or none. */
  over: string | null
}

function Card({
  task,
  milestone,
  open,
  onStart,
  onPointerDown,
  faded,
  restoreFocus,
}: {
  task: BoardTask
  milestone?: MilestoneRef
  open: () => void
  onStart?: (task: TaskSummary) => void
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void
  /** The card that is being dragged stays in its column, faded. */
  faded?: boolean
  restoreFocus: (button: HTMLButtonElement | null) => void
}) {
  return (
    <div
      className={cn(
        'group/card relative rounded-md border border-border/70 bg-card transition-colors hover:border-brand/50 hover:bg-accent/50 focus-within:border-brand/50',
        faded && 'opacity-40',
      )}
      data-card={task.id}
    >
      <button
        className={cn(
          'block w-full cursor-pointer rounded-md px-2.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[42rem]:touch-none',
          // The branch control of the ID row takes the space its lines would reach.
          onStart && 'pr-9',
        )}
        data-open-task={task.id}
        onClick={open}
        onPointerDown={onPointerDown}
        ref={restoreFocus}
        type="button"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">{task.id}</span>
          <span className="flex flex-wrap items-center justify-end gap-1">
            {task.type && <TypeChip value={task.type} />}
            {task.priority && <Priority value={task.priority} />}
          </span>
        </span>
        <span className="mt-1 block text-[13px] leading-snug font-medium wrap-anywhere">
          {task.title}
        </span>
        {task.labels.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-1">
            {task.labels.map((label) => (
              <span
                className="rounded bg-muted px-1.5 py-0.5 text-[10px] leading-none wrap-anywhere text-muted-foreground"
                key={label}
              >
                {label}
              </span>
            ))}
          </span>
        )}
        <span className="mt-2 block">
          <TaskMeta task={task} relations={task.relations} milestone={milestone} />
        </span>
      </button>
      {onStart && (
        <button
          aria-label={`Start branch for ${task.id}`}
          className="absolute top-1 right-1 grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground/70 transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => onStart(task)}
          type="button"
        >
          <GitBranchPlusIcon className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** The card the pointer carries while it drags: a small tilt and a shadow, in the column's width. */
function DragGhost({ drag }: { drag: DragView }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 w-56 max-w-[80vw] rotate-2 rounded-md shadow-xl"
      data-drag-card={drag.task.id}
      inert
      style={{ left: drag.x + 10, top: drag.y + 10 }}
    >
      <Card
        milestone={milestoneOf(drag.task.milestone, drag.milestones)}
        open={() => {}}
        restoreFocus={() => {}}
        task={drag.task}
      />
    </div>
  )
}

/** The filter above the columns: the text, the milestone choice, the sort choice, and the matching tasks against all. */
function FilterRow({
  view,
  milestones,
  matching,
  total,
}: {
  view: BoardViewState
  milestones: Milestone[]
  matching: number
  total: number
}) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <div className="relative w-full min-w-0 @min-[42rem]:w-auto @min-[42rem]:flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
        <input
          aria-label="Filter tasks"
          autoComplete="off"
          className={cn(input, 'w-full pl-7')}
          id="backlog-filter-text"
          onChange={(event) => view.setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') view.setText('')
          }}
          placeholder="filter tasks"
          type="text"
          value={view.text}
        />
      </div>
      <select
        aria-label="Milestone filter"
        className={cn(input, 'w-auto max-w-48 cursor-pointer font-mono text-[11.5px]')}
        id="backlog-filter-milestone"
        onChange={(event) => view.setMilestone(event.target.value)}
        value={view.milestone}
      >
        <option value="">All milestones</option>
        {milestones.map((item) => (
          <option key={item.id} value={item.id}>
            {item.title}
          </option>
        ))}
        <option value="none">No milestone</option>
      </select>
      <select
        aria-label="Sort tasks"
        className={cn(input, 'w-auto cursor-pointer font-mono text-[11.5px]')}
        id="backlog-filter-sort"
        onChange={(event) => view.setSort(event.target.value)}
        value={view.sort}
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
      </select>
      <span className="ml-auto font-mono text-[11px] text-muted-foreground">
        {matching} of {total} {total === 1 ? 'task' : 'tasks'}
      </span>
    </div>
  )
}

/** The status tabs a phone uses: one column at a time, each tab counting the tasks it holds. */
function StatusTabs({
  statuses,
  counts,
  chosen,
  onChoose,
}: {
  statuses: string[]
  counts: Record<string, number>
  chosen: string
  onChoose: (status: string) => void
}) {
  return (
    <div
      aria-label="Status"
      className="sticky top-0 z-10 -mx-3 mb-2 flex gap-1 overflow-x-auto border-b border-border/70 bg-background/95 px-3 py-2 backdrop-blur @min-[42rem]:hidden"
      role="tablist"
    >
      {statuses.map((status) => (
        <button
          aria-selected={chosen === status}
          className={cn(
            'flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[12px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            chosen === status
              ? 'bg-accent text-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )}
          data-count={counts[status] ?? 0}
          data-status={status}
          key={status}
          onClick={() => onChoose(status)}
          role="tab"
          type="button"
        >
          {status}
          <span className="rounded bg-muted px-1 py-px font-mono text-[10px]">
            {counts[status] ?? 0}
          </span>
        </button>
      ))}
    </div>
  )
}

/**
 * One status column: its header with the fold control, and the matching cards. A column shows its first cards, then
 * the number it holds back. At the wide layout a folded column is a narrow strip; a phone shows the tabs instead.
 */
function Column({
  status,
  cards,
  folded,
  expanded,
  chosen,
  milestones,
  workflow,
  open,
  onStart,
  onPointerDown,
  draggingId,
  dropTarget,
  registerColumn,
  onToggleFold,
  onExpand,
  restoreFocus,
}: {
  status: string
  cards: BoardTask[]
  folded: boolean
  expanded: boolean
  chosen: boolean
  milestones: Milestone[]
  workflow: Workflow
  open: (id: string) => void
  onStart: (task: TaskSummary) => void
  onPointerDown: (task: BoardTask, event: ReactPointerEvent<HTMLButtonElement>) => void
  /** The card the pointer drags, which stays faded in its own column. */
  draggingId: string | undefined
  /** The pointer drags a card over this column, which would move it here. */
  dropTarget: boolean
  registerColumn: (element: HTMLElement | null) => void
  onToggleFold: () => void
  onExpand: () => void
  restoreFocus: (id: string, button: HTMLButtonElement | null) => void
}) {
  const shown = expanded ? cards : cards.slice(0, CARD_LIMIT)
  const held = cards.length - shown.length
  return (
    <section
      className={cn(
        'flex-col rounded-lg border bg-card/40 transition-colors',
        dropTarget ? 'border-brand' : 'border-border/70',
        chosen ? 'flex' : 'hidden @min-[42rem]:flex',
        folded
          ? '@min-[42rem]:w-[34px] @min-[42rem]:flex-none'
          : '@min-[42rem]:min-w-40 @min-[42rem]:flex-1',
        '@min-[42rem]:min-h-32',
      )}
      data-count={cards.length}
      data-status={status}
      ref={registerColumn}
    >
      {folded && (
        <button
          aria-label={`Unfold ${status}`}
          className="hidden cursor-pointer flex-col items-center gap-2 py-2 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none @min-[42rem]:flex"
          onClick={onToggleFold}
          type="button"
        >
          <ChevronLeftIcon className="size-3 text-muted-foreground/70" />
          <span className="text-[11px] wrap-anywhere text-muted-foreground [writing-mode:vertical-rl]">
            {status}
          </span>
          <span className="rounded bg-muted px-1 py-px font-mono text-[10px] text-muted-foreground">
            {cards.length}
          </span>
        </button>
      )}
      <h2
        className={cn(
          'items-center justify-between gap-2 border-b border-border/70 px-3 py-2 section-label',
          // A phone shows the tabs instead, so it needs no header over the column.
          folded ? 'hidden' : 'hidden @min-[42rem]:flex',
        )}
      >
        <span className="wrap-anywhere">{status}</span>
        <span className="flex shrink-0 items-center gap-1">
          <span className="rounded bg-muted px-1.5 py-px font-mono text-[10px] text-muted-foreground">
            {cards.length}
          </span>
          <button
            aria-label={`Fold ${status}`}
            className="hidden cursor-pointer rounded-sm p-0.5 text-muted-foreground/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none @min-[42rem]:block"
            onClick={onToggleFold}
            type="button"
          >
            <ChevronRightIcon className="size-3" />
          </button>
        </span>
      </h2>
      {dropTarget && !folded && (
        <p className="border-b border-border/70 px-3 py-2 font-mono text-[11px] text-brand">
          Drop to move to {status}
        </p>
      )}
      {cards.length === 0 ? (
        <p
          className={cn(
            'px-3 py-3 text-[12px] text-muted-foreground',
            folded && '@min-[42rem]:hidden',
          )}
        >
          No tasks
        </p>
      ) : (
        <div className={cn('flex flex-col gap-1.5 p-1.5', folded && '@min-[42rem]:hidden')}>
          <ul className="flex flex-col gap-1.5">
            {shown.map((task) => (
              <li className="min-w-0" key={task.id}>
                <Card
                  faded={draggingId === task.id}
                  milestone={milestoneOf(task.milestone, milestones)}
                  open={() => open(task.id)}
                  onPointerDown={(event) => onPointerDown(task, event)}
                  onStart={startable(task.status, workflow) ? onStart : undefined}
                  restoreFocus={(button) => restoreFocus(task.id, button)}
                  task={task}
                />
              </li>
            ))}
          </ul>
          {held > 0 && (
            <button
              className="cursor-pointer rounded-sm px-1 py-1 text-left text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              onClick={onExpand}
              type="button"
            >
              show {held} more
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function BoardView({
  board,
  view,
  open,
  restoreFocus,
  onAddMilestone,
  onStart,
  onWrote,
}: {
  board: Board
  view: BoardViewState
  open: (id: string) => void
  restoreFocus: (id: string, button: HTMLButtonElement | null) => void
  onAddMilestone: () => void
  onStart: (task: TaskSummary) => void
  onWrote: (result: WriteResult) => void
}) {
  const { tasks, statuses, milestones } = board
  const matching = matchingTasks(tasks, milestones, view.text, view.milestone, view.sort)
  const columns = useRef(new Map<string, HTMLElement | null>())
  // A drag that ends suppresses the click the browser sends next, so a dropped card never opens the task.
  const suppressClick = useRef(false)
  const [dragging, setDragging] = useState<DragView | null>(null)
  const showTask = (id: string) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    open(id)
  }
  const writeStatus = (task: BoardTask, status: string) => {
    api
      .action(EditTaskAction, { id: task.id, status })
      .then(onWrote)
      .catch((error: unknown) => {
        store.notify({ level: 'error', message: errorMessage(error) })
      })
  }
  /**
   * A press on a card follows the pointer as a drag across the columns. A release over another column writes that
   * column's status; a release on its own column or outside every column writes nothing.
   */
  const startDrag = (task: BoardTask, event: ReactPointerEvent<HTMLButtonElement>) => {
    suppressClick.current = false
    if (event.button !== 0) return
    const bounds = columnBounds(statuses, columns.current)
    // The phone tab layout shows one column at a time, so no second column can take a drop.
    if (bounds.length < 2) return
    const startX = event.clientX
    const startY = event.clientY
    const pointerId = event.pointerId
    const session = { task, from: task.status, bounds, active: false }
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      const x = moveEvent.clientX
      const y = moveEvent.clientY
      if (!session.active) {
        if (Math.hypot(x - startX, y - startY) < DRAG_THRESHOLD) return
        session.active = true
      }
      moveEvent.preventDefault()
      setDragging({
        task,
        milestones,
        x,
        y,
        over: dropTargetAt(session.bounds, session.from, x, y),
      })
    }
    const finish = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      if (!session.active) return
      suppressClick.current = true
      setDragging(null)
      const target = dropTargetAt(session.bounds, session.from, upEvent.clientX, upEvent.clientY)
      if (target) writeStatus(task, target)
    }
    const cancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      if (!session.active) return
      suppressClick.current = true
      setDragging(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', cancel)
  }
  return (
    <>
      {tasks.length === 0 ? (
        <Notice title="No tasks yet">The ledger is available, but it has no tasks.</Notice>
      ) : (
        <>
          <FilterRow
            matching={matching.length}
            milestones={milestones}
            total={tasks.length}
            view={view}
          />
          <StatusTabs
            chosen={view.chosen}
            counts={Object.fromEntries(
              statuses.map((status) => [
                status,
                matching.filter((task) => task.status === status).length,
              ]),
            )}
            onChoose={view.choose}
            statuses={statuses}
          />
          <div
            aria-label="Tasks by status"
            className="flex flex-col gap-2 @min-[42rem]:flex-row @min-[42rem]:items-start @min-[42rem]:overflow-x-auto @min-[42rem]:pb-2"
            role="group"
          >
            {statuses.map((status) => (
              <Column
                cards={matching.filter((task) => task.status === status)}
                chosen={view.chosen === status}
                draggingId={dragging?.task.id}
                dropTarget={dragging?.over === status}
                expanded={view.expanded.includes(status)}
                folded={view.folded.includes(status)}
                key={status}
                milestones={milestones}
                onExpand={() => view.expand(status)}
                onPointerDown={startDrag}
                onStart={onStart}
                onToggleFold={() => view.toggleFold(status)}
                open={showTask}
                registerColumn={(element) => columns.current.set(status, element)}
                restoreFocus={restoreFocus}
                status={status}
                workflow={board.workflow}
              />
            ))}
          </div>
        </>
      )}
      {dragging && <DragGhost drag={dragging} />}
      <Milestones items={milestones} onAdd={onAddMilestone} onWrote={onWrote} />
    </>
  )
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border/70 py-4 first:border-0 first:pt-0 last:pb-0">
      <h2 className="section-label mb-2">{title}</h2>
      {children}
    </section>
  )
}

function Checklist({ items }: { items: ChecklistItem[] }) {
  if (!items.length) return <p className="text-[12px] text-muted-foreground">No items defined.</p>
  return (
    <ul className="space-y-2 text-[13px]">
      {items.map(({ index, text, checked }) => (
        <li className="flex items-start gap-2 wrap-anywhere" key={index}>
          <span
            className={cn(
              'mt-0.5 grid size-3.5 shrink-0 place-items-center rounded-[3px] border',
              checked ? 'border-brand/50 text-brand' : 'border-muted-foreground/60',
            )}
          >
            {checked && <CheckIcon className="size-3" />}
          </span>
          <span className="sr-only">{checked ? 'Complete: ' : 'Not complete: '}</span>
          <span className="min-w-0">{text}</span>
        </li>
      ))}
    </ul>
  )
}

function DetailText({ text }: { text: string }) {
  return (
    <MessageResponse className="text-[13px] wrap-anywhere" parseIncompleteMarkdown={false}>
      {text}
    </MessageResponse>
  )
}

const focusHeading = (element: HTMLHeadingElement | null) => element?.focus()
const showErrorInline = () => {} // The surface renders errors in context rather than as notices.

function DetailView({
  id,
  board,
  live,
  back,
  onEdit,
  onStart,
  onArchive,
}: {
  id: string
  board?: Board
  live: boolean
  back: () => void
  onEdit: (result: WriteResult) => void
  onStart: (task: TaskSummary) => void
  onArchive: (result: WriteResult) => void
}) {
  const query = useAction(TaskAction, id, {
    enabled: live,
    on: board?.revision,
    onError: showErrorInline,
  })
  const [archiving, setArchiving] = useState(false)
  const { pending, failure, run } = useWrite(onArchive)
  const {
    pending: statusPending,
    failure: statusFailure,
    run: runStatus,
  } = useWrite(onEdit)
  const {
    pending: milestonePending,
    failure: milestoneFailure,
    run: runMilestone,
  } = useWrite(onEdit)
  const result = query.data
  const task = result?.state === 'ready' ? result.data : undefined
  // The marks count both relations over the whole ledger, which only the board read has.
  const boardTask = board?.tasks.find((item) => item.id === id)
  const summary = task ?? boardTask
  const milestones = board?.milestones ?? []
  const recordedMilestone = summary?.milestone ?? ''
  const missingMilestone =
    recordedMilestone !== '' && !milestones.some((item) => item.id === recordedMilestone)
  return (
    <article className="mx-auto max-w-3xl pb-2">
      <Button className="-ml-2 mb-2" onClick={back} size="sm" variant="ghost">
        <ArrowLeftIcon /> Back to board
      </Button>
      <div className="mb-4">
        <div className="mb-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span>{id}</span>
          {summary?.status && (
            <ChipChoice
              disabled={statusPending || milestonePending}
              label="Status"
              onChange={(next) => {
                if (next === summary.status) return
                runStatus(() => api.action(EditTaskAction, { id, status: next }))
              }}
              value={summary.status}
            >
              {(board?.statuses ?? [summary.status]).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </ChipChoice>
          )}
          {summary?.type && <TypeChip value={summary.type} />}
          {summary?.priority && <Priority value={summary.priority} />}
          {summary && startable(summary.status, board?.workflow) && !archiving && (
            <Button
              aria-label={`Start branch for ${id}`}
              className="ml-auto text-muted-foreground hover:text-foreground"
              onClick={() => onStart(summary)}
              size="xs"
              type="button"
              variant="ghost"
            >
              <GitBranchPlusIcon />
              Start branch
            </Button>
          )}
          {summary && !archiving && (
            <Button
              aria-label={`Archive ${id}`}
              className={cn(
                'text-muted-foreground hover:text-error',
                !startable(summary.status, board?.workflow) && 'ml-auto',
              )}
              onClick={() => setArchiving(true)}
              size="xs"
              type="button"
              variant="ghost"
            >
              <ArchiveIcon />
              Archive
            </Button>
          )}
        </div>
        <h1
          className="mb-2 text-xl leading-tight font-semibold wrap-anywhere outline-none"
          ref={focusHeading}
          tabIndex={-1}
        >
          {summary?.title ?? id}
        </h1>
        {summary && (
          <TaskMeta relations={boardTask?.relations} task={summary}>
            <ChipChoice
              disabled={statusPending || milestonePending}
              label="Milestone"
              onChange={(next) =>
                runMilestone(() =>
                  api.action(EditTaskAction, { id, milestone: next === '' ? null : next }),
                )
              }
              value={recordedMilestone}
            >
              <option value="">None</option>
              {missingMilestone && <option value={recordedMilestone}>{recordedMilestone}</option>}
              {milestones.map((item) => (
                <option key={item.id} value={item.id}>
                  {`${item.id} ${item.title}`}
                </option>
              ))}
            </ChipChoice>
          </TaskMeta>
        )}
        {statusFailure && (
          <p className="mt-1 text-[12px] leading-snug text-error" role="alert">
            {statusFailure}
          </p>
        )}
        {milestoneFailure && (
          <p className="mt-1 text-[12px] leading-snug text-error" role="alert">
            {milestoneFailure}
          </p>
        )}
        {archiving && (
          <div className="mt-3">
            <Confirm
              busy="Archiving…"
              confirm="Archive"
              failure={failure}
              label={`Archive ${id}`}
              onCancel={() => setArchiving(false)}
              onConfirm={() => run(() => api.action(ArchiveTaskAction, { id }))}
              pending={pending}
              question={
                <>
                  Archive <span className="font-medium">{id}</span>? It leaves the board. The
                  ledger keeps its ID, its record and its links, and the Backlog CLI can restore
                  it.
                </>
              }
            />
          </div>
        )}
      </div>
      {query.error || (result && result.state !== 'ready') ? (
        <ErrorNotice
          result={result?.state === 'ready' ? undefined : result}
          retry={() => void query.refetch()}
        />
      ) : task ? (
        <div className="rounded-lg border border-border/70 bg-card/40 px-4 py-4">
          <DetailSection title="Description">
            {task.description ? (
              <DetailText text={task.description} />
            ) : (
              <p className="text-[12px] text-muted-foreground">No description.</p>
            )}
          </DetailSection>
          <DetailSection title="Acceptance criteria">
            <Checklist items={task.acceptanceCriteria} />
          </DetailSection>
          <DetailSection title="Definition of done">
            <Checklist items={task.definitionOfDone} />
          </DetailSection>
          {task.implementationPlan && (
            <DetailSection title="Implementation plan">
              <DetailText text={task.implementationPlan} />
            </DetailSection>
          )}
          <DetailSection title="Notes">
            {task.implementationNotes ? (
              <DetailText text={task.implementationNotes} />
            ) : (
              <p className="text-[12px] text-muted-foreground">No notes yet.</p>
            )}
          </DetailSection>
          <DetailSection title="Comments">
            {task.comments.length ? (
              <DetailText text={task.comments.map(({ body }) => body).join('\n\n')} />
            ) : (
              <p className="text-[12px] text-muted-foreground">No comments yet.</p>
            )}
          </DetailSection>
          {task.finalSummary && (
            <DetailSection title="Final summary">
              <DetailText text={task.finalSummary} />
            </DetailSection>
          )}
          {task.dependencies.length > 0 && (
            <DetailSection title="Dependencies">
              <p className="font-mono text-[12px] wrap-anywhere">{task.dependencies.join(', ')}</p>
            </DetailSection>
          )}
          {task.subtasks.length > 0 && (
            <DetailSection title="Subtasks">
              <p className="font-mono text-[12px] wrap-anywhere">{task.subtasks.join(', ')}</p>
            </DetailSection>
          )}
        </div>
      ) : (
        <Notice title="Task details will appear here." />
      )}
    </article>
  )
}

function showMilestones() {
  const heading = document.getElementById('backlog-milestones')
  const main = heading?.closest('main')
  if (!heading || !main) return
  heading.focus({ preventScroll: true })
  main.scrollTop += heading.getBoundingClientRect().top - main.getBoundingClientRect().top - 12
}

function Backlog() {
  const visible = useSyncExternalStore(subscribe, () => document.visibilityState === 'visible')
  const ultimate = useUltimate()
  const { showSurface, switchConversation } = ultimate
  const live = ultimate.surface === 'backlog' && visible
  const [selected, setSelected] = useExtensionUiState<string | null>('selected', null)
  const [creating, setCreating] = useState<'task' | 'milestone' | null>(null)
  // The task the Start branch dialog is open on: one dialog serves the card and the detail view.
  const [starting, setStarting] = useState<TaskSummary | null>(null)
  const returnFocus = useRef<string | null>(null)
  const boardHeading = useRef<HTMLHeadingElement | null>(null)
  const backToBoard = useRef(false)
  const query = useAction(BoardAction, null, {
    enabled: live,
    every: 2000,
    onError: showErrorInline,
  })
  const result = query.data
  const board = result?.state === 'ready' ? result.data : undefined
  const view = useBoardView(board?.statuses ?? [])
  // A write refreshes the board at once and reports the commit subject the write recorded.
  const wrote = (done: WriteResult) => {
    // oxlint-disable-next-line typescript/no-floating-promises -- a read reports failures and resolves undefined rather than rejecting.
    void query.refetch()
    // The subject is the write's own, so the notice says what the ledger recorded, not what the surface asked for.
    store.notify({
      level: 'info',
      message: `${done.subject} - ${done.commit ? `committed ${done.commit} on ${done.branch}` : 'nothing new to commit'}`,
    })
  }
  // Coming back from the detail view of a task the write removed: the board's title takes the focus its card had.
  useEffect(() => {
    if (selected || !backToBoard.current) return
    backToBoard.current = false
    boardHeading.current?.focus()
  }, [selected])
  // A started branch is the work the user asked for: the Board opens it on the Agent surface.
  const started = (id: number) => {
    setStarting(null)
    switchConversation(id)
    showSurface('agent')
  }
  return (
    <>
      <Header>
        <span className="flex items-center gap-1.5 text-[13px]">
          <Columns3Icon className="size-3.5 text-muted-foreground" /> Backlog
        </span>
      </Header>
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-auto" key={selected ?? 'board'}>
          <div className="@container mx-auto max-w-7xl px-3 py-4 md:px-5">
            {selected ? (
              <DetailView
                board={board}
                live={live}
                id={selected}
                back={() => {
                  returnFocus.current = selected
                  setSelected(null)
                }}
                onArchive={(done) => {
                  returnFocus.current = null
                  backToBoard.current = true
                  setSelected(null)
                  wrote(done)
                }}
                onEdit={wrote}
                onStart={setStarting}
              />
            ) : (
              <>
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h1
                      className="text-lg leading-tight font-semibold outline-none"
                      ref={boardHeading}
                      tabIndex={-1}
                    >
                      Task board
                    </h1>
                    {board && (
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {board.tasks.length} {board.tasks.length === 1 ? 'task' : 'tasks'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {!!board?.milestones.length && (
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={showMilestones}
                        type="button"
                      >
                        Milestones <ArrowDownIcon className="size-3" />
                      </button>
                    )}
                    <Button
                      disabled={!board}
                      onClick={() => setCreating('task')}
                      size="sm"
                      type="button"
                    >
                      <PlusIcon />
                      New task
                    </Button>
                  </div>
                </div>
                {query.error || (result && result.state !== 'ready') ? (
                  <ErrorNotice
                    result={result?.state === 'ready' ? undefined : result}
                    retry={() => void query.refetch()}
                  />
                ) : board ? (
                  <BoardView
                    board={board}
                    onAddMilestone={() => setCreating('milestone')}
                    onStart={setStarting}
                    onWrote={wrote}
                    open={setSelected}
                    restoreFocus={(id, button) => {
                      if (button && returnFocus.current === id) {
                        returnFocus.current = null
                        button.focus()
                      }
                    }}
                    view={view}
                  />
                ) : (
                  <Notice title="Tasks will appear here." />
                )}
              </>
            )}
          </div>
        </main>
        {/* At narrow widths the standard Dock would leave at most 110 px for the board on a 390 px phone. */}
        <div className="hidden shrink-0 lg:flex">
          <Dock>
            <Conversation variant="dock" />
          </Dock>
        </div>
      </div>
      <NewTaskDialog
        close={() => setCreating(null)}
        milestones={board?.milestones ?? []}
        onWrote={(done) => {
          wrote(done)
          if (done.task) setSelected(done.task)
        }}
        open={creating === 'task'}
        statuses={board?.statuses ?? []}
        types={board?.types ?? []}
      />
      <NewMilestoneDialog
        close={() => setCreating(null)}
        onWrote={wrote}
        open={creating === 'milestone'}
      />
      <StartBranchDialog
        close={() => setStarting(null)}
        onStarted={started}
        open={starting !== null}
        task={starting}
        workflow={board?.workflow}
      />
      <StatusLine />
    </>
  )
}

/**
 * The landing card's addition for a submission whose task audit passed with findings: each finding and each accepted
 * reason, on every card of that submission (the submitter and the entry it submitted at). Nothing for another one.
 */
export function useAuditFindings({ from, sourceEntry }: LandingCardAdditionsInput): ReactNode {
  const reports = useDocOf(from, AuditReportsDoc)
  const found = sourceEntry === undefined ? undefined : reports?.[String(sourceEntry)]
  if (!found?.findings.length) return null
  return (
    <div className="text-muted-foreground" data-audit={found.audit}>
      <p className="text-[11px]">
        Task audit #{found.audit} of {found.task} passed with findings
      </p>
      <ul className="space-y-0.5">
        {found.findings.map(({ subject, reason, accepted }, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- A finding has no id, and two can name the same file.
          <li className="break-words" key={index}>
            <span className="text-foreground/90">{subject}</span>{' '}
            <span className="font-sans text-[12.5px]">{reason}</span>
            {accepted && (
              <span className="font-sans text-[12.5px]">
                {' '}
                <span className="text-warning">Accepted:</span> {accepted}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default defineWebExtension({
  provides: [provide(LandingCardAdditions, useAuditFindings)],
  link: TaskMentionLink,
  inlineCode: TaskInlineCode,
  surfaces: [
    {
      id: 'backlog',
      title: 'Backlog',
      icon: Columns3Icon,
      description: 'Read the board and task details, and add or remove tasks and milestones',
      order: 51,
      component: Backlog,
    },
  ],
  commands: [
    { id: 'backlog.open', title: 'Open Backlog', run: (context) => context.showSurface('backlog') },
  ],
})
