import {
  GitBranchIcon,
  CircleCheckIcon,
  EllipsisIcon,
  FoldVerticalIcon,
  PencilIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { api, cn, errorMessage, formatAgo, Provided, useDocOf } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { useShell } from '@ultimate/ext/sidebar/ui.tsx'
import { store } from '@/sdk/client'
import {
  MessagesDoc,
  conversationState,
  emptyMessages,
  isSettledState,
  settledState,
  stateTone,
  StateMark,
} from '@ultimate/ext/messages/ui.tsx'
import {
  AgentMark,
  ConversationPhase,
  FeatureTag,
  RenameAction,
  useAgentTitle,
  useOverview,
} from '@ultimate/ext/conversations/ui.tsx'
import type { Presence } from '@ultimate/ext/conversations/ui.tsx'
import { RunName } from '@ultimate/ext/subagents/ui.tsx'
import type { OverviewRow } from '@ultimate/ext/conversations/types.ts'
import type { ConversationState } from '@ultimate/ext/messages/ui.tsx'
import type { MessagesData } from '@ultimate/ext/messages/refs.ts'
import { SummaryHistory } from '@ultimate/ext/conversations/ui.tsx'

/** A conversation a standing row's menu acts on: its context and its id. */
export type MenuConversation = { id: number; busy: boolean }

type RowProps = {
  conversation: ConversationSummary
  shown: boolean
  draft: boolean
  /** The conversation has a worktree: its row shows the isolate badge and its menu its workspace items. */
  isolated: boolean
  /** The row's menu items from the worktree owner, before Rename, Compact and Conclude. */
  menu?: ReactNode
  working?: 'self' | 'subagents'
  unseen: boolean
  concluded: boolean
  now: number
  onConclude: (conclude: boolean) => void
  state?: ConversationState
  activity?: string
  feature?: string
}

/** One top-level conversation: click shows it; the menu renames, clears, concludes or resumes it. */
export function Row(props: RowProps) {
  return (
    <Provided input={props.working ? props.conversation.id : undefined} point={ConversationPhase}>
      {(phase) => <PhasedRow {...props} displayPhase={phase} />}
    </Provided>
  )
}

/** A row with its working phase, when one is known: the phase line makes the row taller. */
function PhasedRow({
  conversation,
  shown,
  draft,
  isolated,
  menu,
  working,
  unseen,
  concluded,
  now,
  onConclude,
  feature,
  state,
  activity,
  displayPhase,
}: RowProps & { displayPhase?: { label: ReactNode } }) {
  const hasActivity = !!(displayPhase || activity)
  // One indicator per row: the phase line's pulsing dot, else the leading mark's while no phase is known yet.
  const markWorking = displayPhase ? undefined : working
  const actions = useShell()
  const [editing, setEditing] = useState(false)
  const cancelled = useRef(false)
  /** Whether the row button takes focus back once the field closes: after Enter or Escape, not a click elsewhere. */
  const refocus = useRef(false)
  const name =
    conversation.title ?? (draft || isolated ? 'Untitled conversation' : `#${conversation.id}`)
  const latest = Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)
  const hasMetadata = feature || isolated || latest > 0
  const rename = () => {
    cancelled.current = false
    setEditing(true)
  }
  const save = (value: string) => {
    setEditing(false)
    if (!cancelled.current) saveTitle(conversation.id, value)
  }
  const title = (
    <span
      className={cn(
        'min-w-0 flex-1 truncate text-[13px]',
        conversation.title || !draft
          ? shown
            ? 'text-foreground'
            : 'text-foreground/85'
          : 'text-muted-foreground',
      )}
      onDoubleClick={draft ? undefined : rename}
    >
      {name}
    </span>
  )
  return (
    <div
      className={cn(
        'group relative mx-2 flex items-center rounded-md transition-colors',
        hasActivity ? 'h-[58px]' : hasMetadata ? 'h-11' : 'h-7',
        shown ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50',
      )}
      data-conversation={conversation.id}
      data-selected={shown || undefined}
      data-ui="sidebar-row"
    >
      {editing ? (
        <div className="flex h-full min-w-0 flex-1 items-center gap-1.5 pr-1 pl-1.5">
          <StateMark state={state} unseen={unseen} working={markWorking} />
          <input
            aria-label="Conversation title"
            autoFocus
            className="h-6 min-w-0 flex-1 rounded-sm border border-input bg-background px-1.5 text-[13px] outline-none focus-visible:ring-1 focus-visible:ring-ring"
            defaultValue={conversation.title ?? ''}
            onBlur={(event) => save(event.currentTarget.value)}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                // Without it, the keypress lands on the refocused row button and opens the row.
                event.preventDefault()
                refocus.current = true
                event.currentTarget.blur()
              }
              if (event.key === 'Escape') {
                cancelled.current = true
                refocus.current = true
                event.currentTarget.blur()
              }
            }}
          />
        </div>
      ) : (
        <SummaryHistory id={conversation.id} title={name}>
          <button
            aria-current={shown ? 'true' : undefined}
            className="flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-md pr-2 pl-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
            onClick={() => actions.switchConversation(conversation.id)}
            ref={(element) => {
              if (!element || !refocus.current) return
              refocus.current = false
              element.focus()
            }}
            type="button"
          >
            <span className="flex w-full min-w-0 items-center gap-1.5">
              <StateMark state={state} unseen={unseen} working={markWorking} />
              {title}
            </span>
            {hasMetadata && (
              <span className="flex w-full items-center gap-2 pr-5 pl-[18px] font-mono text-[10px] leading-4 text-muted-foreground">
                {feature && <FeatureTag feature={feature} />}
                {isolated && (
                  <span className="shrink-0" title="Isolated checkout">
                    #{conversation.id}
                  </span>
                )}
                {latest > 0 && (
                  <span
                    className="shrink-0 text-muted-foreground/80"
                    title={new Date(latest).toLocaleString()}
                  >
                    {formatAgo(latest, now)}
                  </span>
                )}
              </span>
            )}
            {hasActivity && (
              <span className="flex w-full min-w-0 items-center gap-1 pr-5 pl-[18px] text-[11px] leading-4 text-muted-foreground/70">
                {displayPhase && <span className="shrink-0 text-brand">{displayPhase.label}</span>}
                {displayPhase && activity && <span>·</span>}
                {activity && <span className="truncate">{activity}</span>}
              </span>
            )}
          </button>
        </SummaryHistory>
      )}
      {(!draft || isolated) && !editing && (
        <RowMenu
          concluded={concluded}
          conversation={conversation}
          menu={menu}
          onConclude={onConclude}
          onRename={rename}
        />
      )}
    </div>
  )
}

