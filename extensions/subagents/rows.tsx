/** Subagent rows: a standing agent's row, the fold of its subagents, and one-line subagent rows. */
import { ChevronRightIcon, EllipsisIcon, FoldVerticalIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  api,
  cn,
  ParkedRuns,
  Provided,
  useConversations,
  useDocOf,
  useUiState,
  useUltimate,
} from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import {
  AgentMark,
  conversationState,
  ConversationPhase,
  isSettledState,
  isUnseen,
  RowMenuItems,
  RowMenuTop,
  settledState,
  StateMark,
  stateTone,
  stateWord,
  useAgentTitle,
  useOverview,
  useSeenRecord,
  useShownId,
} from '@ultimate/ext/conversations/ui.tsx'
import type { ConversationState, Presence } from '@ultimate/ext/conversations/ui.tsx'
import { ConversationLogDoc, emptyConversationLog } from '@ultimate/lib/message-state.ts'
import type { ConversationLog } from '@ultimate/lib/message-state.ts'
import { useCoordinator } from './coordinator.tsx'
import { ChildIsolated } from './points.tsx'
import { RunName } from './run.tsx'

const none: ReadonlySet<number> = new Set()

/** The UI state key that records the chats whose default-open subagent fold the user closed. */
const HIDDEN_KEY = 'ext.conversations.subagentsHidden'

/** The target number of one-line rows above an In flight branch row's subagent fold. */
const BRANCH_ROWS = 3

/** One descendant of a conversation and its depth below it, for the one-line rows. */
type Descendant = { conversation: ConversationSummary; depth: number }

const directChildren = (conversations: readonly ConversationSummary[], id: number) =>
  conversations.filter(
    (candidate) => candidate.ownerTaskId !== undefined && candidate.parentConversationId === id,
  )

/** Every subagent below a conversation, each child before its own descendants and with its depth. */
function descendantsOf(
  conversations: readonly ConversationSummary[],
  id: number,
  depth = 0,
): Descendant[] {
  return directChildren(conversations, id).flatMap((child) => [
    { conversation: child, depth },
    ...descendantsOf(conversations, child.id, depth + 1),
  ])
}

const latestOf = (conversation: ConversationSummary) =>
  Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)

const byRecency = (a: Descendant, b: Descendant) =>
  latestOf(b.conversation) - latestOf(a.conversation) || b.conversation.id - a.conversation.id

const subagentState = (
  conversation: ConversationSummary,
  parked: boolean,
  row: { runState?: 'working' | 'queued' | 'idle' | 'answered' | 'error' } | undefined,
  primary: number | undefined,
) =>
  conversationState(
    {
      id: conversation.id,
      kind: 'subagent',
      runState: row?.runState,
      busy: conversation.busy,
      parked,
      primary,
    },
    emptyConversationLog,
  )

/**
 * The branch mode's visible rows: all working rows and the most recent others up to 3 rows in total, or all rows
 * when fewer than 2 rows would hide.
 */
function branchSelection(
  descendants: readonly Descendant[],
  working: ReadonlySet<number>,
): { visible: Descendant[]; hidden: Descendant[] } {
  const shown = new Set(working)
  const slots = Math.max(0, BRANCH_ROWS - working.size)
  descendants
    .filter(({ conversation }) => !working.has(conversation.id))
    .toSorted(byRecency)
    .slice(0, slots)
    .forEach(({ conversation }) => shown.add(conversation.id))
  const visible = descendants.filter(({ conversation }) => shown.has(conversation.id))
  const hidden = descendants.filter(({ conversation }) => !shown.has(conversation.id))
  return hidden.length < 2 ? { visible: [...descendants], hidden: [] } : { visible, hidden }
}

/** The shell's actions for sidebar rows: opening a row brings the Agent surface back. */
export function useRowShell() {
  const actions = useUltimate()
  return {
    ...actions,
    switchConversation: (id: number, options?: { replace?: boolean }) => {
      actions.showSurface('agent')
      actions.switchConversation(id, options)
    },
  }
}

/**
 * A standing agent or the lander: its fixed `@name`, a leading status mark and one quiet line of state, never a
 * summary or feature. Click opens it; the menu only compacts its context: it is never cleared, renamed or
 * concluded.
 */
