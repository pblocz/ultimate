import type { ReactNode } from 'react'
import { cn, formatAgo } from '@/sdk'
import { AgentMark, useAgentTitle } from '@ultimate/ext/conversations/ui.tsx'
import type { Presence } from '@ultimate/ext/conversations/ui.tsx'
import { stateTone, stateWord } from '@ultimate/ext/messages/ui.tsx'
import type { ConversationState } from '@ultimate/ext/messages/ui.tsx'
import { useShell } from '@ultimate/ext/sidebar/ui.tsx'
import { landerName } from '@ultimate/ext/workspaces/ui.tsx'
import type { WorkspaceConversation as ConversationSummary } from '@ultimate/ext/workspaces/ui.tsx'
import type { useWorkspaceIndex } from '@ultimate/ext/workspaces/ui.tsx'
import { CompactMenu } from './rows.tsx'

export type LanderRowProps = {
  conversation: ConversationSummary
  index: ReturnType<typeof useWorkspaceIndex>
  now: number
  presence: Presence
  shown: boolean
  state: ConversationState
  /** One of its submissions is landing now. */
  landing: boolean
  /** The `Landed` toggle, absent when the lander has landed nothing. */
  toggle?: ReactNode
}

/**
 * A lander's row, in two lines: its name and the folder it serves, with when it last landed and its menu; then its
 * state word (green `landing` while one of its submissions lands), how many submissions wait in its queue, and at the
 * right the toggle that folds what it landed. Its name is the conversation title without the `@`, so a lander of
 * another repository reads `Lander /repo/src`. A click opens it; the toggle is beside the conversation button, so a
 * click on the toggle folds the list instead.
 */
export function LanderRow({
  conversation,
  index,
  now,
  presence,
  shown,
  state,
  landing,
  toggle,
}: LanderRowProps) {
  const actions = useShell()
  const name = landerName(index, conversation) ?? 'lander'
  const [head, ...rest] = name.split(' ')
  const { title } = useAgentTitle(head)
  const folder = rest.join(' ')
  const queued = queueOf(index, conversation.id)
  const at = lastLandedAt(index, conversation.id)
  const word = landerWord(landing, state)
  return (
    <div
      className={cn(
        'group relative mx-2 flex h-11 items-center rounded-md transition-colors',
        shown ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50',
      )}
      data-conversation={conversation.id}
      data-lander-row={name}
      data-selected={shown || undefined}
      data-ui="sidebar-row"
    >
      <button
        aria-current={shown ? 'true' : undefined}
        className="flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-md pr-1 pl-2 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
        onClick={() => actions.switchConversation(conversation.id)}
        type="button"
      >
        <span className="flex w-full min-w-0 items-center gap-2 pr-5">
          <AgentMark name={head} presence={presence} />
          <span className="truncate text-[13px] leading-5 font-semibold text-foreground">
            {title}
          </span>
          {folder && (
            <span className="shrink-0 truncate font-mono text-[10px] text-muted-foreground/70">
              {folder}
            </span>
          )}
          {at !== undefined && (
            <span
              className="ml-auto shrink-0 font-mono text-[10px] text-muted-foreground/80"
              title={new Date(at).toLocaleString()}
            >
              {formatAgo(at, now)}
            </span>
          )}
        </span>
        <span className="flex w-full min-w-0 items-center gap-2 pr-16 font-mono text-[10px] leading-4 text-muted-foreground">
          {/* It lands without a model run: its word says what it is doing now, not only its conversation state. */}
          <span className={cn('shrink-0', word.tone)}>{word.word}</span>
          {queued > 0 && <span className="shrink-0 text-foreground/80">queue {queued}</span>}
        </span>
      </button>
      <CompactMenu className="absolute top-1 right-1" conversation={conversation} />
      {toggle && <span className="absolute right-1 bottom-1 flex items-center">{toggle}</span>}
    </div>
  )
}

/** Whether one of the lander conversation `id`'s submissions lands now. */
export function landingOf(index: ReturnType<typeof useWorkspaceIndex>, id: number) {
  return index.queue.some(
    (item) => item.state === 'landing' && index.landerConversations[item.source] === id,
  )
}

/**
 * A lander's mark: pulsing green while it lands, else pulsing brand while it works or is busy, amber while it waits on
 * the user, else idle.
 */
export const landerPresence = (
  state: ConversationState,
  busy: boolean,
  landing: boolean,
): Presence =>
  landing
    ? 'landing'
    : state === 'working' || (busy && state === 'waits')
      ? 'working'
      : state === 'waits'
        ? 'waiting'
        : 'idle'

/** Its second-line word and colour: green `landing` while a submission lands, else its state word as the state says. */
export const landerWord = (landing: boolean, state: ConversationState) =>
  landing
    ? { word: 'landing', tone: 'text-success' }
    : { word: stateWord(state), tone: stateTone[state] }

/** How many submissions wait in the lander conversation `id`'s queue. */
export function queueOf(index: ReturnType<typeof useWorkspaceIndex>, id: number) {
  const source = sourceOf(index, id)
  return index.queue.filter((item) => item.source === source && item.state === 'queued').length
}

/** When the lander conversation `id` last landed, from the outcomes the index keeps. */
export function lastLandedAt(index: ReturnType<typeof useWorkspaceIndex>, id: number) {
  return Object.values(index.results)
    .findLast((result) => result.lander === id && result.sha)
    ?.steps.at(-1)?.at
}

/** The repository folder a lander conversation serves. */
const sourceOf = (index: ReturnType<typeof useWorkspaceIndex>, id: number) =>
  Object.entries(index.landerConversations).find(([, lander]) => lander === id)?.[0]
