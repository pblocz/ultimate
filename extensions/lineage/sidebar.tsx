/**
 * The lineage sidebar contributions: the In flight list of open branches, and the Earlier and Concluded lists of every
 * other top-level conversation no section claims.
 */
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  AllProvided,
  api,
  errorMessage,
  ParkedRuns,
  Provided,
  useDocOf,
  useNow,
} from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import {
  byInput,
  ConcludeAction,
  ConversationsListed,
  conversationState,
  hiddenConversationIds,
  ResumeAction,
  topOf,
  UnderRow,
  useLiveConversations,
  useShownId,
} from '@ultimate/ext/conversations/ui.tsx'
import type { KeptWork } from '@ultimate/ext/conversations/types.ts'
import { ConversationLogDoc, emptyConversationLog } from '@ultimate/lib/message-state.ts'
import { useShell, useSidebarState } from '@ultimate/ext/sidebar/ui.tsx'
import { SubagentFold, SubagentLines, useCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import { InFlight } from './root.tsx'
import type { Flight } from './root.tsx'
import { Row } from './rows.tsx'
import { BranchRow } from './ui.tsx'
import type { BranchRowInput, BranchRowService } from './ui.tsx'
import { ChevronRightIcon } from 'lucide-react'

const none: ReadonlySet<number> = new Set()

/**
 * The pending-work warning the Conclude dialog shows: the work a Conclude keeps, or the check's failure.
 */
export type ConcludeWarning = {
  id: number
  work?: KeptWork[]
  failure?: string
}

/** The text of the pending-work warning before a Conclude that keeps work or whose check failed. */
export function concludeWarningText(warning: ConcludeWarning) {
  if (warning.failure)
    return `Couldn't check #${warning.id}'s checkout: ${warning.failure}. Conclude anyway?`
  const work = warning.work
    ?.map((item) => {
      const parts = [
        item.uncommitted > 0
          ? `${item.uncommitted} uncommitted ${item.uncommitted === 1 ? 'file' : 'files'}`
          : undefined,
        item.unlanded > 0
          ? `${item.unlanded} unlanded ${item.unlanded === 1 ? 'commit' : 'commits'}`
          : undefined,
      ].filter(Boolean)
      return `#${item.id}${item.id !== warning.id ? ', a subagent,' : ''} has ${parts.join(' and ')}.`
    })
    .join(' ')
  return `${work ?? ''} Its checkout is kept until that work lands or is discarded.`
}

/**
 * Conclude `id` after the worktree owner's pending check: work it keeps shows the warning and concludes nothing yet;
 * without a provider the Conclude goes straight on.
 */
export async function concludeAfterPending(
  id: number,
  conclude: boolean,
  branch: Pick<BranchRowService, 'pending'> | undefined,
  handlers: {
    warn: (warning: ConcludeWarning | undefined) => void
    setError: (error: string | undefined) => void
    conclude: (id: number, conclude: boolean) => Promise<void>
  },
) {
  if (conclude && branch) {
    handlers.setError(undefined)
    try {
      const work = await branch.pending(id)
      if (work.length) {
        handlers.warn({ id, work })
        return
      }
    } catch (failure) {
      handlers.warn({ id, failure: errorMessage(failure) })
      // Unhandled ActionErrors become notices; the dialog still lets the user conclude.
      throw failure
    }
  }
  await handlers.conclude(id, conclude)
}

/** The shared data of the two lineage sidebar contributions. */
function useLineageBase(parked: ReadonlySet<number>, claimed: ReadonlySet<number>) {
  const { conversations, overview, working } = useLiveConversations(parked)
  const log = useDocOf(1, ConversationLogDoc) ?? emptyConversationLog
  const coordinator = useCoordinator()
  const ultimateId = coordinator?.id
  const actions = useShell()
  const shownId = useShownId()
  const shownTop = topOf(shownId, conversations)
  const now = useNow(60_000)
  const [concludedIds] = useSidebarState<number[]>('concluded', [])
  const [seen] = useSidebarState<Record<string, number>>('seen', {})
  const hiddenIds = hiddenConversationIds(conversations, concludedIds)
  const topLevel = conversations.filter(
    (conversation) =>
      conversation.parentConversationId === undefined &&
      conversation.id !== ROOT_CONVERSATION_ID &&
      !claimed.has(conversation.id),
  )
  const listable = topLevel.filter((conversation) => !hiddenIds.has(conversation.id)).toSorted(byInput)
  const hidden = topLevel
    .filter((conversation) => hiddenIds.has(conversation.id))
    .toSorted(byInput)
  const branchesBySource = new Map<number, ConversationSummary[]>()
  for (const conversation of topLevel.toSorted(byInput)) {
    if (!conversation.branchOf) continue
    const source = conversation.branchOf.conversationId
    branchesBySource.set(source, [...(branchesBySource.get(source) ?? []), conversation])
  }
  return {
    conversations,
    overview,
    working,
    log,
    ultimateId,
    actions,
    shownId,
    shownTop,
    now,
    seen,
    hiddenIds,
    topLevel,
    listable,
    hidden,
    branchesBySource,
  }
}

type LineageBase = ReturnType<typeof useLineageBase>

function branchInput(base: LineageBase): BranchRowInput {
  const listed = new Set(base.listable.map((conversation) => conversation.id))
  return {
    conversations: base.conversations.map((conversation) => ({
      ...conversation,
      working: base.working.has(conversation.id),
      listed: listed.has(conversation.id),
    })),
  }
}

/** The claimed conversation ids from every `conversations.listed` provider. */
function claimedIds(sets: readonly ReadonlySet<number>[]): ReadonlySet<number> {
  return new Set(sets.flatMap((set) => [...set]))
}

/** The In flight section: every open branch, newest input first. */
export function InFlightContribution() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => (
        <AllProvided input={null} point={ConversationsListed}>
          {(sets) => (
            <InFlightBody claimed={claimedIds(sets)} parked={parked ?? none} />
          )}
        </AllProvided>
      )}
    </Provided>
  )
}

