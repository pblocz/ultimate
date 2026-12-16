import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { events, formatAgo, useEvents } from '@/sdk'
import { reads } from '@/sdk/client'
import type { ReadState } from '@/sdk/reads'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { LandingNoted, LandingsAction } from './refs.ts'
import type { Landing } from './types.ts'
import { groupLandings, groupRange, landedKeys, landingsOf } from './landing-list.ts'
import type { LandingGroup } from './landing-list.ts'
import { CommitCount } from './landing.tsx'
import { FeatureTag } from '@ultimate/ext/conversations/ui.tsx'
import type { ConversationSummary } from '@/sdk'
import type { ConversationState } from '@ultimate/lib/message-state.ts'
import { useShell, useSidebarState } from '@ultimate/ext/sidebar/ui.tsx'
import { LanderRow, landerPresence, landingOf } from './lander-row.tsx'
import type { LanderRowProps } from './lander-row.tsx'
import { useWorkspaceIndex } from './data.tsx'

/** What a lander's row shows: the conversation and the state it shows. */
export type LanderRowInput = {
  conversation: ConversationSummary
  /** Its state word, from `standingStateOf`. */
  state: ConversationState
  /** It, or a subagent of it, works now. */
  busy: boolean
  shown: boolean
  now: number
}

/**
 * The project's latest landings (up to 20), newest first. Read again whenever a landing note reaches conversation 1,
 * which is when a landing becomes something the sidebar can show.
 */
export function useLandings() {
  const noted = useEvents({ events: [LandingNoted], limit: 1 })?.[0]?.id
  // The page's shared read (`useAction`'s): a remounted sidebar, such as a phone's, shows it at once.
  const read = useMemo(
    () => reads.get(LandingsAction.extension, LandingsAction.name, { limit: 20 }),
    [],
  )
  useEffect(() => {
    const release = read.use({ onError: () => {} })
    return () => release()
  }, [read])
  const seen = useRef(noted)
  useEffect(() => {
    if (seen.current === noted) return
    seen.current = noted
    // oxlint-disable-next-line typescript/no-floating-promises -- a read reports failures and resolves undefined rather than rejecting.
    void read.refetch()
  }, [read, noted])
  const last = useRef<ReadState | undefined>(undefined)
  const state = useSyncExternalStore(
    useCallback((listener: () => void) => read.subscribe(listener), [read]),
    () => {
      const next = read.get()
      if (next !== last.current) last.current = next
      return next
    },
  )
  return useMemo(() => ((state.data as Landing[] | undefined) ?? []).slice(0, 20), [state])
}

const FIRST = 5

/**
 * A lander's row and, folding under it, what it landed: newest first, every recent landing of one feature as one row
 * with their commits summed. The row carries the `Landed` toggle on its second line, so a click on it folds the list
 * without opening the conversation. Each lander keys its own fold and `+N more` state, so two landers fold apart. A
 * lander that landed nothing yet has no toggle and no list.
 */
