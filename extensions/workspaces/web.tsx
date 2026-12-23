import type { ReactNode } from 'react'
import { CheckIcon, ChevronRightIcon, GitMergeIcon, TriangleAlertIcon, XIcon } from 'lucide-react'
import { MentionText } from '@/components/ai/message'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  cn,
  column,
  defineWebExtension,
  InputSummary,
  LandingMark,
  ProjectLabel,
  provide,
  useConversation,
  useConversations,
  useTranscript,
} from '@/sdk'
import { BranchRow } from '@ultimate/ext/lineage/ui.tsx'
import { useBranchRow } from './branch-row.tsx'
import { useLandingMark } from './landing-mark.tsx'
import { landerName } from './lander-name.ts'
import { useWorkspaceIndex } from './data.tsx'
import { CommitCount, LandedAt, LandingCard, useGithubRepo } from './landing.tsx'
import { headline, LanderLogEntry, LanderReport, toneOf, WorkspaceCall } from './log.tsx'
import { compareUrl } from '@ultimate/lib/compare.ts'
import { AgentName } from '@ultimate/ext/messages/ui.tsx'
import { ChildBadge, ChildIsolated, ChildResult } from '@ultimate/ext/subagents/ui.tsx'
import { StatusLineCwd } from '@ultimate/ext/status-line/ui.tsx'
import type { StatusLineCwdValue } from '@ultimate/ext/status-line/ui.tsx'
import type { InputLine } from '@/sdk'
import type { WorkspaceIndex } from './types.ts'
import { IsolateBadge, IsolatedIcon, Landed } from './child.tsx'
import { ConversationsListed } from '@ultimate/ext/conversations/ui.tsx'
import { LanderSidebar, useLanderListed } from './sidebar.tsx'
import { worktreeLabel } from './project-label.ts'
import type { EntryRecord } from '@earendil-works/pi-durable'

/** The lander's note in the root: the landing's card, from the note's own data, with the state it froze. */
export function LandingNote({ entry }: { entry: EntryRecord }) {
  const {
    from,
    at,
    landedAt,
    divergence,
    sha,
    base,
    target,
    title,
    summary,
    feature,
    commits,
    paths,
    more,
    pushed,
    abstract,
    repository,
  } = entry.data as {
    from: number
    at?: number
    /** When the landing was recorded; a note from before the lander kept it has none. */
    landedAt?: number
    divergence?: string
    sha: string
    base?: string
    target: string
    title?: string
    summary?: string
    feature?: string
    commits: { sha: string; subject: string }[]
    paths: string[]
    more: number
    pushed?: string
    abstract?: { at: number; text: string }
    repository?: { folder: string; github: string | null }
  }
  const project = useGithubRepo()
  // A landing in another repository than the project's links to that repository.
  const github = repository ? repository.github : project
  // A note from before landings recorded their base: the landing before it, where the lander's serial queue left the
  // target.
  const transcript = useTranscript()
  const previous = base
    ? undefined
    : (
        transcript.findLast(
          (other) =>
            other.kind === 'lineage.note' &&
            other.id < entry.id &&
            (other.data as { source?: string })?.source === 'lander',
        )?.data as { sha?: string } | undefined
      )?.sha
  const rangeBase = base ?? previous
  return (
    <div data-lineage-note="lander">
      <LandingCard
        card={entry.id}
        sha={sha}
        from={from}
        at={<LandedAt at={landedAt} />}
        sourceEntry={at}
        divergence={divergence}
        headline={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>
              Landed {sha.slice(0, 7)} on {target}
              {repository ? ` in ${repository.folder}` : ''}
              {pushed ? ` · pushed to ${pushed}` : ''}
            </span>
            <CommitCount
              className="text-muted-foreground"
              count={commits.length + more}
              href={github && rangeBase ? compareUrl(github, rangeBase, sha) : undefined}
              range={rangeBase ? `${rangeBase}...${sha}` : undefined}
            />
          </span>
        }
        subject={{
          ...(title ? { title } : {}),
          ...(summary ? { summary } : {}),
          ...(feature ? { feature } : {}),
        }}
        tone="landed"
      >
        {paths.length > 0 && (
          <p className="break-words text-muted-foreground">Changed: {paths.join(', ')}</p>
        )}
        {abstract && (
          <Collapsible className="group/state">
            <CollapsibleTrigger className="flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
              <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/state:rotate-90" />
              State at landing
              <span className="text-muted-foreground/70">
                · #{from}/{abstract.at}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-1 pl-4 font-sans text-[12.5px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
              <MentionText text={abstract.text} />
            </CollapsibleContent>
          </Collapsible>
        )}
      </LandingCard>
    </div>
  )
}

