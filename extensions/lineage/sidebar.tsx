import { BrainIcon, ChevronRightIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  AllProvided,
  api,
  cn,
  errorMessage,
  formatAgo,
  ParkedRuns,
  Provided,
  shortenPath,
  Slot,
  useConversationSummary,
  useConversations,
  useDocOf,
  useExtensions,
  useNow,
  useStore,
  useSystem,
  useTasks,
} from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import {
  ConcludeAction,
  hiddenConversationIds,
  ResumeAction,
  useOverview,
} from '@ultimate/ext/conversations/ui.tsx'
import type { Presence } from '@ultimate/ext/conversations/ui.tsx'
import {
  MessagesDoc,
  conversationState,
  emptyMessages,
  stateTone,
  stateWord,
} from '@ultimate/ext/messages/ui.tsx'
import type { ConversationState } from '@ultimate/ext/messages/ui.tsx'
import { StandingDoc, talkToCoordinator, useCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import type { KeptWork } from '@ultimate/ext/conversations/types.ts'
import {
  MemoryDoc,
  MEMORY_SURFACE,
  useOpenMemory,
} from '@ultimate/ext/memory/ui.tsx'
import { BranchRow, LanderRow, UltimateRow } from './ui.tsx'
import type {
  BranchRowConversation,
  BranchRowInput,
  BranchRowService,
  LanderRowInput,
  UltimateRowInput,
} from './ui.tsx'
import { InFlight } from './root.tsx'
import type { Flight } from './root.tsx'
import { Row, ChildRow, StandingRow, SubagentLine, standingStateOf } from './rows.tsx'
import { StandingPhase } from './phase.tsx'
import {
  UnderUltimate,
  UnderRow,
  Unlisted,
  useShell,
  useSidebarState,
} from '@ultimate/ext/sidebar/ui.tsx'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { topLevelRows } from './listed.ts'

/**
 * The project: one bar with its swatch, its folder name and path from home, and a brain with the project memory count
 * that opens Memory. The project's conversations sit below it.
 */
function Project() {
  const system = useSystem()
  const openMemory = useOpenMemory()
  // The memory button exists only while the memory extension's surface is installed.
  const memory = useExtensions().some((record) =>
    record.extension?.surfaces?.some((surface) => surface.id === MEMORY_SURFACE),
  )
  const surface = useShell().surface
  const shown = memory && surface === MEMORY_SURFACE
  const memories = useDocOf(ROOT_CONVERSATION_ID, MemoryDoc)?.memories ?? {}
  const root = system?.project.root
  return (
    <div
      aria-label="Project"
      className="mx-2 mt-1 mb-1 flex min-w-0 items-center gap-2.5 border-b border-border/70 pb-2"
      role="group"
    >
      <span
        aria-hidden
        className="h-8 w-[3px] shrink-0 rounded-full"
        data-project-swatch
        style={{ backgroundColor: projectSwatch(system?.project.name ?? '') }}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] leading-5 font-semibold text-foreground">
          {system?.project.name}
        </span>
        <span
          className="truncate font-mono text-[10px] leading-4 text-muted-foreground"
          title={root}
        >
          {root && shortenPath(root, { home: system?.machine.home })}
        </span>
      </span>
      {memory && (
        <button
          aria-current={shown ? 'page' : undefined}
          aria-label={`Open the project memory, ${Object.keys(memories).length} memories`}
          className={cn(
            'flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 font-mono text-[10px] text-muted-foreground outline-none hover:bg-sidebar-accent/50 hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring',
            shown &&
              'bg-sidebar-accent text-foreground hover:bg-sidebar-accent hover:text-foreground',
          )}
          data-project-memory={ROOT_CONVERSATION_ID}
          onClick={() => openMemory()}
          title="What every branch reads: the project's memory"
          type="button"
        >
          <BrainIcon className="size-3.5" />
          {Object.keys(memories).length}
        </button>
      )}
    </div>
  )
}

/**
 * A project's swatch colour: one hue from its folder name, from the cool half of the wheel so it never competes with the
 * status colours, and the same on every visit.
 */
