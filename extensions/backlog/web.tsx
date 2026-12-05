import {
  ArrowDownIcon,
  ArrowLeftIcon,
  CheckIcon,
  CircleAlertIcon,
  Columns3Icon,
  FlagIcon,
  ListChecksIcon,
} from 'lucide-react'
import { useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { MessageResponse } from '@/components/ai/message'
import { Button } from '@/components/ui/button'
import {
  cn,
  Conversation,
  defineWebExtension,
  Dock,
  Header,
  StatusLine,
  useAction,
  useExtensionUiState,
  useUltimate,
} from '@/sdk'
import { TaskInlineCode, TaskMentionLink } from './mention.tsx'
import { BoardAction, TaskAction } from './refs.ts'
import type { Board, ChecklistItem, Milestone, ReadError, TaskSummary } from './refs.ts'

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

function Milestones({ items }: { items: Milestone[] }) {
  return (
    <section aria-labelledby="backlog-milestones" className="mt-6">
      <h2 className="section-label mb-2" id="backlog-milestones" tabIndex={-1}>
        Milestones
      </h2>
      {items.length === 0 ? (
        <p className="rounded-lg border border-border/70 bg-card/40 px-3 py-3 text-[12px] text-muted-foreground">
          No milestones yet.
        </p>
      ) : (
        <ul className="grid gap-2 @min-[36rem]:grid-cols-2 @min-[64rem]:grid-cols-3">
          {items.map(({ id, title, done, total }) => (
            <li
              className="min-w-0 rounded-lg border border-border/70 bg-card/40 px-3 py-3"
              key={id}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-medium wrap-anywhere">{title}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {done}/{total} done
                </span>
              </div>
              <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function TaskMeta({ task, milestone }: { task: TaskSummary; milestone?: string }) {
  const ac = `${task.acceptanceCriteriaCompleted}/${task.acceptanceCriteriaCount}`
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1" title="Acceptance criteria complete">
        <ListChecksIcon className="size-3" />
        {ac}
        <span className="sr-only"> acceptance criteria complete</span>
      </span>
      {milestone && (
        <span className="inline-flex min-w-0 items-start gap-1">
          <FlagIcon className="mt-0.5 size-3 shrink-0" />
          <span className="wrap-anywhere">{milestone}</span>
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

function Card({
  task,
  milestone,
  open,
  restoreFocus,
}: {
  task: TaskSummary
  milestone?: string
  open: () => void
  restoreFocus: (button: HTMLButtonElement | null) => void
}) {
  return (
    <button
      className="block w-full cursor-pointer rounded-md border border-border/70 bg-card px-2.5 py-2 text-left outline-none hover:border-brand/50 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring"
      onClick={open}
      ref={restoreFocus}
      type="button"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] text-muted-foreground">{task.id}</span>
        {task.priority && <Priority value={task.priority} />}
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
        <TaskMeta task={task} milestone={milestone} />
      </span>
    </button>
  )
}

const milestoneName = (id: string | null, items: Milestone[]) =>
  id ? (items.find((item) => item.id === id)?.title ?? id) : undefined

function BoardView({
  board,
  open,
  restoreFocus,
}: {
  board: Board
  open: (id: string) => void
  restoreFocus: (id: string, button: HTMLButtonElement | null) => void
}) {
  const { tasks, statuses, milestones } = board
  return (
    <>
      {tasks.length === 0 ? (
        <Notice title="No tasks yet">The ledger is available, but it has no tasks.</Notice>
      ) : (
        <div
          className="flex flex-col gap-2 @min-[42rem]:flex-row @min-[42rem]:items-start @min-[42rem]:overflow-x-auto @min-[42rem]:pb-2"
          aria-label="Tasks by status"
          role="group"
        >
          {statuses.map((status) => {
            const cards = tasks.filter((task) => task.status === status)
            return (
              <section
                className="rounded-lg border border-border/70 bg-card/40 @min-[42rem]:min-h-32 @min-[42rem]:min-w-40 @min-[42rem]:flex-1"
                key={status}
              >
                <h2 className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-2 section-label">
                  <span className="wrap-anywhere">{status}</span>
                  <span className="rounded bg-muted px-1.5 py-px font-mono text-[10px] text-muted-foreground">
                    {cards.length}
                  </span>
                </h2>
                {cards.length === 0 ? (
                  <p className="px-3 py-3 text-[12px] text-muted-foreground">No tasks</p>
                ) : (
                  <ul className="grid gap-1.5 p-1.5">
                    {cards.map((task) => (
                      <li className="min-w-0" key={task.id}>
                        <Card
                          milestone={milestoneName(task.milestone, milestones)}
                          open={() => open(task.id)}
                          restoreFocus={(button) => restoreFocus(task.id, button)}
                          task={task}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
      <Milestones items={milestones} />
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
}: {
  id: string
  board?: Board
  live: boolean
  back: () => void
}) {
  const query = useAction(TaskAction, id, {
    enabled: live,
    on: board?.revision,
    onError: showErrorInline,
  })
  const result = query.data
  const task = result?.state === 'ready' ? result.data : undefined
  const summary = task ?? board?.tasks.find((item) => item.id === id)
  return (
    <article className="mx-auto max-w-3xl pb-2">
      <Button className="-ml-2 mb-2" onClick={back} size="sm" variant="ghost">
        <ArrowLeftIcon /> Back to board
      </Button>
      <div className="mb-4">
        <div className="mb-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span>{id}</span>
          {summary?.status && (
            <span className="rounded bg-muted px-1.5 py-0.5">{summary.status}</span>
          )}
          {summary?.priority && <Priority value={summary.priority} />}
        </div>
        <h1
          className="mb-2 text-xl leading-tight font-semibold wrap-anywhere outline-none"
          ref={focusHeading}
          tabIndex={-1}
        >
          {summary?.title ?? id}
        </h1>
        {summary && (
          <TaskMeta
            task={summary}
            milestone={milestoneName(summary.milestone, board?.milestones ?? [])}
          />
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
              <DetailText text={task.comments.join('\n\n')} />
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
  const live = useUltimate().surface === 'backlog' && visible
  const [selected, setSelected] = useExtensionUiState<string | null>('selected', null)
  const returnFocus = useRef<string | null>(null)
  const query = useAction(BoardAction, null, {
    enabled: live,
    every: 2000,
    onError: showErrorInline,
  })
  const result = query.data
  const board = result?.state === 'ready' ? result.data : undefined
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
              />
            ) : (
              <>
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h1 className="text-lg leading-tight font-semibold">Task board</h1>
                    {board && (
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {board.tasks.length} {board.tasks.length === 1 ? 'task' : 'tasks'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                    {!!board?.milestones.length && (
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 hover:bg-accent hover:text-foreground"
                        onClick={showMilestones}
                        type="button"
                      >
                        Milestones <ArrowDownIcon className="size-3" />
                      </button>
                    )}
                    <span className="rounded-md border border-border/70 px-2 py-1 whitespace-nowrap">
                      Read only
                    </span>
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
                    open={setSelected}
                    restoreFocus={(id, button) => {
                      if (button && returnFocus.current === id) {
                        returnFocus.current = null
                        button.focus()
                      }
                    }}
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
      <StatusLine />
    </>
  )
}

export default defineWebExtension({
  link: TaskMentionLink,
  inlineCode: TaskInlineCode,
  surfaces: [
    {
      id: 'backlog',
      title: 'Backlog',
      icon: Columns3Icon,
      description: 'Read the task board, task details, and milestone progress',
      order: 51,
      component: Backlog,
    },
  ],
  commands: [
    { id: 'backlog.open', title: 'Open Backlog', run: (context) => context.showSurface('backlog') },
  ],
})
