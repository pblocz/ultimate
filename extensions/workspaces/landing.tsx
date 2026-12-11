import { cn } from 'cn'
import {
  ArrowUpRightIcon,
  CheckIcon,
  SquareArrowOutUpRightIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { MentionText } from '@/components/ai/message'
import { Button } from '@/components/ui/button'
import {
  AllProvided,
  api,
  definePoint,
  Fold,
  formatTime,
  Provided,
  useConversationSummary,
  useUltimate,
} from '@/sdk'
import { FeatureTag, useStandingName } from '@ultimate/ext/conversations/ui.tsx'
import { GithubAction } from './refs.ts'
import type { LanderOutcome } from './types.ts'
import type { ConversationSubject } from '@ultimate/ext/conversations/types.ts'

/** "open #id", with a dot while that conversation works. */
export function Open({
  id,
  className,
  label,
  entry,
}: {
  id: number
  className?: string
  label?: string
  entry?: number
}) {
  const { switchConversation } = useUltimate()
  const busy = useConversationSummary(id)?.busy
  return (
    <Button
      className={cn(
        'h-5 shrink-0 gap-1 px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground',
        className,
      )}
      onClick={() => switchConversation(id)}
      size="xs"
      title={`Show conversation #${id}`}
      variant="ghost"
    >
      {busy && <span className="size-1.5 shrink-0 animate-pulse-dot rounded-full bg-brand" />}
      <SquareArrowOutUpRightIcon className="size-3" />
      open {label ? `${label} ` : ''}#{id}
      {entry !== undefined ? `/${entry}` : ''}
    </Button>
  )
}

let repo: Promise<string | null> | undefined
/** The project's `github.com/<owner>/<repo>`, or null off GitHub; asked once per page. */
export function useGithubRepo() {
  const [url, setUrl] = useState<string | null>()
  useEffect(() => {
    repo ??= api.action(GithubAction).catch(
      // No repository: landings show their count without a link.
      () => null,
    )
    let live = true
    // oxlint-disable-next-line typescript/no-floating-promises -- repo converts action failures to null; the callback only updates state.
    void repo.then((value) => live && setUrl(value))
    return () => {
      live = false
    }
  }, [])
  return url
}

/**
 * Opens a review of a spec (`<base>...<sha>`, `branch:<name>`) in the app, or undefined while nothing reviews
 * (`review` provides it).
 */
export const Review = definePoint<string, (() => void) | undefined>('workspaces.review')

const external = (href: string, children: ReactNode, className?: string) => (
  <a
    className={cn(
      'inline-flex shrink-0 items-center gap-0.5 hover:text-foreground hover:underline',
      className,
    )}
    href={href}
    rel="noreferrer"
    target="_blank"
    title={`Compare on DiffsHub: ${href.replace(/^https:\/\/diffshub\.com\//, '')}`}
  >
    {children}
    <ArrowUpRightIcon className="size-2.5 opacity-60" />
  </a>
)

/**
 * "3 commits": opens a review of `range` (`<base>...<sha>`) while something reviews, with the DiffsHub compare `href`
 * as a small ↗ beside it; otherwise the count links to DiffsHub itself.
 */
export function CommitCount({
  count,
  href,
  range,
  className,
}: {
  count: number
  href?: string
  range?: string
  className?: string
}) {
  const label = `${count} commit${count === 1 ? '' : 's'}`
  const plain = href ? (
    external(href, label, className)
  ) : (
    <span className={cn('shrink-0', className)}>{label}</span>
  )
  if (!range) return plain
  return (
    <Provided input={range} point={Review}>
      {(open) =>
        open ? (
          <span className={cn('inline-flex shrink-0 items-center gap-1', className)}>
            <button
              className="cursor-pointer hover:text-foreground hover:underline"
              onClick={open}
              title={`Review ${range.replace(/\b([0-9a-f]{7})[0-9a-f]{33}\b/g, '$1')}`}
              type="button"
            >
              {label}
            </button>
            {href && external(href, null)}
          </span>
        ) : (
          plain
        )
      }
    </Provided>
  )
}

/**
 * What a submission lands as the feature its conversation had at submit time; a standing agent is only ever its
 * `@name`, whatever branch work it last submitted.
 */
function useSubject(from: number, subject?: ConversationSubject) {
  const agent = useStandingName(from)
  return agent ? { title: agent } : subject
}

/** The feature a submission lands, as one line: its feature tag and title, then `#id`. */
export function Subject({
  subject: given,
  from,
  className,
}: {
  subject?: ConversationSubject
  from: number
  className?: string
}) {
  const { switchConversation } = useUltimate()
  const subject = useSubject(from, given)
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5', className)}>
      {subject?.feature && <FeatureTag className="shrink-0" feature={subject.feature} />}
      <button
        className="min-w-0 cursor-pointer truncate font-sans text-[12.5px] text-foreground hover:underline"
        onClick={() => switchConversation(from)}
        title={`Open #${from}`}
        type="button"
      >
        {subject?.title ?? `#${from}`}
      </button>
      {subject?.title && <span className="shrink-0 text-muted-foreground/70">#{from}</span>}
    </span>
  )
}

/** What a landing card shows a provider of `LandingCardAdditions`, which adds to it and never replaces it. */
export type LandingCardAdditionsInput = {
  /** The submitting conversation. */
  from: number
  /** How the submission ended, where the card has it: the submitter's report and the lander log's outcome. */
  outcome?: LanderOutcome
  /** The submitter's breadcrumb, when the card has it. */
  sourceEntry?: number
  /** The landed commit, also where the folded line shows none. */
  sha?: string
}

/**
 * What other extensions add below a landing's built-in details, in discovery order (the `AllProvided` rows pattern).
 * Each returns one addition; with no addition the card gains no row and no space. It cannot replace the card.
 */
export const LandingCardAdditions = definePoint<LandingCardAdditionsInput, ReactNode>(
  'workspaces.landingCardAdditions',
)

export type LandingTone = 'landed' | 'pushFailed' | 'failed'
const tones = {
  landed: ['border-l-success/70', 'text-success', CheckIcon, 'landed'],
  pushFailed: ['border-l-warning/70', 'text-warning', TriangleAlertIcon, 'push failed'],
  failed: ['border-l-error/70', 'text-error', XIcon, 'not landed'],
} as const

/**
 * The additions of every provider, one after another below the built-in details; nothing at all when no provider has
 * any, so the card gains no row and no space.
 */
function Additions({ input }: { input: LandingCardAdditionsInput }) {
  return (
    <AllProvided input={input} point={LandingCardAdditions}>
      {(values) => {
        const shown = values.filter(
          (value) => value !== undefined && value !== null && value !== false && value !== '',
        )
        // `Children.toArray` keys an addition by its position (`.0`), which React 19 warns about as an implicit key.
        return shown.map((value, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- An addition has no id; its discovery order is its place.
          <Fragment key={index}>{value}</Fragment>
        ))
      }}
    </AllProvided>
  )
}

/**
 * A landing's clock time, `18:07`, at the right end of its landed line; the full date and time in its tooltip. A
 * landing recorded before the lander kept its time has none, and shows no slot.
 */
export function LandedAt({ at }: { at?: number }) {
  if (at === undefined) return null
  return (
    <time
      className="shrink-0 text-[11px] text-muted-foreground/60"
      title={new Date(at).toLocaleString()}
    >
      {formatTime(at)}
    </time>
  )
}

/**
 * A landing as one card: the feature it lands (tag, title, summary) from its conversation's summary at submit time,
 * the outcome's headline, then `children` (commits, flaky checks, steps). The lander's log, the submitter's report and
 * the root's note all show it. In a chat it folds to one line: the outcome, the feature, `sha`.
 */
export function LandingCard({
  card,
  tone,
  headline,
  subject,
  from,
  sha,
  at,
  divergence,
  sourceEntry,
  outcome,
  children,
}: {
  /** The entry that shows it, which keeps its fold state. */
  card: number
  tone: LandingTone
  headline: ReactNode
  subject?: ConversationSubject
  /** The submitting conversation. */
  from: number
  /** The landed commit, for the folded line. */
  sha?: string
  at?: ReactNode
  divergence?: string
  sourceEntry?: number
  /** How the submission ended, for providers of `LandingCardAdditions`. */
  outcome?: LanderOutcome
  children?: ReactNode
}) {
  const [border, color, Icon, label] = tones[tone]
  const named = useSubject(from, subject)
  return (
    <Fold
      card={card}
      summary={
        <>
          <Icon className={cn('size-3 shrink-0', color)} />
          <span className={cn('shrink-0', color)}>{label}</span>
          {named?.feature && <FeatureTag className="shrink-0" feature={named.feature} />}
          <span className="min-w-0 truncate text-foreground/80">{named?.title ?? `#${from}`}</span>
          {named?.title && <span className="shrink-0">#{from}</span>}
          {sha && <span className="shrink-0">· {sha.slice(0, 7)}</span>}
        </>
      }
    >
      <section
        className={cn(
          'min-w-0 rounded-md border border-l-2 border-border bg-muted/20 font-mono text-[12px]',
          border,
        )}
        data-landing={tone}
      >
        <header className="space-y-1 border-b border-border/60 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <Icon className={cn('size-3.5 shrink-0', color)} />
            <Subject className="flex-1" from={from} subject={subject} />
            {sourceEntry !== undefined && <Open id={from} entry={sourceEntry} />}
          </div>
          {subject?.summary && (
            <p className="pl-5.5 font-sans text-[12.5px] leading-relaxed text-muted-foreground">
              {subject.summary}
            </p>
          )}
        </header>
        <div className="space-y-1.5 px-3 py-2.5 pl-8.5">
          <div className="flex items-start gap-2">
            <span className="min-w-0 flex-1 break-words text-foreground/90">{headline}</span>
            {at}
          </div>
          {divergence && (
            <p className="flex items-baseline gap-2 text-muted-foreground">
              <span className="shrink-0 text-[11px]">Diverged</span>
              <span className="min-w-0 font-sans text-[12.5px] break-words">
                <MentionText text={divergence} />
              </span>
            </p>
          )}
          {children}
          <Additions input={{ from, outcome, sourceEntry, sha: outcome?.sha ?? sha }} />
        </div>
      </section>
    </Fold>
  )
}