export function StandingRow({
  conversation,
  name,
  shown,
  presence,
  onOpen,
  children,
}: {
  /** Missing until @ultimate's conversation is first opened. */
  conversation?: { id: number; busy: boolean; answerAt?: number }
  /** The agent's name without `@`: `ultimate`, `lander`, `sync`, … */
  name: string
  shown: boolean
  presence: Presence
  onOpen: () => void
  children: ReactNode
}) {
  const { title, brand } = useAgentTitle(name)
  const [seen] = useSeenRecord()
  const unseen =
    presence === 'idle' &&
    conversation !== undefined &&
    isUnseen(conversation, seen, shown ? conversation.id : undefined)
  const markPresence: Presence = unseen ? 'unseen' : presence
  return (
    <div
      className={cn(
        'group relative mx-2 flex h-11 items-center rounded-md transition-colors',
        shown ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50',
      )}
      data-conversation={conversation?.id}
      data-selected={shown || undefined}
      data-standing={name}
      data-ui="sidebar-row"
    >
      <button
        aria-current={shown ? 'true' : undefined}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md pr-2 pl-2 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
        onClick={onOpen}
        type="button"
      >
        <AgentMark name={name} presence={markPresence} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-baseline gap-1.5">
            {brand ? (
              // The title bar's wordmark: Ultimate's own name is the brand.
              <span
                className="truncate font-sans text-[11.5px] leading-5 font-semibold tracking-[0.28em] text-brand"
                data-ui="wordmark"
              >
                ULTIMATE
              </span>
            ) : (
              <span className="truncate text-[13px] leading-5 font-semibold text-foreground">
                {title}
              </span>
            )}
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground/70">@{name}</span>
          </span>
          <span className="flex w-full min-w-0 items-center gap-2 pr-5 font-mono text-[10px] leading-4 text-muted-foreground">
            {children}
          </span>
        </span>
      </button>
      {conversation && (
        <CompactMenu className="absolute right-1 bottom-1" conversation={conversation} />
      )}
    </div>
  )
}

/**
 * A standing conversation's `…` menu, at the row's corner on hover or focus: only Compact context, since a standing
 * agent or the lander is never cleared, renamed or concluded.
 */
export function CompactMenu({
  conversation,
  className,
}: {
  conversation: { id: number; busy: boolean }
  /** Where on the row the trigger sits. */
  className: string
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Conversation actions"
        className={cn(
          'invisible flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none group-focus-within:visible group-hover:visible pointer-coarse:visible hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring data-[state=open]:visible data-[state=open]:bg-sidebar-accent data-[state=open]:text-foreground',
          className,
        )}
      >
        <EllipsisIcon className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44 [&_[role=menuitem]]:cursor-pointer">
        <RowMenuTop id={conversation.id} />
        <CompactItem conversation={conversation} />
        <RowMenuItems id={conversation.id} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Compacts a conversation's context: the gist stays, older turns leave it; the history stays stored. */
function CompactItem({ conversation }: { conversation: { id: number; busy: boolean } }) {
  return (
    <DropdownMenuItem
      className="text-[12.5px]"
      disabled={conversation.busy}
      onSelect={() => void api.compact(undefined, conversation.id)}
    >
      <FoldVerticalIcon />
      Compact context
    </DropdownMenuItem>
  )
}

/** A standing row's generic mark: pulsing brand while it works or is busy while it waits on you, amber while it waits. */
export const standingPresence = (state: ConversationState, busy: boolean): Presence =>
  state === 'working' || (busy && state === 'waits')
    ? 'working'
    : state === 'waits'
      ? 'waiting'
      : 'idle'

/** A standing row's second line: its working phase while it works, else its state word. */
export function StandingState({ id, state }: { id?: number; state: ConversationState }) {
  return state === 'working' && id !== undefined ? (
    <StandingPhase id={id} />
  ) : (
    // No count: the Inbox row under it carries how many wait on the user.
    <span className={cn('shrink-0', stateTone[state])}>{stateWord(state)}</span>
  )
}

/** A busy standing agent's working phase in the sidebar. */
export function StandingPhase({ id }: { id: number }) {
  return (
    <Provided input={id} point={ConversationPhase}>
      {(phase) => (
        <span className="shrink-0 text-brand">
          {phase && !phase.waiting ? phase.word : 'working'}
        </span>
      )}
    </Provided>
  )
}

/**
 * A standing row's state: @ultimate is the primary conversation, and a row that has no conversation yet asked no card
 * with the user, so it idles. `runStates` is each conversation's run state, as the overview keeps it.
 */
export const standingStateOf =
  (
    ultimateId: number | undefined,
    runStates: ReturnType<typeof useOverview>,
    parked: ReadonlySet<number>,
    log: ConversationLog,
  ) =>
  (conversation: { id: number } | undefined, busy: boolean): ConversationState => {
    if (!conversation) return 'idle'
    return conversationState(
      {
        id: conversation.id,
        kind: conversation.id === ultimateId ? 'primary' : 'other',
        runState: runStates[conversation.id]?.runState,
        busy,
        parked: parked.has(conversation.id),
        primary: ultimateId,
      },
      log,
    )
  }

/** One subagent of `parent`, with its own subagents under it when it has any. */
function FoldChild({
  conversation,
  parked,
}: {
  conversation: ConversationSummary
  parked: boolean
}) {
  return (
    <div key={conversation.id}>
      <ChildRow conversation={conversation} parked={parked} />
      <SubagentFold conversation={conversation.id} />
    </div>
  )
}

/**
 * The subagent fold under a conversation row: a `Sub-agents · N` toggle that unfolds the conversation's children, with
 * each child's checkout icon from `subagents.child-isolated` when an extension provides it. The default-open mode
 * starts open with one-line rows for every descendant, hides them on a click, and records each hidden chat in
 * `ext.conversations.subagentsHidden`. The branch mode shows the working rows and the most recent other rows up to 3 in
 * total, with the rest behind the trigger below them and the open choice in `ext.conversations.expanded`.
 */
export function SubagentFold({
  conversation,
  defaultOpen = false,
  branch = false,
}: {
  conversation: number
  /** Start open with one-line rows for every descendant instead of the closed child cards. */
  defaultOpen?: boolean
  /** Show the working and recent one-line rows with a fold after them for the rest. */
  branch?: boolean
}) {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) =>
        branch ? (
          <BranchFold id={conversation} parked={parked ?? none} />
        ) : (
          <Fold defaultOpen={defaultOpen} id={conversation} parked={parked ?? none} />
        )
      }
    </Provided>
  )
}

