/** A subagent's run name: its label, model and whether `subagent start` made it on the fly. */
import { WandSparklesIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDocOf } from '@/sdk'
import { RunsDoc } from './refs.ts'
import type { Run } from './refs.ts'

/** What child `id` was started on, its model id and whether it was made on the fly; undefined for other conversations. */
export function useRun(id: number | undefined): Run | undefined {
  const runs = useDocOf(1, RunsDoc)
  return id === undefined ? undefined : runs?.[String(id)]
}

/**
 * A child's name as rows and cards show it: its label, then the model it was started on, muted, and a wand when
 * `subagent start` made it on the fly rather than from a definition.
 */
export function RunName({ id, label }: { id: number | undefined; label: ReactNode }) {
  const run = useRun(id)
  return (
    <>
      {run?.adhoc && (
        <WandSparklesIcon
          aria-label="Made on the fly"
          className="mr-1 inline size-3 shrink-0 align-[-2px] text-muted-foreground"
        >
          <title>Made on the fly, without a definition</title>
        </WandSparklesIcon>
      )}
      {label}
      {run?.model && <span className="text-muted-foreground/70"> · {run.model}</span>}
    </>
  )
}