/** The lander's conversation is its log: in place of a composer, a line saying what it is. */
function LanderComposer({ core, dock }: { core: ReactNode; dock?: boolean }) {
  const id = useConversation((conversation) => conversation.id)
  const landers = Object.values(useWorkspaceIndex().landerConversations)
  if (id === undefined || !landers.includes(id)) return core
  return (
    <div className={cn(column(dock), 'pb-3')}>
      <div
        className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3.5 py-2.5 text-[12.5px] text-muted-foreground"
        data-lander-log={id}
      >
        <GitMergeIcon className="size-4 shrink-0 text-brand" />
        The landing log. The lander is code, not a model: each submission's outcome goes back to its
        branch.
      </div>
    </div>
  )
}

/**
 * The lander's own name in message cards, `lander` or `lander <folder>`, so two landers read apart; landers from before
 * their label are found in the index.
 */
function useLanderName(id: number) {
  const conversations = useConversations()
  return landerName(
    useWorkspaceIndex(),
    conversations.find((conversation) => conversation.id === id),
  )
}

function useChildResult({ action, output }: { action: string; output: string }) {
  return action === 'land' || action === 'discard' ? <Landed output={output} /> : undefined
}

const landerTones = {
  landed: {
    fill: 'bg-success/[0.07]',
    edge: 'border-success/25',
    tone: 'text-success',
    Icon: CheckIcon,
  },
  pushFailed: {
    fill: 'bg-warning/[0.07]',
    edge: 'border-warning/25',
    tone: 'text-warning',
    Icon: TriangleAlertIcon,
  },
  failed: {
    fill: 'bg-error/[0.07]',
    edge: 'border-error/25',
    tone: 'text-error',
    Icon: XIcon,
  },
} as const

/** The workspace of conversation `id` for the composer's `Cwd` item. */
function useStatusLineCwd(id: number): StatusLineCwdValue | undefined {
  return useWorkspaceIndex().items[String(id)]
}

/** The strip row of a lander report: its outcome tone, icon, label and headline. */
function landerInput(entry: EntryRecord): InputLine | undefined {
  if (entry.kind !== 'workspaces.lander-report') return undefined
  const { outcome } = entry.data as {
    id: string
    outcome: WorkspaceIndex['results'][string]
  }
  const { fill, edge, tone, Icon } = landerTones[toneOf(outcome)]
  return {
    label: 'lander',
    text: headline(outcome, outcome.target),
    tint: {
      fill,
      edge,
      tone,
      icon: <Icon aria-hidden="true" className={cn('size-3.5 shrink-0', tone)} />,
    },
  }
}

export default defineWebExtension({
  composer: LanderComposer,
  slots: {
    'sidebar.header': [{ id: 'workspaces.lander', component: LanderSidebar }],
  },
  provides: [
    provide(ChildBadge, (id: number) => <IsolateBadge childId={id} />),
    provide(ChildIsolated, (id: number) => <IsolatedIcon childId={id} />),
    provide(ChildResult, useChildResult),
    provide(AgentName, useLanderName),
    provide(ProjectLabel, worktreeLabel),
    provide(LandingMark, useLandingMark),
    provide(BranchRow, useBranchRow),
    provide(ConversationsListed, useLanderListed),
    provide(InputSummary, landerInput),
    provide(StatusLineCwd, useStatusLineCwd),
  ],
  tools: { workspace: WorkspaceCall },
  entries: {
    'lineage.note': ({ entry, core }) =>
      (entry.data as { source?: string })?.source === 'lander' ? (
        <LandingNote entry={entry} />
      ) : (
        core
      ),
    'ultimate.lander': LanderLogEntry,
    'workspaces.lander-report': LanderReport,
  },
})