function InFlightBody({
  parked,
  claimed,
}: {
  parked: ReadonlySet<number>
  claimed: ReadonlySet<number>
}) {
  const base = useLineageBase(parked, claimed)
  return (
    <Provided input={branchInput(base)} point={BranchRow}>
      {(branch) => <InFlightRows base={base} branch={branch} parked={parked} />}
    </Provided>
  )
}

function InFlightRows({
  base,
  branch,
  parked,
}: {
  base: LineageBase
  branch: BranchRowService | undefined
  parked: ReadonlySet<number>
}) {
  const conclude = useConcludeHandler(base, branch)
  const openBranches = base.listable
    .filter((conversation) => conversation.branchOf !== undefined)
    .filter((conversation) => branch?.open(conversation.id) ?? true)
    .toSorted(byInput)
  const flights: Flight[] = openBranches.map((open) => ({
    conversation: open,
    working: base.working.has(open.id),
    parked: parked.has(open.id),
    queued: branch?.queued(open.id),
    work: branch?.work(open.id),
    menu: branch?.menu(open.id),
    subagents: <SubagentLines conversation={open.id} />,
  }))
  return (
    <>
      {conclude.dialog}
      <InFlight
        flights={flights}
        now={base.now}
        onConclude={(id, concludeIt) => void conclude.requestConclude(id, concludeIt)}
        shownId={base.shownId}
      />
    </>
  )
}

/** The Earlier and Concluded folds of every top-level conversation no section claims. */
export function HistoryContribution() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => (
        <AllProvided input={null} point={ConversationsListed}>
          {(sets) => <HistoryBody claimed={claimedIds(sets)} parked={parked ?? none} />}
        </AllProvided>
      )}
    </Provided>
  )
}

function HistoryBody({
  parked,
  claimed,
}: {
  parked: ReadonlySet<number>
  claimed: ReadonlySet<number>
}) {
  const base = useLineageBase(parked, claimed)
  return (
    <Provided input={branchInput(base)} point={BranchRow}>
      {(branch) => <HistoryRows base={base} branch={branch} parked={parked} />}
    </Provided>
  )
}

