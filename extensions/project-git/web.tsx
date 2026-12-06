/** The Git state chip: how far the tracked repositories are from their upstream branches, and their rows. */
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { api, cn, defineWebExtension, formatAgo, useAction, useNow } from '@/sdk'
import { chipLabel, repoTally } from './label.tsx'
import { FetchAction, StateAction } from './refs.ts'
import type { RepoReading, UpstreamState } from './refs.ts'

const statusButton =
  '-mx-1 flex cursor-pointer items-center gap-1.5 rounded-sm px-1 transition-colors hover:bg-accent data-[state=open]:bg-accent'

const settingsFile = '.ultimate/settings.json'
/** The home folder as `~`, so a long path fits the row; the home folder itself stays whole. */
const short = (path: string) => path.replace(/^\/(?:home|Users)\/[^/]+(?=\/)/, '~')

/** One repository: its name, path and refs on the left, its counts and the age or the reason on the right. */
function Row({ repo, now }: { repo: RepoReading; now: number }) {
  const refs = [repo.branch, repo.upstream].filter(Boolean).join(' → ')
  const age =
    repo.fetchedAt === undefined ? undefined : formatAgo(repo.fetchedAt, now, { ago: true })
  return (
    <div className="flex min-w-0 items-start gap-2 px-3 py-2" data-git-repo>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] text-foreground/90">{repo.name}</span>
        <span className="block truncate text-[11px] text-muted-foreground/70" title={repo.path}>
          {short(repo.path)}
        </span>
        {refs && (
          <span className="block truncate text-[11px] text-muted-foreground/70">{refs}</span>
        )}
      </span>
      <span className="shrink-0 text-right text-[11px] tabular-nums">
        <span
          className={cn(
            'block',
            (repo.behind ?? 0) > 0 ? 'text-brand' : 'text-muted-foreground/70',
            repo.error !== undefined && 'text-warning',
          )}
        >
          {repoTally(repo) ?? repo.note}
        </span>
        {age !== undefined && repo.error === undefined && (
          <span className="block text-muted-foreground/70">fetched {age}</span>
        )}
        {repo.error !== undefined && <span className="block text-warning">{repo.error}</span>}
      </span>
    </div>
  )
}

/**
 * The popover's body: a row per tracked repository and the one button. Its own component, so a test renders it
 * without a portal. `refetch` asks the chip for the state again after a forced fetch, so the rows show its result.
 */
export function Details({
  state,
  refetch,
}: {
  state: UpstreamState
  refetch?: () => Promise<unknown>
}) {
  const now = useNow(60_000, state.repos.length > 0)
  const [busy, setBusy] = useState(false)
  const repos = state.repos
  return (
    <>
      {repos.length ? (
        <div className="divide-y divide-border/70">
          {repos.map((repo) => (
            <Row key={repo.path} repo={repo} now={now} />
          ))}
        </div>
      ) : (
        <p className="px-3 py-2 text-muted-foreground">
          No repository is tracked. Add folders to <code>trackedRepos</code> in the project's{' '}
          <code>{settingsFile}</code>.
        </p>
      )}
      <div className="flex justify-end px-3 py-1">
        <Button
          className="h-7 text-[11px] text-muted-foreground"
          disabled={busy || repos.length === 0}
          onClick={async () => {
            setBusy(true)
            try {
              await api.action(FetchAction)
            } catch {
              // A failed fetch is the reason on its own row, and it shows no notice.
            } finally {
              setBusy(false)
              await refetch?.()
            }
          }}
          size="sm"
          type="button"
          variant="ghost"
        >
          Fetch now
        </Button>
      </div>
    </>
  )
}

function Chip() {
  // The open pages poll: a fetch runs only while somebody looks, as an editor's does. A failure keeps the last answer.
  const state = useAction(StateAction, null, { every: 30_000, onError: () => {} })
  const label = state.data && chipLabel(state.data.repos)
  if (!state.data || !label) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label={`Git state: ${label.text}`}
          className={cn(statusButton, label.className)}
          data-git-state
          title={label.title}
          type="button"
        >
          <span>{label.text}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Git state"
        className="w-80 max-w-[calc(100vw-2rem)] divide-y divide-border/70 p-0 font-mono text-[11px]"
        side="top"
      >
        <Details refetch={state.refetch} state={state.data} />
      </PopoverContent>
    </Popover>
  )
}

export default defineWebExtension({
  slots: { 'statusline.right': [{ component: Chip, order: -1 }] },
})