function projectSwatch(name: string) {
  let hash = 0
  for (const character of name) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 360
  return `hsl(${190 + (hash % 90)} 55% 58%)`
}

/** The shown conversation, also while its snapshot is still on the way. */
const useShownId = () => useStore((state) => state.view?.conversation.id ?? state.requested)

/** The top-level conversation above `id` by parent links, or `id`'s own summary when it is top-level. */
function topOf(id: number | undefined, conversations: readonly ConversationSummary[]) {
  let current = conversations.find((conversation) => conversation.id === id)
  while (current?.parentConversationId !== undefined) {
    const parent = current.parentConversationId
    current = conversations.find((conversation) => conversation.id === parent)
  }
  return current
}

/** Why a top-level conversation is working: its own run, or only runs of conversations below it. */
function workingByTop(conversations: readonly ConversationSummary[]) {
  const working = new Map<number, 'self' | 'subagents'>()
  for (const conversation of conversations) {
    if (
      !conversation.busy ||
      (conversation.parentConversationId !== undefined && conversation.ownerTaskId === undefined)
    )
      continue
    const top = topOf(conversation.id, conversations)
    if (!top) continue
    working.set(top.id, top.id === conversation.id ? 'self' : (working.get(top.id) ?? 'subagents'))
  }
  return working
}

/** Siblings by latest input, newest first. */
const byInput = (a: ConversationSummary, b: ConversationSummary) =>
  (b.inputAt ?? 0) - (a.inputAt ?? 0) || b.id - a.id

/**
 * The lander and the current standing agents. The `agent` label only says a conversation started as one: after Clear
 * conversation the old one keeps it, so the standing index decides. Until the index streams, the label does.
 */
const pinned = (conversation: ConversationSummary, standing: ReadonlySet<number> | undefined) =>
  conversation.label === 'lander' ||
  (conversation.label === 'agent' &&
    conversation.parentConversationId === undefined &&
    conversation.ownerTaskId === undefined &&
    (standing === undefined || standing.has(conversation.id)))

/** The pending-work warning the Conclude dialog shows: the work a Conclude keeps, or the check's failure. */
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

/** The project tree, with owned subagents under each row and earlier/concluded work at the bottom. */
export function Conversations() {
  const ultimateId = useCoordinator()?.id
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => (
        <AllProvided input={ultimateId} point={Unlisted}>
          {(sets) => <Tree parked={parked ?? none} unlisted={sets} />}
        </AllProvided>
      )}
    </Provided>
  )
}
const none: ReadonlySet<number> = new Set()

/** A standing row's generic mark: pulsing brand while it works or is busy while it waits on you, amber while it waits. */
const standingPresence = (state: ConversationState, busy: boolean): Presence =>
  state === 'working' || (busy && state === 'waits')
    ? 'working'
    : state === 'waits'
      ? 'waiting'
      : 'idle'

