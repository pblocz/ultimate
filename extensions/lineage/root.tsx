import type { ReactNode } from 'react'
import { useRef, useState } from 'react'
import { cn, formatAgo, Provided, useDocOf } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import {
  ConversationLogDoc,
  conversationState,
  emptyConversationLog,
} from '@ultimate/lib/message-state.ts'
import { useCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import {
  ConversationPhase,
  FeatureTag,
  SummaryHistory,
  UnderRow,
  useOverview,
} from '@ultimate/ext/conversations/ui.tsx'
import { useShell } from '@ultimate/ext/sidebar/ui.tsx'
import { RowMenu, saveTitle } from './rows.tsx'
import { Section } from './section.tsx'

/** Where an open branch stands, in a word or two, and how loud to say it. */
function useBranchState(
  conversation: ConversationSummary,
  working: boolean,
  phase: { word: string; waiting: boolean } | undefined,
  parked: boolean,
  queued: 'submitted' | 'landing' | undefined,
) {
  const log = useDocOf(1, ConversationLogDoc) ?? emptyConversationLog
  const runState = useOverview()[conversation.id]?.runState
  const primary = useCoordinator()?.id
  if (queued === 'landing') return { label: 'landing', tone: 'success' } as const
  if (queued) return { label: 'submitted', tone: 'success' } as const
  // A pause holds its run: nothing of it executes until Play.
  if (parked) return { label: 'paused', tone: 'paused' } as const
  // The sidebar's one conversation state; `working` also counts its subagents' runs.
  const state = conversationState(
    { id: conversation.id, kind: 'other', runState, busy: working, primary },
    log,
  )
  if (state === 'working')
    return {
      label: phase && !phase.waiting ? phase.word : 'working',
      tone: 'brand',
    } as const
  if (state === 'waits') return { label: 'waits on you', tone: 'waiting' } as const
  if (state === 'awaiting') return { label: 'awaiting @ultimate', tone: 'awaiting' } as const
  if (state === 'failed') return { label: 'failed', tone: 'failed' } as const
  return { label: 'idle', tone: 'quiet' } as const
}

const tones = {
  failed: 'text-error',
  success: 'text-success',
  brand: 'text-brand',
  awaiting: 'text-brand',
  waiting: 'text-amber-700 dark:text-amber-300',
  paused: 'text-warning',
  quiet: 'text-muted-foreground/70',
}

/** The `data-status` hook of a row's dot, for themes. */
const statusOf = {
  failed: 'failed',
  success: 'done',
  brand: 'working',
  awaiting: 'awaiting',
  waiting: 'waiting',
  paused: 'paused',
  quiet: 'idle',
} as const

type FlightProps = {
  conversation: ConversationSummary
  working: boolean
  /** A pause parked its run. */
  parked?: boolean
  /** `submitted` or `landing` while the lander holds a submission of it. */
  queued?: 'submitted' | 'landing'
  shown: boolean
  now: number
  /** The commits and edits line its worktree owner draws, when it has work. */
  work?: ReactNode
  /** The row menu's worktree items, from its worktree owner. */
  menu?: ReactNode
  /** Its subagents, one line each. */
  children?: ReactNode
  onConclude: (conclude: boolean) => void
}

/** One open branch: its feature and title, where it stands, and its age; click opens it. */
function FlightRow(props: FlightProps) {
  return (
    <Provided input={props.working ? props.conversation.id : undefined} point={ConversationPhase}>
      {(phase) => <PhasedFlightRow {...props} phase={phase} />}
    </Provided>
  )
}

function PhasedFlightRow({
  conversation,
  working,
  parked = false,
  queued,
  shown,
  now,
  work,
  menu,
  children,
  onConclude,
  phase,
}: FlightProps & { phase?: { word: string; waiting: boolean } }) {
  const actions = useShell()
  const [editing, setEditing] = useState(false)
  const cancelled = useRef(false)
  const feature = useOverview()[conversation.id]?.feature
  const state = useBranchState(conversation, working, phase, parked, queued)
  const latest = Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)
  const title = conversation.title ?? `#${conversation.id}`
  return (
    <li>
      <div className="group relative">
        {editing && (
          <input
            aria-label="Conversation title"
            autoFocus
            className="absolute inset-x-2 top-0.5 z-10 h-6 rounded-sm border border-input bg-background px-1.5 text-[12px] outline-none focus-visible:ring-1 focus-visible:ring-ring"
            defaultValue={conversation.title ?? ''}
            onBlur={(event) => {
              setEditing(false)
              if (!cancelled.current) saveTitle(conversation.id, event.currentTarget.value)
            }}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing)
                event.currentTarget.blur()
              if (event.key === 'Escape') {
                cancelled.current = true
                event.currentTarget.blur()
              }
            }}
          />
        )}
        <SummaryHistory id={conversation.id} title={title}>
          <button
            aria-current={shown ? 'true' : undefined}
            className={cn(
              'mx-2 flex w-[calc(100%-1rem)] min-w-0 cursor-pointer flex-col gap-0.5 rounded-md py-1 pr-2 pl-2.5 text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
              shown && 'bg-sidebar-accent',
            )}
            data-in-flight={conversation.id}
            onClick={() => actions.switchConversation(conversation.id)}
            type="button"
          >
            <span className="flex w-full min-w-0 items-center gap-1.5 pr-5">
              <span
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  state.tone === 'brand'
                    ? 'animate-pulse-dot bg-brand'
                    : state.tone === 'awaiting'
                      ? 'bg-brand'
                      : state.tone === 'waiting' || state.tone === 'paused'
                        ? 'bg-amber-400'
                        : state.tone === 'success'
                          ? 'bg-success'
                          : state.tone === 'failed'
                            ? 'bg-error'
                            : 'bg-muted-foreground/40',
                )}
                data-status={statusOf[state.tone]}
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
            <span className="flex w-full min-w-0 items-center gap-1.5 pl-3 font-mono text-[10px] leading-4 text-muted-foreground">
              {feature && <FeatureTag feature={feature} />}
              <span className={cn('shrink-0', tones[state.tone])}>{state.label}</span>
              {latest > 0 && (
                <span className="ml-auto shrink-0 pl-1 text-muted-foreground/60">
                  {formatAgo(latest, now)}
                </span>
              )}
            </span>
          </button>
        </SummaryHistory>
        {!editing && (
          // Beside the title rather than at the bottom right, where the age is.
          <div className="absolute top-0.5 right-2 size-5">
            <RowMenu
              concluded={false}
              conversation={conversation}
              menu={menu}
              onConclude={onConclude}
              onRename={() => {
                cancelled.current = false
                setEditing(true)
              }}
            />
          </div>
        )}
      </div>
      {work && (
        // Its own line under the row's button, so its links never nest in it.
        <span
          className="flex min-w-0 items-center gap-2 pr-2 pb-0.5 pl-[30px] font-mono text-[10px] leading-4 text-muted-foreground/80"
          data-flight-work={conversation.id}
        >
          {work}
        </span>
      )}
      {children}
      <UnderRow id={conversation.id} />
    </li>
  )
}