/** The closed child-card fold and the pinned default-open fold. */
function Fold({
  id,
  parked,
  defaultOpen,
}: {
  id: number
  parked: ReadonlySet<number>
  defaultOpen: boolean
}) {
  const conversations = useConversations()
  const [expanded, setExpanded] = useUiState<number[]>('ext.conversations.expanded', [])
  const [hidden, setHidden] = useUiState<number[]>(HIDDEN_KEY, [])
  const children = directChildren(conversations, id)
  const descendants = descendantsOf(conversations, id)
  const count = defaultOpen ? descendants.length : children.length
  if (!count) return null
  const open = defaultOpen ? !hidden.includes(id) : expanded.includes(id)
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        if (defaultOpen)
          setHidden((previous) => [...previous.filter((key) => key !== id), ...(next ? [] : [id])])
        else
          setExpanded((previous) => [
            ...previous.filter((key) => key !== id),
            ...(next ? [id] : []),
          ])
      }}
    >
      <CollapsibleTrigger
        aria-label={`Sub-agents of conversation ${id}`}
        className="group/agents ml-5 flex cursor-pointer items-center gap-1 py-1 text-[10.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      >
        <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/agents:rotate-90" />
        Sub-agents · {count}
      </CollapsibleTrigger>
      {/* Closed sections mount nothing, so their rows are not built either: a long history has thousands. */}
      <CollapsibleContent className={defaultOpen ? undefined : 'ml-4 border-l border-border/60'}>
        {open &&
          (defaultOpen
            ? descendants.map(({ conversation: child, depth }) => (
                <SubagentLine
                  conversation={child}
                  depth={depth}
                  key={child.id}
                  parked={parked.has(child.id)}
                />
              ))
            : children.map((child) => (
                <FoldChild conversation={child} key={child.id} parked={parked.has(child.id)} />
              )))}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** The In flight branch list: working rows and the newest other rows up to 3, with a fold after them for the rest. */
function BranchFold({ id, parked }: { id: number; parked: ReadonlySet<number> }) {
  const conversations = useConversations()
  const [expanded, setExpanded] = useUiState<number[]>('ext.conversations.expanded', [])
  const overview = useOverview()
  const primary = useCoordinator()?.id
  const descendants = descendantsOf(conversations, id)
  const working = new Set(
    descendants
      .filter(
        ({ conversation }) =>
          subagentState(
            conversation,
            parked.has(conversation.id),
            overview[conversation.id],
            primary,
          ) === 'working',
      )
      .map(({ conversation }) => conversation.id),
  )
  const { visible, hidden: folded } = branchSelection(descendants, working)
  const open = expanded.includes(id)
  const line = ({ conversation: child, depth }: Descendant) => (
    <SubagentLine conversation={child} depth={depth} key={child.id} parked={parked.has(child.id)} />
  )
  if (!folded.length) return <>{visible.map(line)}</>
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) =>
        setExpanded((previous) => [...previous.filter((key) => key !== id), ...(next ? [id] : [])])
      }
    >
      {visible.map(line)}
      <CollapsibleTrigger
        aria-label={`Sub-agents of conversation ${id}`}
        className="group/agents ml-5 flex cursor-pointer items-center gap-1 py-1 text-[10.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      >
        <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/agents:rotate-90" />
        Sub-agents · {folded.length}
      </CollapsibleTrigger>
      {/* Closed sections mount nothing, so their rows are not built either: a long history has thousands. */}
      <CollapsibleContent>{open && folded.map(line)}</CollapsibleContent>
    </Collapsible>
  )
}