/**
 * A conversation's `…` menu, at its row's bottom right on hover or focus: its workspace and changes when its worktree
 * owner provides them, Rename, Compact context, and Conclude or Resume.
 */
export function RowMenu({
  conversation,
  concluded,
  menu,
  onRename,
  onConclude,
}: {
  conversation: MenuConversation
  concluded: boolean
  /** The worktree owner's items: Workspace details and Review changes. */
  menu?: ReactNode
  onRename: () => void
  onConclude: (conclude: boolean) => void
}) {
  /** What a menu item does once the menu has closed, so focus lands where it should. */
  const afterMenu = useRef<() => void>(undefined)
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Conversation actions"
        className="invisible absolute right-1 bottom-1 flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none group-focus-within:visible group-hover:visible pointer-coarse:visible hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring data-[state=open]:visible data-[state=open]:bg-sidebar-accent data-[state=open]:text-foreground"
      >
        <EllipsisIcon className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-44 [&_[role=menuitem]]:cursor-pointer"
        onCloseAutoFocus={(event) => {
          const next = afterMenu.current
          afterMenu.current = undefined
          if (!next) return
          event.preventDefault()
          next()
        }}
      >
        {menu}
        <DropdownMenuItem className="text-[12.5px]" onSelect={() => (afterMenu.current = onRename)}>
          <PencilIcon />
          Rename
        </DropdownMenuItem>
        <CompactItem conversation={conversation} />
        <DropdownMenuItem className="text-[12.5px]" onSelect={() => onConclude(!concluded)}>
          <CircleCheckIcon />
          {concluded ? 'Resume' : 'Conclude'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Saves a conversation's new title; an empty one clears it. Failures show as a notification. */
export function saveTitle(id: number, value: string) {
  void api
    .action(RenameAction, { id, title: value.trim() })
    .catch((error: unknown) => store.notify({ level: 'error', message: errorMessage(error) }))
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
  conversation?: MenuConversation
  /** The agent's name without `@`: `ultimate`, `lander`, `sync`, … */
  name: string
  shown: boolean
  presence: Presence
  onOpen: () => void
  children: ReactNode
}) {
  const { title, brand } = useAgentTitle(name)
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
        <AgentMark name={name} presence={presence} />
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
  conversation: MenuConversation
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
        <CompactItem conversation={conversation} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Compacts a conversation's context: the gist stays, older turns leave it; the history stays stored. */
function CompactItem({ conversation }: { conversation: MenuConversation }) {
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

type ChildRowProps = {
  conversation: ConversationSummary
  row?: OverviewRow
  shown: boolean
  /** The primary agent's conversation. */
  primary?: number
  /** A pause parked its run. */
  parked?: boolean
}

/**
 * A subagent in one line under an In flight branch: its mark, role and `#id`, and its state word; its latest activity on
 * hover. `depth` indents a subagent's own subagents.
 */
export function SubagentLine({
  conversation,
  row,
  shown,
  primary,
  parked,
  depth,
}: ChildRowProps & { depth: number }) {
  const actions = useShell()
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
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
  const known = isSettledState(state) ? settledState[state] : undefined
  return (
    <button
      aria-current={shown ? 'true' : undefined}
      className={cn(
        'mx-2 flex h-6 w-[calc(100%-1rem)] min-w-0 cursor-pointer items-center gap-1.5 rounded-md pr-2 text-left font-mono text-[10.5px] outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
        shown && 'bg-sidebar-accent',
      )}
      data-child-conversation={conversation.id}
      data-selected={shown || undefined}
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

/** A subagent under its conversation. */
export function ChildRow({
  conversation,
  row,
  shown,
  primary,
  parked,
  isolated = false,
}: ChildRowProps & { isolated?: boolean }) {
  const actions = useShell()
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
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
      aria-current={shown ? 'true' : undefined}
      className={cn(
        'mx-1 flex w-[calc(100%-0.5rem)] cursor-pointer flex-col gap-1 rounded-md px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent/50 focus-visible:ring-1 focus-visible:ring-ring',
        shown && 'bg-sidebar-accent',
      )}
      data-child-conversation={conversation.id}
      data-selected={shown || undefined}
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
        {isolated && (
          <GitBranchIcon
            aria-label="Isolated checkout"
            className="size-3 shrink-0 text-muted-foreground"
          />
        )}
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
 * A standing row's state: @ultimate is the primary conversation, and a row that has no conversation yet asked no card
 * with the user, so it idles. `runStates` is each conversation's run state, as the overview keeps it.
 */
export const standingStateOf =
  (
    ultimateId: number | undefined,
    runStates: ReturnType<typeof useOverview>,
    parked: ReadonlySet<number>,
    log: MessagesData,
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
