/** A top-level conversation's row in the earlier and concluded lists: click shows it, the menu acts on it. */
import { CircleCheckIcon, EllipsisIcon, FoldVerticalIcon, PencilIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { api, cn, errorMessage, formatAgo, Provided } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { store } from '@/sdk/client'
import {
  ConversationPhase,
  FeatureTag,
  RenameAction,
  RowMenuItems,
  RowMenuTop,
  StateMark,
  SummaryHistory,
} from '@ultimate/ext/conversations/ui.tsx'
import type { ConversationState } from '@ultimate/ext/conversations/ui.tsx'
import { useShell } from '@ultimate/ext/sidebar/ui.tsx'

/** A conversation a row's menu acts on: its context and its id. */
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
        <RowMenuTop id={conversation.id} />
        {menu}
        <DropdownMenuItem className="text-[12.5px]" onSelect={() => (afterMenu.current = onRename)}>
          <PencilIcon />
          Rename
        </DropdownMenuItem>
        <CompactItem conversation={conversation} />
        <RowMenuItems id={conversation.id} />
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
