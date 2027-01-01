import { EllipsisIcon, FoldVerticalIcon, PencilIcon, PinIcon } from 'lucide-react'
import { useRef, useState } from 'react'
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
  RenameAction,
  RowMenuItems,
  RowMenuTop,
  SummaryHistory,
} from '@ultimate/ext/conversations/ui.tsx'
import type { OverviewRow } from '@ultimate/ext/conversations/types.ts'
import {
  conversationState,
  StateMark,
  stateTone,
  stateWord,
} from '@ultimate/ext/conversations/ui.tsx'
import type { ConversationState } from '@ultimate/ext/conversations/ui.tsx'
import type { MessagesData } from '@ultimate/ext/messages/refs.ts'
import { pinToggle } from './chats.ts'
import { usePins } from './state.tsx'

const notifyError = (error: unknown) =>
  store.notify({ level: 'error', message: errorMessage(error) })

/** Saves a chat's new title; an empty one clears it. A failure shows as a notification. */
export function saveTitle(id: number, value: string) {
  void api.action(RenameAction, { id, title: value.trim() }).catch(notifyError)
}

/** Idle chats stay on one line. A run or a state that needs attention adds a line below the title. */
export function OrdinaryRow({
  conversation,
  overview,
  log,
  primary,
  parked,
  docked,
  shown,
  unseen,
  now,
  onOpen,
}: {
  conversation: ConversationSummary
  overview?: OverviewRow
  log: MessagesData
  primary?: number
  parked?: boolean
  docked: boolean
  shown: boolean
  unseen: boolean
  now: number
  onOpen: () => void
}) {
  const [editing, setEditing] = useState(false)
  const cancelled = useRef(false)
  const row = useRef<HTMLButtonElement>(null)
  const { id, busy } = conversation
  const { activity, runState } = overview ?? {}
  const state = conversationState({ id, busy, runState, parked, primary, kind: 'other' }, log)
  const title = conversation.title ?? 'Untitled conversation'
  const latest = Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)
  const idle = state === 'idle'
  const age = latest > 0 && (
    <span className="ml-auto shrink-0 font-mono text-[10.5px] text-muted-foreground/80">
      {formatAgo(latest, now)}
    </span>
  )
  function rename() {
    cancelled.current = false
    setEditing(true)
  }
  return (
    <div className="group relative mx-2 min-w-0">
      <SummaryHistory id={id} title={title}>
        <button
          aria-current={shown ? 'page' : undefined}
          className={cn(
            'flex w-full min-w-0 cursor-pointer flex-col justify-center gap-0.5 rounded-md px-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring',
            idle ? 'h-7' : 'py-1',
            shown ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50',
          )}
          data-conversation={id}
          data-ui="ordinary-row"
          onClick={onOpen}
          onDoubleClick={docked ? rename : undefined}
          ref={row}
          tabIndex={editing ? -1 : undefined}
          type="button"
        >
          <span className="flex w-full min-w-0 items-center gap-1.5 pr-6">
            <StateMark
              state={state}
              unseen={unseen}
              unseenTone="amber"
              working={state === 'working' ? 'self' : undefined}
            />
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-[13px]',
                conversation.title
                  ? shown
                    ? 'text-foreground'
                    : 'text-foreground/85'
                  : 'text-muted-foreground',
              )}
            >
              {title}
            </span>
            {idle && age}
          </span>
          {!idle && (
            <span className="flex w-full min-w-0 items-center gap-1.5 pl-[18px] text-[11px] leading-4 text-muted-foreground">
              <Provided input={state === 'working' ? id : undefined} point={ConversationPhase}>
                {(phase) => (
                  <span className={cn('shrink-0 font-mono text-[10px]', stateTone[state])}>
                    {state === 'working' && phase && !phase.waiting ? phase.word : stateWord(state)}
                  </span>
                )}
              </Provided>
              {activity && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{activity}</span>
                </>
              )}
              {age}
            </span>
          )}
        </button>
      </SummaryHistory>
      {editing ? (
        <input
          aria-label="Conversation title"
          autoFocus
          className="absolute inset-x-1 top-0.5 z-10 h-6 rounded-sm border border-input bg-background px-1.5 text-[13px] outline-none focus-visible:ring-1 focus-visible:ring-ring"
          defaultValue={conversation.title ?? ''}
          onBlur={(event) => {
            setEditing(false)
            if (!cancelled.current) saveTitle(id, event.currentTarget.value)
          }}
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'Escape'))
              return
            cancelled.current = event.key === 'Escape'
            event.preventDefault()
            row.current?.focus()
          }}
        />
      ) : (
        <div className="absolute top-1 right-1">
          <ChatMenu conversation={conversation} docked={docked} onRename={rename} state={state} />
        </div>
      )}
    </div>
  )
}

/**
 * A chat row's `…` menu: rename the chat, compact its context, and pin it to the top of the sidebar or unpin it. The
 * caller places it in its own `group relative` row.
 */
export function ChatMenu({
  conversation,
  state,
  docked,
  onRename,
}: {
  conversation: ConversationSummary
  state: ConversationState
  docked: boolean
  onRename: () => void
}) {
  // The menu must close before the title input takes focus.
  const renameAfterMenu = useRef(false)
  const { id } = conversation
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Conversation actions"
        className={cn(
          'flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring data-[state=open]:bg-sidebar-accent data-[state=open]:text-foreground',
          docked &&
            'invisible group-focus-within:visible group-hover:visible pointer-coarse:visible data-[state=open]:visible',
        )}
      >
        <EllipsisIcon className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-44 [&_[role=menuitem]]:cursor-pointer"
        onCloseAutoFocus={(event) => {
          if (!renameAfterMenu.current) return
          renameAfterMenu.current = false
          event.preventDefault()
          onRename()
        }}
      >
        <RowMenuTop id={id} />
        <DropdownMenuItem
          className="text-[12.5px]"
          onSelect={() => (renameAfterMenu.current = true)}
        >
          <PencilIcon />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem
          className="text-[12.5px]"
          disabled={conversation.busy || state === 'paused'}
          onSelect={() => void api.compact(undefined, id).catch(notifyError)}
        >
          <FoldVerticalIcon />
          Compact context
        </DropdownMenuItem>
        <RowMenuItems id={id} />
        <PinItem id={id} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The menu's last item: pin the chat to the top of the sidebar, or unpin it. It reads the pins when the menu opens, so a
 * closed row does not subscribe to them.
 */
function PinItem({ id }: { id: number }) {
  const [pins, setPins] = usePins()
  const pinned = pins.includes(id)
  return (
    <DropdownMenuItem
      className="text-[12.5px]"
      onSelect={() => setPins((previous) => pinToggle(previous, id))}
    >
      <PinIcon />
      {pinned ? 'Unpin' : 'Pin to top'}
    </DropdownMenuItem>
  )
}
