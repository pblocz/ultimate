/**
 * The worktree state of branch rows, through `lineage.branch-row`: the isolate flag, the submission the lander holds,
 * whether the branch is open, the commits and edits line, the row menu items and the pending-work check.
 */
import { FileDiffIcon, GitBranchIcon } from 'lucide-react'
import { useState } from 'react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { api, Provided, useAction, useEvents } from '@/sdk'
import { useShell } from '@ultimate/ext/sidebar/ui.tsx'
import { Committed } from '@ultimate/ext/coding-tools/ui.tsx'
import type {
  BranchRowConversation,
  BranchRowInput,
  BranchRowService,
} from '@ultimate/ext/lineage/ui.tsx'
import { useWorkspaceIndex } from './data.tsx'
import { useLandings } from './landed.tsx'
import { CommitCount, Review } from './landing.tsx'
import { PendingAction, ProgressAction } from './refs.ts'
import type { Workspace, WorkspaceIndex } from './types.ts'
import { workOf } from './work.ts'
import type { Work } from './work.ts'

/** Uncommitted edits as "+ 4 edits", opening a review of them while something reviews. */
function Edits({ count, spec }: { count: number; spec: string }) {
  const label = `+ ${count} edit${count === 1 ? '' : 's'}`
  return (
    <Provided input={spec} point={Review}>
      {(open) =>
        open ? (
          <button
            className="shrink-0 cursor-pointer hover:text-foreground hover:underline"
            onClick={open}
            title="Review uncommitted changes"
            type="button"
          >
            {label}
          </button>
        ) : (
          <span className="shrink-0">{label}</span>
        )
      }
    </Provided>
  )
}

/** The commits and edits line of an open branch: commits not yet on its target, and uncommitted edits. */
function WorkLine({ work }: { work?: Work }) {
  if (!work) return null
  return (
    <>
      {work.commits && <CommitCount count={work.commits.count} range={work.commits.spec} />}
      {work.edits && <Edits count={work.edits.count} spec={work.edits.spec} />}
    </>
  )
}

/** The row menu's worktree items: Workspace details and, for a checkout, Review changes. */
function BranchMenuItems({ id, workspace }: { id: number; workspace?: Workspace }) {
  const actions = useShell()
  if (!workspace) return null
  return (
    <>
      <DropdownMenuItem
        className="cursor-pointer text-[12.5px]"
        onSelect={() => {
          actions.switchConversation(id)
          actions.openPanel('info')
        }}
      >
        <GitBranchIcon />
        Workspace details
      </DropdownMenuItem>
      {workspace.state !== 'removed' && (
        <Provided input={`branch:${workspace.branch}`} point={Review}>
          {(open) =>
            open && (
              <DropdownMenuItem className="cursor-pointer text-[12.5px]" onSelect={() => open()}>
                <FileDiffIcon />
                Review changes
              </DropdownMenuItem>
            )
          }
        </Provided>
      )}
    </>
  )
}

/**
 * Each open branch's work so far, read once for all of them. It is read again only when something can have changed it:
 * an agent commits (`coding-tools.committed`), a worktree changes in the index, or a branch's run ends (edits happen in
 * runs). Never on a timer, nor when a run starts: each read runs git per worktree on the host.
 */
function useFlightWork(branches: readonly BranchRowConversation[], index: WorkspaceIndex) {
  const ids = branches
    .filter((branch) => index.items[String(branch.id)]?.state === 'ready')
    .map((branch) => branch.id)
  // A worktree becoming ready or going changes `ids`, which refetches by itself.
  const commit = useEvents({ events: [Committed], limit: 1 })?.[0]?.id
  const busy = branches.filter((branch) => branch.busy).map((branch) => branch.id)
  // Counts the runs that ended: a branch that was working is not anymore.
  const [runs, setRuns] = useState({ busy, ended: 0 })
  if (busy.join() !== runs.busy.join())
    setRuns({
      busy,
      ended: runs.ended + (runs.busy.some((id) => !busy.includes(id)) ? 1 : 0),
    })
  const progress = useAction(
    ProgressAction,
    { ids },
    { enabled: ids.length > 0, onError: () => {}, on: [commit, runs.ended] },
  )
  const byId = new Map((progress.data ?? []).map((item) => [item.id, item]))
  return new Map(
    branches.map((branch) => [
      branch.id,
      workOf(branch.id, index.items[String(branch.id)]?.branch, byId.get(branch.id)),
    ]),
  )
}

/** When branch `id` last landed: its latest landed submission's last step. */
function landedAt(index: WorkspaceIndex, id: number) {
  let at: number | undefined
  for (const result of Object.values(index.results))
    if (result.conversationId === id && result.outcome === 'landed')
      at = Math.max(at ?? 0, result.steps.at(-1)?.at ?? result.at)
  return at
}

/**
 * The worktree state the tree reads through `lineage.branch-row`: which conversations have a worktree, which branches
 * the lander holds or landed, the work of the open ones, their menu items and the work a Conclude keeps.
 */
export function useBranchRow(input: BranchRowInput): BranchRowService {
  const index = useWorkspaceIndex()
  const landings = useLandings()
  const inFlight = (conversation: BranchRowConversation) => {
    if (conversation.busy) return true
    if (index.queue.some((item) => item.conversationId === conversation.id)) return true
    const landed = landedAt(index, conversation.id)
    return landed === undefined || (conversation.inputAt ?? 0) > landed
  }
  const stillOpen = (conversation: BranchRowConversation) =>
    conversation.working ||
    !landings.some(
      (event) => event.from === conversation.id && (event.at ?? 0) >= (conversation.inputAt ?? 0),
    )
  const openFor = (conversation: BranchRowConversation) =>
    inFlight(conversation) && stillOpen(conversation)
  const openBranches = input.conversations.filter(
    (conversation) =>
      conversation.listed && conversation.branchOf !== undefined && openFor(conversation),
  )
  const work = useFlightWork(openBranches, index)
  return {
    isolated: (id) => index.items[String(id)] !== undefined,
    queued: (id) => {
      const item = index.queue.find((candidate) => candidate.conversationId === id)
      return item ? (item.state === 'landing' ? 'landing' : 'submitted') : undefined
    },
    open: (id) => {
      const conversation = input.conversations.find((candidate) => candidate.id === id)
      return conversation ? openFor(conversation) : true
    },
    work: (id) => {
      const branchWork = work.get(id)
      return branchWork ? <WorkLine work={branchWork} /> : undefined
    },
    menu: (id) => <BranchMenuItems id={id} workspace={index.items[String(id)]} />,
    pending: (id) => api.action(PendingAction, { ids: [id] }),
  }
}