/** The tree's bookkeeping, shared by the branch-row provider input and the rows below. */
function useTreeBase(parked: ReadonlySet<number>, unlisted: readonly ReadonlySet<number>[]) {
  const overview = useOverview()
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
  const tasks = useTasks()
  const foreground = new Set<number>(
    Object.values(tasks?.tasks ?? {})
      .filter((task) => !task.background)
      .map((task) => task.conversationId),
  )
  // The task graph reflects the run; the timestamp/title list can lag. A run a pause parked is not working.
  const conversations = useConversations().map((conversation) => ({
    ...conversation,
    busy:
      !parked.has(conversation.id) &&
      (foreground.has(conversation.id) || overview[conversation.id]?.runState === 'working'),
  }))
  const actions = useShell()
  // Beside another surface (Memory) no conversation shows, so no row is highlighted.
  const conversationShown = useShownId()
  const shownId = actions.surface === 'agent' ? conversationShown : undefined
  const now = useNow(60_000)
  const [concludedIds] = useSidebarState<number[]>('concluded', [])
  const [seen] = useSidebarState<Record<string, number>>('seen', {})
  const shownTop = topOf(shownId, conversations)
  const hiddenIds = hiddenConversationIds(conversations, concludedIds)
  const standingIds = useDocOf(1, StandingDoc)
  const standing = standingIds === undefined ? undefined : new Set(Object.values(standingIds ?? {}))
  const isPinned = (conversation: ConversationSummary) => pinned(conversation, standing)
  const summary =
    shownTop && !isPinned(shownTop) && !hiddenIds.has(shownTop.id)
      ? overview[shownTop.id]
      : undefined
  const working = workingByTop(conversations)
  const topLevel = topLevelRows(conversations, new Set(unlisted.flatMap((set) => [...set])))
  // @ultimate first, then the lander and other standing agents: pinned above the rest and never concluded.
  const coordinator = useCoordinator()
  const ultimateId = coordinator?.id
  const ultimate = topLevel.find((conversation) => conversation.id === ultimateId)
  const agents = topLevel
    .filter((conversation) => isPinned(conversation) && conversation.id !== ultimateId)
    .toSorted((a, b) => Number(b.label === 'lander') - Number(a.label === 'lander') || a.id - b.id)
  const listed = topLevel
    .filter((conversation) => !isPinned(conversation) && !hiddenIds.has(conversation.id))
    .toSorted(byInput)
  const hidden = topLevel
    .filter((conversation) => !isPinned(conversation) && hiddenIds.has(conversation.id))
    .toSorted(byInput)
  const branchesBySource = new Map<number, ConversationSummary[]>()
  for (const conversation of topLevel.toSorted(byInput)) {
    if (!conversation.branchOf) continue
    const source = conversation.branchOf.conversationId
    branchesBySource.set(source, [...(branchesBySource.get(source) ?? []), conversation])
  }
  return {
    overview,
    log,
    conversations,
    shownId,
    shownTop,
    now,
    seen,
    hiddenIds,
    standingIds,
    isPinned,
    summary,
    working,
    coordinator,
    ultimateId,
    ultimate,
    agents,
    listed,
    hidden,
    branchesBySource,
  }
}

/** The tree of the project's conversations, with the branch worktree state through `lineage.branch-row`. */
function Tree({
  parked,
  unlisted,
}: {
  parked: ReadonlySet<number>
  /** Each provider's conversations no section lists. */
  unlisted: readonly ReadonlySet<number>[]
}) {
  const base = useTreeBase(parked, unlisted)
  const listedIds = new Set(base.listed.map((conversation) => conversation.id))
  const input: BranchRowInput = {
    conversations: base.conversations.map((conversation): BranchRowConversation => ({
      ...conversation,
      working: base.working.has(conversation.id),
      listed: listedIds.has(conversation.id),
    })),
  }
  return (
    <Provided input={input} point={BranchRow}>
      {(branch) => <TreeRows base={base} branch={branch} parked={parked} />}
    </Provided>
  )
}

