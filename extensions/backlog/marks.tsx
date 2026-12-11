/**
 * A task's place in the ledger, as the meta row of its card and of its detail view shows it: how many tasks it groups,
 * and how much of what it waits on is done. A task with neither shows no mark.
 */
import { CornerDownRightIcon, Link2Icon } from 'lucide-react'
import type { TaskRelations } from './refs.ts'

/** The child arrow reads apart from the list-checks icon of the criteria count at 12 pixels, and so does the chain. */
export function TaskMarks({ relations }: { relations?: TaskRelations }) {
  if (!relations) return null
  const { subtasks, dependencies, dependenciesDone } = relations
  return (
    <>
      {subtasks > 0 && (
        <span className="inline-flex items-center gap-1" title="Subtasks">
          <CornerDownRightIcon className="size-3" />
          {subtasks}
          <span className="sr-only"> subtasks</span>
        </span>
      )}
      {dependencies > 0 && (
        <span className="inline-flex items-center gap-1" title="Dependencies complete">
          <Link2Icon className="size-3" />
          {dependenciesDone}/{dependencies}
          <span className="sr-only"> dependencies complete</span>
        </span>
      )}
    </>
  )
}