function HistoryRows({
  base,
  branch,
  parked,
}: {
  base: LineageBase
  branch: BranchRowService | undefined
  parked: ReadonlySet<number>
}) {
  const [earlierOpen, setEarlierOpen] = useState(false)
  const [concludedOpen, setConcludedOpen] = useState(false)
  const conclude = useConcludeHandler(base, branch)
  const openBranches = base.listable
    .filter((conversation) => conversation.branchOf !== undefined)
    .filter((conversation) => branch?.open(conversation.id) ?? true)
    .toSorted(byInput)
  const rest = base.listable.filter((conversation) => !openBranches.includes(conversation))
  const earlier = rest.filter(
    (conversation) => !rest.some((source) => source.id === conversation.branchOf?.conversationId),
  )
  const concludedRows = base.hidden.filter(
    (conversation) =>
      !base.hidden.some((source) => source.id === conversation.branchOf?.conversationId),
  )
  if (earlier.length === 0 && concludedRows.length === 0) return null
  const listedIds = new Set(openBranches.map((conversation) => conversation.id))
  const row = (conversation: ConversationSummary) => {
    const recorded = base.seen[conversation.id]
    const derived = conversationState(
      {
        id: conversation.id,
        kind: 'other',
        runState: base.overview[conversation.id]?.runState,
        busy: conversation.busy,
        parked: parked.has(conversation.id),
        primary: base.ultimateId,
      },
      base.log,
    )
    // Queued input counts as working too; subagents working below it say so. A question to the user outranks both.
    const work =
      derived === 'waits'
        ? undefined
        : (base.working.get(conversation.id) ?? (derived === 'working' ? 'self' : undefined))
    return (
      <Row
        activity={base.overview[conversation.id]?.activity}
        concluded={base.hiddenIds.has(conversation.id)}
        conversation={conversation}
        draft={conversation.inputAt === undefined}
        feature={base.overview[conversation.id]?.feature}
        isolated={branch?.isolated(conversation.id) ?? false}
        menu={branch?.menu(conversation.id)}
        now={base.now}
        onConclude={(concludeIt) => void conclude.requestConclude(conversation.id, concludeIt)}
        shown={conversation.id === base.shownTop?.id}
        state={derived}
        unseen={
          recorded !== undefined &&
          (conversation.answerAt ?? 0) > recorded &&
          conversation.id !== base.shownId &&
          work === undefined
        }
        working={work}
      />
    )
  }
  const rowTree = (conversation: ConversationSummary, concluded: boolean) => {
    const ownBranches = (base.branchesBySource.get(conversation.id) ?? []).filter(
      (child) =>
        base.hiddenIds.has(child.id) === concluded && !listedIds.has(child.id),
    )
    return (
      <div key={conversation.id}>
        {row(conversation)}
        <SubagentFold conversation={conversation.id} />
        <UnderRow id={conversation.id} />
        {ownBranches.length > 0 && (
          <div className="ml-4 border-l border-border/60" data-branches-of={conversation.id}>
            {ownBranches.map((own) => rowTree(own, concluded))}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-px pt-3 pb-2" data-lineage-history>
      {conclude.dialog}
      {earlier.length > 0 && (
        <Collapsible className="pt-1" open={earlierOpen} onOpenChange={setEarlierOpen}>
          <CollapsibleTrigger className="group/earlier flex w-full cursor-pointer items-center gap-1 px-4 py-1 section-label outline-none hover:text-foreground">
            <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/earlier:rotate-90" />
            Earlier · {earlier.length}
          </CollapsibleTrigger>
          <CollapsibleContent
            aria-label="Earlier"
            role="region"
            className="flex flex-col gap-px pt-1"
          >
            {earlierOpen && earlier.map((conversation) => rowTree(conversation, false))}
          </CollapsibleContent>
        </Collapsible>
      )}
      {concludedRows.length > 0 && (
        <Collapsible className="pt-1" open={concludedOpen} onOpenChange={setConcludedOpen}>
          <CollapsibleTrigger className="group/concluded flex w-full cursor-pointer items-center gap-1 px-4 py-1 section-label outline-none hover:text-foreground focus-visible:text-foreground">
            <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/concluded:rotate-90" />
            Concluded · {base.hidden.length}
          </CollapsibleTrigger>
          <CollapsibleContent
            aria-label="Concluded"
            className="flex flex-col gap-px pt-1"
            role="region"
          >
            {concludedOpen && concludedRows.map((conversation) => rowTree(conversation, true))}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  )
}

/** The Conclude warning dialog and its action, shared by the history and In-flight sections. */
function useConcludeHandler(base: LineageBase, branch: BranchRowService | undefined) {
  const actions = useShell()
  const [warning, setWarning] = useState<ConcludeWarning>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const setConclude = async (id: number, conclude: boolean) => {
    if (conclude) await api.action(ConcludeAction, { ids: [id] })
    else await api.action(ResumeAction, { ids: [id] })
    if (!conclude || !hiddenConversationIds(base.conversations, [id]).has(base.shownTop?.id ?? -1))
      return
    const index = base.listable.findIndex((conversation) => conversation.id === id)
    const subtree = hiddenConversationIds(base.conversations, [id])
    const next =
      base.listable.slice(index + 1).find((candidate) => !subtree.has(candidate.id)) ??
      base.listable.find((candidate) => !subtree.has(candidate.id))
    if (next) actions.switchConversation(next.id)
  }
  const requestConclude = (id: number, conclude: boolean) =>
    concludeAfterPending(id, conclude, branch, {
      warn: setWarning,
      setError,
      conclude: setConclude,
    })
  const dialog = (
    <Dialog
      open={!!warning}
      onOpenChange={(open) => {
        if (!open) setWarning(undefined)
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md" showCloseButton={false}>
        <div className="px-5 pt-5 pb-4">
          <DialogTitle className="text-[14px] font-medium">Conclude #{warning?.id}?</DialogTitle>
          <DialogDescription className="mt-2 text-[13px] leading-relaxed break-words">
            {warning && concludeWarningText(warning)}
          </DialogDescription>
          {error && <p className="mt-3 font-mono text-[12px] break-words text-error">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-border/70 bg-sidebar px-5 py-3">
          <Button onClick={() => setWarning(undefined)} size="sm" variant="ghost">
            Cancel
          </Button>
          <Button
            disabled={pending}
            size="sm"
            onClick={async () => {
              if (!warning) return
              setPending(true)
              try {
                await setConclude(warning.id, true)
                setWarning(undefined)
              } catch (failure) {
                setError(errorMessage(failure))
              } finally {
                setPending(false)
              }
            }}
          >
            {pending ? 'Concluding…' : 'Conclude'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
  return { requestConclude, dialog }
}