/** The tree's rows, with the worktree state its provider gives. */
function TreeRows({
  base,
  branch,
  parked,
}: {
  base: ReturnType<typeof useTreeBase>
  branch: BranchRowService | undefined
  parked: ReadonlySet<number>
}) {
  const {
    overview,
    log,
    conversations,
    shownId,
    shownTop,
    now,
    seen,
    hiddenIds,
    standingIds,
    isPinned,
    summary,
    working,
    coordinator,
    ultimateId,
    ultimate,
    agents,
    listed,
    hidden,
    branchesBySource,
  } = base
  const actions = useShell()
  const [expanded, setExpanded] = useSidebarState<number[]>('expanded', [])
  // Every branch is in flight until it landed after its latest input; landed ones wait in Earlier.
  const openBranches = listed
    .filter((conversation) => conversation.branchOf !== undefined)
    .filter((conversation) => branch?.open(conversation.id) ?? true)
    .toSorted(byInput)
  const rest = listed.filter(
    (conversation) => !isPinned(conversation) && !openBranches.includes(conversation),
  )
  // The rest, with branches nested under their source when it is there too.
  const earlier = rest.filter(
    (conversation) => !rest.some((source) => source.id === conversation.branchOf?.conversationId),
  )

  const [warning, setWarning] = useState<ConcludeWarning>()
  const [pending, setPending] = useState(false)
  const [earlierOpen, setEarlierOpen] = useState(false)
  const [concludedOpen, setConcludedOpen] = useState(false)
  const [error, setError] = useState<string>()
  const setConclude = async (id: number, conclude: boolean) => {
    if (conclude) await api.action(ConcludeAction, { ids: [id] })
    else await api.action(ResumeAction, { ids: [id] })
    if (!conclude || !hiddenConversationIds(conversations, [id]).has(shownTop?.id ?? -1)) return
    const index = listed.findIndex((conversation) => conversation.id === id)
    const subtree = hiddenConversationIds(conversations, [id])
    const next =
      listed.slice(index + 1).find((candidate) => !subtree.has(candidate.id)) ??
      listed.find((candidate) => !subtree.has(candidate.id))
    if (next) actions.switchConversation(next.id)
  }
  const requestConclude = (id: number, conclude: boolean) =>
    concludeAfterPending(id, conclude, branch, {
      warn: setWarning,
      setError,
      conclude: setConclude,
    })
  const stateOf = standingStateOf(ultimateId, overview, parked, log)
  /** A standing agent's row: status and age, @ultimate's questions. */
  const standingRow = (conversation: ConversationSummary | undefined) => {
    const busy = conversation !== undefined && working.has(conversation.id)
    const latest = Math.max(conversation?.inputAt ?? 0, conversation?.answerAt ?? 0)
    const isUltimate =
      coordinator !== undefined && (conversation === undefined || conversation.id === ultimateId)
    const shown = conversation !== undefined && conversation.id === shownTop?.id
    const name =
      conversation?.label === 'lander'
        ? 'lander'
        : (Object.entries(standingIds ?? {}).find(([, id]) => id === conversation?.id)?.[0] ??
          conversation?.title?.replace(/^@/, '') ??
          coordinator?.name ??
          '')
    const state = stateOf(conversation, busy)
    return (
      <StandingRow
        conversation={conversation}
        key={conversation?.id ?? 'ultimate'}
        name={name}
        // Its mark keeps pulsing while it works, also when its word says what waits on you.
        presence={standingPresence(state, busy)}
        onOpen={() =>
          conversation && !isUltimate
            ? actions.switchConversation(conversation.id)
            : void talkToCoordinator(actions)
        }
        shown={shown}
      >
        {state === 'working' && conversation ? (
          <StandingPhase id={conversation.id} />
        ) : (
          // No count: the Inbox row under it carries how many wait on the user.
          <span className={cn('shrink-0', stateTone[state])}>{stateWord(state)}</span>
        )}
        {latest > 0 && (
          <span
            className="ml-auto shrink-0 text-muted-foreground/80"
            title={new Date(latest).toLocaleString()}
          >
            {formatAgo(latest, now)}
          </span>
        )}
      </StandingRow>
    )
  }
  /** A lander's row and what it landed, from `lineage.lander-row`; a generic standing row without it. */
  const landerSection = (conversation: ConversationSummary) => {
    const busy = working.has(conversation.id)
    const state = stateOf(conversation, busy)
    const input: LanderRowInput = {
      conversation,
      state,
      busy,
      shown: conversation.id === shownTop?.id,
      now,
    }
    return (
      <Provided input={input} key={conversation.id} point={LanderRow}>
        {(element) => element ?? standingRow(conversation)}
      </Provided>
    )
  }
  const row = (conversation: ConversationSummary, shown = conversation.id === shownTop?.id) => {
    if (isPinned(conversation)) return standingRow(conversation)
    const recorded = seen[conversation.id]
    const derived = conversationState(
      {
        id: conversation.id,
        kind: 'other',
        runState: overview[conversation.id]?.runState,
        busy: conversation.busy,
        parked: parked.has(conversation.id),
        primary: ultimateId,
      },
      log,
    )
    // Queued input counts as working too; subagents working below it say so. A question to the user outranks both.
    const work =
      derived === 'waits'
        ? undefined
        : (working.get(conversation.id) ?? (derived === 'working' ? 'self' : undefined))
    return (
      <Row
        activity={overview[conversation.id]?.activity}
        state={derived}
        concluded={hiddenIds.has(conversation.id)}
        conversation={conversation}
        draft={conversation.inputAt === undefined}
        feature={overview[conversation.id]?.feature}
        isolated={branch?.isolated(conversation.id) ?? false}
        menu={branch?.menu(conversation.id)}
        key={conversation.id}
        now={now}
        onConclude={(conclude) => void requestConclude(conversation.id, conclude)}
        shown={shown}
        unseen={
          recorded !== undefined &&
          (conversation.answerAt ?? 0) > recorded &&
          conversation.id !== shownId &&
          work === undefined
        }
        working={work}
      />
    )
  }

  const childrenByParent = new Map<number, ConversationSummary[]>()
  for (const candidate of conversations) {
    const parent = candidate.parentConversationId
    if (candidate.ownerTaskId === undefined || parent === undefined) continue
    const children = childrenByParent.get(parent) ?? []
    children.push(candidate)
    childrenByParent.set(parent, children)
  }
  const tree = (
    conversation: ConversationSummary,
    nested = false,
    concluded = false,
    /** The row drawn for a top-level conversation, when another owner's provider supplies it. */
    suppliedRow?: ReactNode,
  ) => {
    const children = childrenByParent.get(conversation.id) ?? []
    const open = expanded.includes(conversation.id)
    // Open branches are listed in In flight: the rest nest under their source.
    const ownBranches = (branchesBySource.get(conversation.id) ?? []).filter(
      (child) => hiddenIds.has(child.id) === concluded && !openBranches.includes(child),
    )
    const subagents = children.length > 0 && (
      <Collapsible
        open={open}
        onOpenChange={(next) =>
          setExpanded((previous) => [
            ...previous.filter((id) => id !== conversation.id),
            ...(next ? [conversation.id] : []),
          ])
        }
      >
        <CollapsibleTrigger
          aria-label={`Sub-agents of conversation ${conversation.id}`}
          className="group/agents ml-5 flex cursor-pointer items-center gap-1 py-1 text-[10.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
        >
          <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/agents:rotate-90" />
          Sub-agents · {children.length}
        </CollapsibleTrigger>
        <CollapsibleContent className="ml-4 border-l border-border/60">
          {/* Closed sections mount nothing, so their rows are not built either: a long history has thousands. */}
          {open && children.map((child) => tree(child, true, concluded))}
        </CollapsibleContent>
      </Collapsible>
    )
    return (
      <div key={conversation.id}>
        {nested ? (
          <ChildRow
            parked={parked.has(conversation.id)}
            primary={ultimateId}
            conversation={conversation}
            isolated={branch?.isolated(conversation.id) ?? false}
            row={overview[conversation.id]}
            shown={shownId === conversation.id}
          />
        ) : (
          (suppliedRow ?? row(conversation))
        )}
        {subagents}
        {!nested && <UnderRow id={conversation.id} />}
        {!nested && ownBranches.length > 0 && (
          <div className="ml-4 border-l border-border/60" data-branches-of={conversation.id}>
            {ownBranches.map((own) => tree(own, false, concluded))}
          </div>
        )}
      </div>
    )
  }
  /** A branch's subagents at any depth, one line each, for its In flight row. */
  const subagentLines = (id: number, depth = 0): ReactNode[] =>
    (childrenByParent.get(id) ?? []).flatMap((child) => [
      <SubagentLine
        conversation={child}
        depth={depth}
        key={child.id}
        parked={parked.has(child.id)}
        primary={ultimateId}
        row={overview[child.id]}
        shown={shownId === child.id}
      />,
      ...subagentLines(child.id, depth + 1),
    ])
  const flights: Flight[] = openBranches.map((open) => ({
    conversation: open,
    working: working.has(open.id),
    parked: parked.has(open.id),
    queued: branch?.queued(open.id),
    work: branch?.work(open.id),
    menu: branch?.menu(open.id),
    subagents: subagentLines(open.id),
  }))
  const ultimateInput: UltimateRowInput = {
    ...(ultimate === undefined ? {} : { conversation: ultimate }),
    busy: ultimate !== undefined && working.has(ultimate.id),
    parked: ultimate !== undefined && parked.has(ultimate.id),
    shown: ultimate !== undefined && ultimate.id === shownTop?.id,
    now,
  }

  return (
    <div className="flex flex-1 flex-col pb-2">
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
      <Project />
      <nav aria-label="Conversations" className="flex flex-col gap-px">
        <AllProvided input={ultimateId} point={UnderUltimate}>
          {(rows) =>
            coordinator === undefined && rows.length === 0 ? null : (
              <div className="mb-1 border-b border-border/60 pb-1">
                {ultimate ? (
                  tree(
                    ultimate,
                    false,
                    false,
                    <Provided input={ultimateInput} point={UltimateRow}>
                      {(element) => element ?? row(ultimate)}
                    </Provided>,
                  )
                ) : (
                  <Provided input={ultimateInput} point={UltimateRow}>
                    {(element) => element ?? (coordinator ? standingRow(undefined) : null)}
                  </Provided>
                )}
                {rows}
              </div>
            )
          }
        </AllProvided>
        {agents.length > 0 && (
          <div
            aria-label="Agents"
            className="mb-1 flex flex-col gap-px border-b border-border/60 pb-1"
            role="group"
          >
            {agents.map((conversation) =>
              conversation.label === 'lander' ? landerSection(conversation) : tree(conversation),
            )}
          </div>
        )}
        {/* What watches or runs in the background, from optional extensions; each section brings its own rule. */}
        <Slot name="sidebar.top" />
        <InFlight
          flights={flights}
          now={now}
          onConclude={(id, conclude) => void requestConclude(id, conclude)}
          shownId={shownId}
        />
      </nav>
      {summary &&
        (summary.summary ||
          [summary.summaryStatus, summary.assessmentStatus].some(
            (status) => status === 'pending' || status === 'error',
          )) && (
          <section
            aria-label="Conversation summary"
            className="mx-4 mt-4 border-t border-border/60 pt-3"
            data-summary-conversation={shownTop?.id}
          >
            <p className="text-xs leading-relaxed break-words text-muted-foreground">
              {summary.summary}
            </p>
            {(summary.summaryStatus === 'pending' || summary.assessmentStatus === 'pending') && (
              <p className="mt-1 text-[10.5px] text-muted-foreground/70" role="status">
                {summary.summaryStatus === 'pending' ? 'Updating summary…' : 'Assessing reply…'}
              </p>
            )}
            {(summary.summaryStatus === 'error' || summary.assessmentStatus === 'error') && (
              <p className="mt-1 text-[10.5px] text-muted-foreground/70" role="status">
                {summary.summaryStatus === 'error'
                  ? 'Summary unavailable'
                  : 'Assessment unavailable'}{' '}
                · retries after next reply
              </p>
            )}
          </section>
        )}
      <div className="mt-auto pt-3">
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
              {earlierOpen && earlier.map((conversation) => tree(conversation))}
            </CollapsibleContent>
          </Collapsible>
        )}
        {hidden.length > 0 && (
          <Collapsible className="pt-1" open={concludedOpen} onOpenChange={setConcludedOpen}>
            <CollapsibleTrigger className="group/concluded flex w-full cursor-pointer items-center gap-1 px-4 py-1 section-label outline-none hover:text-foreground focus-visible:text-foreground">
              <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/concluded:rotate-90" />
              Concluded · {hidden.length}
            </CollapsibleTrigger>
            <CollapsibleContent
              aria-label="Concluded"
              className="flex flex-col gap-px pt-1"
              role="region"
            >
              {concludedOpen &&
                hidden
                  .filter(
                    (conversation) =>
                      !hidden.some((source) => source.id === conversation.branchOf?.conversationId),
                  )
                  .map((conversation) => tree(conversation, false, true))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </div>
  )
}

/** Records the answer the user has seen: the shown top-level conversation's latest, once it is idle. */
export function Seen() {
  const id = useShownId()
  const summary = useConversationSummary(id)
  const [seen, setSeen] = useSidebarState<Record<string, number>>('seen', {})
  const answerAt =
    summary && summary.parentConversationId === undefined && !summary.busy
      ? (summary.answerAt ?? 0)
      : undefined
  useEffect(() => {
    if (id === undefined || answerAt === undefined || seen[id] === answerAt) return
    setSeen((previous) => ({ ...previous, [id]: answerAt }))
  }, [id, answerAt, seen, setSeen])
  return null
}
