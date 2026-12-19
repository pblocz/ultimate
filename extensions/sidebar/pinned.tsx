import { PinIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn, formatAgo, ParkedRuns, Provided } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { ConversationPhase, FeatureTag, SummaryHistory } from '@ultimate/ext/conversations/ui.tsx'
import type { OverviewRow } from '@ultimate/ext/conversations/types.ts'
import { conversationState, stateTone, stateWord } from '@ultimate/ext/conversations/ui.tsx'
import { isUnseen } from '@ultimate/ext/conversations/ui.tsx'
import type { ConversationState } from '@ultimate/ext/conversations/ui.tsx'
import type { MessagesData } from '@ultimate/ext/messages/refs.ts'
import { splitPinned } from './chats.ts'
import { useChatRows } from './ordinary.tsx'
import { ChatMenu, saveTitle } from './row.tsx'
import { usePins, useShell } from './state.tsx'
import { UnderRow } from '@ultimate/ext/conversations/ui.tsx'
import { SubagentFold } from '@ultimate/ext/subagents/ui.tsx'

/** A pinned row's state dot, drawn as the In flight branch row draws its own; `unseen` keeps a new answer amber. */
const dots: Record<ConversationState | 'unseen', { className: string; status: string }> = {
  unseen: { className: 'bg-amber-400', status: 'waiting' },
  working: { className: 'animate-pulse-dot bg-brand', status: 'working' },
  waits: { className: 'bg-amber-400', status: 'waiting' },
  paused: { className: 'bg-amber-400', status: 'paused' },
  awaiting: { className: 'bg-brand', status: 'awaiting' },
  done: { className: 'bg-success', status: 'done' },
  failed: { className: 'bg-error', status: 'failed' },
  idle: { className: 'bg-muted-foreground/40', status: 'idle' },
}

/**
 * The chats the user pinned to the top of the sidebar, between the automations and the In flight branches, the newest
 * pin first. It draws nothing while no chat is pinned.
 */
export function PinnedConversations() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => <PinnedList parked={parked} />}
    </Provided>
  )
}

/** The group's rows, apart from the hook that reads them, so a test can render it with its own chats. */
export function PinnedList({ parked }: { parked?: ReadonlySet<number> }) {
  const { docked, list, log, now, overview, primary, seen, shownId } = useChatRows(parked)
  const [pins] = usePins()
  const { pinned } = splitPinned(list, pins)
  if (pinned.length === 0) return null
  return (
    <ul
      aria-label="Pinned conversations"
      className="mb-1 flex flex-col gap-px border-b border-border/60 pb-1"
      data-sidebar-pinned
    >
      {pinned.map((conversation) => (
        <PinnedRow
          conversation={conversation}
          docked={docked}
          key={conversation.id}
          log={log}
          now={now}
          overview={overview[conversation.id]}
          parked={parked?.has(conversation.id)}
          primary={primary}
          shown={conversation.id === shownId}
          unseen={isUnseen(conversation, seen, shownId)}
        >
          <SubagentFold conversation={conversation.id} defaultOpen />
        </PinnedRow>
      ))}
    </ul>
  )
}

/**
 * One pinned chat: the pin glyph, the state dot and the title, then its label tag, state word and age. It always says
 * where the chat stands, also while idle, because the group is there to be watched.
 */
export function PinnedRow({
  conversation,
  overview,
  log,
  primary,
  parked,
  docked,
  shown,
  unseen,
  now,
  children,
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
  /** What sits under the row, such as its subagents. */
  children?: ReactNode
}) {
  const actions = useShell()
  const [editing, setEditing] = useState(false)
  const cancelled = useRef(false)
  const row = useRef<HTMLButtonElement>(null)
  const { id, busy } = conversation
  const { feature, runState } = overview ?? {}
  const state = conversationState({ id, busy, runState, parked, primary, kind: 'other' }, log)
  const title = conversation.title ?? 'Untitled conversation'
  const latest = Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)
  const dot = dots[unseen ? 'unseen' : state]
  return (
    <li>
      <div className="group relative">
        <SummaryHistory id={id} title={title}>
          <button
            aria-current={shown ? 'page' : undefined}
            className={cn(
              'mx-2 flex w-[calc(100%-1rem)] min-w-0 cursor-pointer flex-col gap-0.5 rounded-md py-1 pr-2 pl-2 text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
              shown && 'bg-sidebar-accent',
            )}
            data-conversation={id}
            data-ui="pinned-row"
            onClick={() => actions.switchConversation(id)}
            ref={row}
            tabIndex={editing ? -1 : undefined}
            type="button"
          >
            <span className="flex w-full min-w-0 items-center gap-1.5 pr-5">
              <PinIcon aria-hidden="true" className="size-3 shrink-0 text-muted-foreground/70" />
              <span
                className={cn('size-1.5 shrink-0 rounded-full', dot.className)}
                data-status={dot.status}
              />
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-[12px]',
                  shown ? 'text-foreground' : 'text-foreground/85',
                )}
              >
                {title}
              </span>
            </span>
            <span className="flex w-full min-w-0 items-center gap-1.5 pl-[30px] font-mono text-[10px] leading-4 text-muted-foreground">
              {feature && <FeatureTag feature={feature} />}
              <Provided input={state === 'working' ? id : undefined} point={ConversationPhase}>
                {(phase) => (
                  <span className={cn('shrink-0', stateTone[state])}>
                    {state === 'working' && phase && !phase.waiting ? phase.word : stateWord(state)}
                  </span>
                )}
              </Provided>
              {latest > 0 && (
                <span className="ml-auto shrink-0 pl-1 text-muted-foreground/60">
                  {formatAgo(latest, now)}
                </span>
              )}
            </span>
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
              if (
                event.nativeEvent.isComposing ||
                (event.key !== 'Enter' && event.key !== 'Escape')
              )
                return
              cancelled.current = event.key === 'Escape'
              event.preventDefault()
              row.current?.focus()
            }}
          />
        ) : (
          <div className="absolute top-0.5 right-2 size-5">
            <ChatMenu
              conversation={conversation}
              docked={docked}
              onRename={() => {
                cancelled.current = false
                setEditing(true)
              }}
              state={state}
            />
          </div>
        )}
      </div>
      {children}
      <UnderRow id={id} />
    </li>
  )
}