/** An open branch for the In flight section, with whether it (or a subagent of it) works and its subagent lines. */
export type Flight = {
  conversation: ConversationSummary
  working: boolean
  parked?: boolean
  /** `submitted` or `landing` while the lander holds a submission of it. */
  queued?: 'submitted' | 'landing'
  /** The commits and edits line its worktree owner draws, when it has work. */
  work?: ReactNode
  /** The row menu's worktree items, from its worktree owner. */
  menu?: ReactNode
  subagents?: ReactNode
}

/**
 * In flight · N: every open branch across the project's trees, newest input first, each with its feature, state, age,
 * its work so far and its subagents nested below it. It replaces the per-root tree; concluded and landed work sits in
 * the Landed, Earlier and Concluded folds.
 */
export function InFlight({
  flights,
  shownId,
  now,
  onConclude,
}: {
  flights: Flight[]
  shownId?: number
  now: number
  onConclude: (id: number, conclude: boolean) => void
}) {
  if (!flights.length) return null
  return (
    <Section count={flights.length} id="in-flight" label="In flight">
      <ul className="flex flex-col gap-px">
        {flights.map((flight) => (
          <FlightRow
            conversation={flight.conversation}
            key={flight.conversation.id}
            now={now}
            onConclude={(conclude) => onConclude(flight.conversation.id, conclude)}
            parked={flight.parked}
            queued={flight.queued}
            shown={flight.conversation.id === shownId}
            work={flight.work}
            menu={flight.menu}
            working={flight.working}
          >
            {flight.subagents}
          </FlightRow>
        ))}
      </ul>
    </Section>
  )
}