export function Landed({
  lander,
  landings,
  now,
  row,
}: {
  /** The lander conversation: its id keys this list's state. */
  lander: number
  /** The landings that lander made. */
  landings: readonly Landing[]
  now: number
  /** What the lander's row shows, without the fold toggle this section adds to it. */
  row: Omit<LanderRowProps, 'toggle'>
}) {
  const keys = landedKeys(lander)
  const [closed, setClosed] = useSidebarState<string[]>('closedSections', [])
  const [all, setAll] = useSidebarState<Record<string, boolean>>('landedAll', {})
  const groups = groupLandings(landings)
  if (!groups.length) return <LanderRow {...row} />
  const every = all[keys.all]
  return (
    <Collapsible
      aria-label="Landed"
      className="flex flex-col gap-px"
      data-sidebar-section={keys.closed}
      onOpenChange={(next) =>
        setClosed((previous) => [
          ...previous.filter((key) => key !== keys.closed),
          ...(next ? [] : [keys.closed]),
        ])
      }
      open={!closed.includes(keys.closed)}
    >
      <LanderRow {...row} toggle={<LandedToggle count={groups.length} />} />
      <CollapsibleContent className="flex flex-col gap-px">
        <ul className="flex flex-col">
          {(every ? groups : groups.slice(0, FIRST)).map((group) => (
            <LandedRow group={group} key={group.landings[0].entry} now={now} />
          ))}
        </ul>
        {groups.length > FIRST && (
          <More
            all={every}
            hidden={groups.length - FIRST}
            onToggle={() => setAll({ ...all, [keys.all]: !every })}
          />
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** The `Landed` toggle on the lander row's second line: what it landed, and how many features that is. */
function LandedToggle({ count }: { count: number }) {
  return (
    <CollapsibleTrigger
      aria-label="What this lander landed"
      className="group/landed flex shrink-0 cursor-pointer items-center gap-0.5 rounded-sm font-mono text-[10px] text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      data-landed-toggle
    >
      <ChevronRightIcon className="size-2.5 shrink-0 transition-transform group-data-[state=open]/landed:rotate-90" />
      Landed
      <span className="text-muted-foreground/60 tabular-nums">{count}</span>
    </CollapsibleTrigger>
  )
}

/**
 * One row of what a lander landed: a feature's landings summed. A row opens the branch that landed it (else the
 * project's keeper conversation at its landing note); the commit count opens the range in Review when the landings
 * follow each other.
 */
function LandedRow({ group, now }: { group: LandingGroup; now: number }) {
  const actions = useShell()
  const latest = group.landings[0]
  const commits = group.landings.reduce((sum, landing) => sum + landing.commits, 0)
  const single = group.landings.length === 1
  const from = latest.from
  const open = () => {
    if (from === undefined)
      events.emit('messages:open', {
        conversation: ROOT_CONVERSATION_ID,
        entry: latest.entry,
      })
    actions.showSurface('agent')
    actions.switchConversation(from ?? ROOT_CONVERSATION_ID)
  }
  return (
    <li
      className="mx-2 flex h-6 min-w-0 items-center gap-1.5 rounded-md pr-2 pl-2.5 font-mono text-[10px] text-muted-foreground hover:bg-sidebar-accent/50"
      data-landed={latest.sha}
    >
      <button
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-sm text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
        onClick={open}
        title={[
          ...new Set(
            group.landings.map(
              (landing) => `${landing.sha.slice(0, 7)} ${landing.title ?? group.label}`,
            ),
          ),
          from !== undefined ? `Open #${from}` : `Open #${ROOT_CONVERSATION_ID}/${latest.entry}`,
        ].join('\n')}
        type="button"
      >
        {group.feature ? (
          <FeatureTag className="max-w-full" feature={group.feature} />
        ) : (
          <span className="truncate font-sans text-[11.5px] text-foreground/80">{group.label}</span>
        )}
        {!single && (
          <span className="shrink-0 text-muted-foreground/70">×{group.landings.length}</span>
        )}
      </button>
      <CommitCount
        className="text-muted-foreground/80"
        count={commits}
        href={single ? latest.compare : undefined}
        range={groupRange(group.landings)}
      />
      {latest.at !== undefined && (
        <span
          className="w-6 shrink-0 text-right text-muted-foreground/60"
          title={new Date(latest.at).toLocaleString()}
        >
          {formatAgo(latest.at, now)}
        </span>
      )}
    </li>
  )
}

/** The `+N more` / `fewer` toggle at a section's end, aligned with its rows' titles. */
function More({ hidden, all, onToggle }: { hidden: number; all: boolean; onToggle: () => void }) {
  return (
    <button
      className="mx-2 h-5 cursor-pointer rounded-md pl-[26px] text-left font-mono text-[10px] text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      onClick={onToggle}
      type="button"
    >
      {all ? 'fewer' : `+${hidden} more`}
    </button>
  )
}

/**
 * A lander's row and its Landed fold: the landings that lander made, the state of its queue and when it last landed.
 */
export function useLanderRow(input: LanderRowInput): ReactNode {
  const index = useWorkspaceIndex()
  const landings = useLandings()
  const landing = landingOf(index, input.conversation.id)
  const presence = landerPresence(input.state, input.busy, landing)
  return (
    <Landed
      lander={input.conversation.id}
      landings={landingsOf(landings, input.conversation.id)}
      now={input.now}
      row={{
        conversation: input.conversation,
        index,
        now: input.now,
        presence,
        shown: input.shown,
        state: input.state,
        landing,
      }}
    />
  )
}