/** A subagent under its conversation. */
export function ChildRow({
  conversation,
  parked = false,
}: {
  conversation: ConversationSummary
  parked?: boolean
}) {
  const actions = useRowShell()
  const log = useDocOf(1, ConversationLogDoc) ?? emptyConversationLog
  const overview = useOverview()
  const primary = useCoordinator()?.id
  const shown = useShownId()
  const row = overview[conversation.id]
  const state = conversationState(
    {
      id: conversation.id,
      kind: 'subagent',
      runState: row?.runState,
      busy: conversation.busy,
      parked,
      primary,
    },
    log,
  )
  const working = state === 'working'
  return (
    <button
      aria-current={shown === conversation.id ? 'true' : undefined}
      className={cn(
        'mx-1 flex w-[calc(100%-0.5rem)] cursor-pointer flex-col gap-1 rounded-md px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring',
        shown === conversation.id && 'bg-sidebar-accent',
      )}
      data-child-conversation={conversation.id}
      data-selected={shown === conversation.id || undefined}
      data-ui="sidebar-row"
      onClick={() => actions.switchConversation(conversation.id)}
      title={conversation.title}
      type="button"
    >
      <span className="flex w-full items-center gap-1.5">
        <StateMark state={state} unseen={false} working={working ? 'self' : undefined} />
        <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-foreground/80">
          <RunName id={conversation.id} label={conversation.label ?? 'Agent'} /> · #
          {conversation.id}
        </span>
        <Provided input={conversation.id} point={ChildIsolated}>
          {(icon) => icon}
        </Provided>
        <span
          className={cn(
            'shrink-0 text-[10px]',
            working
              ? 'text-brand'
              : isSettledState(state)
                ? (stateTone[state] ?? 'text-muted-foreground')
                : 'text-muted-foreground',
          )}
        >
          {working ? 'Working' : isSettledState(state) ? settledState[state].word : 'Idle'}
        </span>
      </span>
      <span className="line-clamp-2 pl-[18px] text-[11px] leading-relaxed break-words text-muted-foreground">
        {row?.activity
          ? `${working ? 'Last reply: ' : ''}${row.activity}`
          : (conversation.title ?? 'No reply yet')}
      </span>
    </button>
  )
}

/**
 * A subagent in one line under an In flight branch or a pinned chat row: its mark, role and `#id`, and its state word;
 * its latest activity on hover. `depth` indents a subagent's own subagents.
 */
export function SubagentLine({
  conversation,
  depth,
  parked = false,
}: {
  conversation: ConversationSummary
  depth: number
  parked?: boolean
}) {
  const actions = useRowShell()
  const row = useOverview()[conversation.id]
  const primary = useCoordinator()?.id
  const shown = useShownId()
  const state = subagentState(conversation, parked, row, primary)
  const working = state === 'working'
  const known = isSettledState(state) ? settledState[state] : undefined
  return (
    <button
      aria-current={shown === conversation.id ? 'true' : undefined}
      className={cn(
        'mx-2 flex h-6 w-[calc(100%-1rem)] min-w-0 cursor-pointer items-center gap-1.5 rounded-md pr-2 text-left font-mono text-[10.5px] outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
        shown === conversation.id && 'bg-sidebar-accent',
      )}
      data-child-conversation={conversation.id}
      data-selected={shown === conversation.id || undefined}
      data-ui="sidebar-row"
      onClick={() => actions.switchConversation(conversation.id)}
      style={{ paddingLeft: 20 + depth * 12 }}
      title={[
        `${conversation.label ?? 'Agent'} · #${conversation.id}`,
        row?.activity ?? conversation.title,
      ]
        .filter(Boolean)
        .join('\n')}
      type="button"
    >
      <span className="w-2 shrink-0 text-muted-foreground/40">└</span>
      <StateMark state={state} unseen={false} working={working ? 'self' : undefined} />
      <span className="min-w-0 flex-1 truncate text-foreground/75">
        <RunName id={conversation.id} label={conversation.label ?? 'agent'} />
        <span className="text-muted-foreground/60"> #{conversation.id}</span>
      </span>
      <span
        className={cn(
          'shrink-0 text-[10px]',
          working
            ? 'text-brand'
            : isSettledState(state)
              ? (stateTone[state] ?? 'text-muted-foreground/70')
              : 'text-muted-foreground/70',
        )}
      >
        {working ? 'working' : (known?.word.toLowerCase() ?? 'idle')}
      </span>
    </button>
  )
}
