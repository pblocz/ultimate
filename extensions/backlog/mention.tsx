import type { ReactNode } from 'react'
import { parseTaskMention, taskIdOf, taskMentionHref } from '@/components/ai/mentions'
import { useAction, useExtensionUiState, useUltimate } from '@/sdk'
import { BoardAction } from './refs.ts'
import type { TaskSummary } from './refs.ts'

/** A task's first label, the one word a chip has room for, in the board card's own style. */
function TaskTag({ label }: { label: string }) {
  return (
    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-sans text-[10px] leading-none text-muted-foreground">
      {label}
    </span>
  )
}

/** The task an ID names, from the board the surface already reads, or undefined for an ID the ledger lacks. */
function useTask(id: string | undefined) {
  const query = useAction(BoardAction, null, { enabled: id !== undefined, every: 60_000 })
  const board = query.data?.state === 'ready' ? query.data.data : undefined
  return id ? board?.tasks.find((item) => item.id.toLowerCase() === id.toLowerCase()) : undefined
}

/**
 * A task as its chip: its label, its title and the gray ID, the shape a conversation mention has, so a reader knows
 * what `ULT-15` is without leaving the message. Selecting it opens the task on the Backlog surface.
 */
function TaskChip({ task }: { task: TaskSummary }) {
  const { showSurface } = useUltimate()
  const [, setSelected] = useExtensionUiState<string | null>('selected', null)
  return (
    <a
      className="inline-flex max-w-[min(100%,26rem)] min-w-0 items-center gap-1.5 rounded-sm px-0.5 align-bottom text-[12px] leading-5 text-foreground no-underline transition-colors hover:bg-accent"
      data-task-mention={task.id}
      href={taskMentionHref(task.id)}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        setSelected(task.id)
        showSurface('backlog')
      }}
      title={`Open ${task.id}: ${task.title}`}
    >
      {task.labels.length > 0 && <TaskTag label={task.labels[0]} />}
      <span className="min-w-0 truncate">{task.title}</span>
      <span className="shrink-0 font-mono text-[11px] text-muted-foreground/70">{task.id}</span>
    </a>
  )
}

/** A task ID in running text as its chip; an ID the ledger does not hold stays its text. */
export function TaskMentionLink({
  href,
  core,
}: {
  href: string
  children: ReactNode
  core: ReactNode
}) {
  const task = useTask(parseTaskMention(href))
  return task ? <TaskChip task={task} /> : core
}

/**
 * A task ID written as inline code as its chip: a person and an agent both write `ULT-15` that way, and a code span
 * that holds anything else keeps its code.
 */
export function TaskInlineCode({ code, core }: { code: string; core: ReactNode }) {
  const task = useTask(taskIdOf(code.trim()))
  return task ? <TaskChip task={task} /> : core
}
