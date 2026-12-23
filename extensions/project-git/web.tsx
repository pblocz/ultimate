/**
 * The Git state chip, how far the tracked repositories are from their upstream branches, its rows, the Git panel and
 * the command that opens it.
 */
import { GitBranchIcon } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  api,
  cn,
  defineWebExtension,
  errorMessage,
  formatAgo,
  useAction,
  useExtensionUiState,
  useNow,
  useUltimate,
} from '@/sdk'
import type { UltimateActions } from '@/sdk'
import { chipLabel, repoTally, short } from './label.tsx'
import { GitPanel } from './panel.tsx'
import type { PanelState } from './panel.tsx'
import { StartBranchAction } from '@ultimate/ext/lineage/ui.tsx'
import { FetchAction, MergeAction, StateAction, SyncAction } from './refs.ts'
import type { RepoReading, UpstreamState } from './refs.ts'

const statusButton =
  '-mx-1 flex cursor-pointer items-center gap-1.5 rounded-sm px-1 transition-colors hover:bg-accent data-[state=open]:bg-accent'

const settingsFile = '.ultimate/settings.json'

/**
 * Open the Git panel on one repository's Local side: the state the panel keeps is the extension's own, so a click on
 * a row reaches the panel that the shell mounts beside the conversation.
 */
export function openHistory(
  openPanel: UltimateActions['openPanel'],
  choose: (state: PanelState) => void,
) {
  return (repo: RepoReading) => {
    choose({ path: repo.path, side: 'local' })
    openPanel('git')
  }
}

/**
 * One repository: its name, path and refs on the left, its counts, age and Sync on the right, the reason for a
 * failure on a line of its own, so a long Git message wraps instead of widening the row.
 */
export function Row({
  repo,
  now,
  onSync,
  onOpen,
  syncing,
}: {
  repo: RepoReading
  now: number
  onSync: (repo: RepoReading) => void
  /** A click on the repository's own part opens its commits; the Sync button keeps its own click. */
  onOpen?: (repo: RepoReading) => void
  syncing: boolean
}) {
  const refs = [repo.branch, repo.upstream].filter(Boolean).join(' → ')
  const age =
    repo.fetchedAt === undefined ? undefined : formatAgo(repo.fetchedAt, now, { ago: true })
  const tally = repoTally(repo)
  const name = (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[12px] text-foreground/90">{repo.name}</span>
      <span className="block truncate text-[11px] text-muted-foreground/70" title={repo.path}>
        {short(repo.path)}
      </span>
      {refs && <span className="block truncate text-[11px] text-muted-foreground/70">{refs}</span>}
    </span>
  )
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-1 px-3 py-2" data-git-repo>
      {onOpen ? (
        <button
          aria-label={`Show the commits of ${repo.name}`}
          className="flex min-w-0 flex-1 cursor-pointer text-left hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          data-git-open
          onClick={() => onOpen(repo)}
          title={`Show the commits of ${repo.name}`}
          type="button"
        >
          {name}
        </button>
      ) : (
        name
      )}
      <span className="flex shrink-0 flex-col items-end gap-0.5 text-right text-[11px] tabular-nums">
        <span
          className={cn(
            'block',
            (repo.behind ?? 0) > 0 ? 'text-brand' : 'text-muted-foreground/70',
            repo.error !== undefined && 'text-warning',
          )}
        >
          {tally ?? repo.note}
        </span>
        {age !== undefined && repo.error === undefined && (
          <span className="block text-muted-foreground/70">fetched {age}</span>
        )}
        {tally !== undefined && (
          <Button
            aria-label={`Sync ${repo.name}`}
            className="-mr-1.5 h-6 px-1.5 text-[11px] font-normal text-muted-foreground"
            data-git-sync
            disabled={syncing}
            onClick={() => onSync(repo)}
            size="xs"
            type="button"
            variant="ghost"
          >
            {syncing ? 'Syncing…' : 'Sync'}
          </Button>
        )}
      </span>
      {repo.error !== undefined && (
        <span className="w-full break-words whitespace-pre-wrap text-[11px] text-warning">
          {repo.error}
        </span>
      )}
    </div>
  )
}

/**
 * The popover's body: a row per tracked repository, `Sync all` and `Fetch now`. Its own component, so a test renders
 * it without a portal. `refetch` asks the chip for the state again after a forced fetch or a sync, so the rows show
 * its result.
 */
export function Details({
  state,
  refetch,
  onOpen,
}: {
  state: UpstreamState
  refetch?: () => Promise<unknown>
  onOpen?: (repo: RepoReading) => void
}) {
  const now = useNow(60_000, state.repos.length > 0)
  const [busy, setBusy] = useState(false)
  // The repositories whose sync runs: one at a time per row, the server joins a second click of the same one.
  const [syncing, setSyncing] = useState<readonly string[]>([])
  const [syncingAll, setSyncingAll] = useState(false)
  const repos = state.repos
  const counted = repos.some((repo) => repoTally(repo) !== undefined)
  /** One repository's sync, busy on its own row; the answer says whether its pull asked, so a Sync all can stop. */
  const sync = async (repo: RepoReading) => {
    setSyncing((paths) => [...paths, repo.path])
    try {
      return await syncRepo(repo, refetch)
    } finally {
      setSyncing((paths) => paths.filter((path) => path !== repo.path))
    }
  }
  return (
    <>
      {repos.length ? (
        <div className="divide-y divide-border/70">
          {repos.map((repo) => (
            <Row
              key={repo.path}
              now={now}
              onOpen={onOpen}
              onSync={(wanted) => void sync(wanted)}
              repo={repo}
              syncing={syncing.includes(repo.path)}
            />
          ))}
        </div>
      ) : (
        <p className="px-3 py-2 text-muted-foreground">
          No repository is tracked. Add folders to <code>trackedRepos</code> in the project's{' '}
          <code>{settingsFile}</code>.
        </p>
      )}
      <div className="flex justify-end gap-1 px-3 py-1">
        <Button
          aria-label="Sync every repository"
          className="h-7 text-[11px] text-muted-foreground"
          data-git-sync-all
          disabled={syncingAll || !counted}
          onClick={async () => {
            setSyncingAll(true)
            try {
              await syncAll(repos, sync)
            } finally {
              setSyncingAll(false)
            }
          }}
          size="sm"
          type="button"
          variant="ghost"
        >
          {syncingAll ? 'Syncing…' : 'Sync all'}
        </Button>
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

/** A pull that did not fast-forward: the repository it is on, and the message Git gave. */
export type Ask = { name: string; message: string; path: string }

// The ask is a dialog at the root, and the popover cannot hold one: a module store carries it there.
let ask: Ask | undefined
let askFailure: string | undefined
const askListeners = new Set<() => void>()
const subscribeAsk = (listener: () => void) => {
  askListeners.add(listener)
  return () => {
    askListeners.delete(listener)
  }
}
const notifyAsk = () => {
  for (const listener of askListeners) listener()
}
const useAsk = () => useSyncExternalStore(subscribeAsk, () => ask)
const useAskFailure = () => useSyncExternalStore(subscribeAsk, () => askFailure)

/** Open the ask for one repository. */
export function openAsk(next: Ask) {
  ask = next
  askFailure = undefined
  notifyAsk()
}

/** A start that is running: a second click on the dialog sends nothing until it answers. */
let starting = false
const useStarting = () => useSyncExternalStore(subscribeAsk, () => starting)

/** `Not now`, the close button and Escape: the ask closes and calls nothing. */
export function dismissAsk() {
  ask = undefined
  askFailure = undefined
  notifyAsk()
}

/**
 * One row's Sync: the pull and the push, then the state again, so the row shows its counts or its reason. A pull
 * that does not fast-forward asks first; nothing half-merges, because an agent merges on a branch of its own.
 */
export async function syncRepo(
  repo: RepoReading,
  refetch?: () => Promise<unknown>,
): Promise<boolean> {
  let asked = false
  try {
    const answer = await api.action(SyncAction, { path: repo.path })
    if (answer?.ask) {
      asked = true
      openAsk({
        name: repo.name,
        message: answer.reason ?? 'Git refused the fast-forward.',
        path: repo.path,
      })
    }
  } catch {
    // No notice: a sync that cannot run keeps the last reading, so its row still shows why.
  }
  await refetch?.()
  return asked
}

/**
 * A Sync all run: each repository with a count, one after another. The first pull that does not fast-forward ends it,
 * so the one dialog it opens is about the repository that stopped the run.
 */
export async function syncAll(
  repos: readonly RepoReading[],
  sync: (repo: RepoReading) => Promise<boolean>,
) {
  for (const repo of repos) {
    if (repoTally(repo) === undefined) continue
    if (await sync(repo)) return
  }
}

/**
 * `Start a branch`: `merge` checks the failed pull and offers its prompt, title and folder, then lineage's start
 * begins that branch in a worktree of that repository, and it opens. A refusal at either call stays in the ask, as
 * its reason, and switches nothing.
 */
export async function startBranch(
  opened: Ask,
  actions: Pick<UltimateActions, 'showSurface' | 'switchConversation'>,
): Promise<string | undefined> {
  // A click during a start sends nothing more, and the button's own disabling is only as fresh as the last render.
  if (starting) return undefined
  starting = true
  notifyAsk()
  try {
    const offer = await api.action(MergeAction, { path: opened.path })
    const { id } = await api.action(StartBranchAction, {
      text: offer.prompt,
      title: offer.title,
      path: offer.folder,
      isolated: true,
    })
    dismissAsk()
    actions.switchConversation(id)
    actions.showSurface('agent')
    return undefined
  } catch (error) {
    askFailure = errorMessage(error)
    notifyAsk()
    return askFailure
  } finally {
    starting = false
    notifyAsk()
  }
}

/** The ask on a pull that did not fast-forward: Git's message, `Start a branch` and `Not now`. */
export function AskDialog() {
  const opened = useAsk()
  const failure = useAskFailure()
  const running = useStarting()
  const actions = useUltimate()
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) dismissAsk()
      }}
      open={opened !== undefined}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto p-0 sm:max-w-[30rem]"
        data-git-ask
      >
        {opened && (
          <>
            <div className="space-y-3 px-6 pt-6 pb-5">
              <div className="space-y-2">
                <DialogTitle className="text-base">The pull did not fast-forward</DialogTitle>
                <DialogDescription className="text-[13px] leading-relaxed text-muted-foreground">
                  <span className="text-foreground">{opened.name}</span> stays as it is. An agent
                  can merge the upstream on a branch of its own and ask you about the conflicts it
                  cannot resolve.
                </DialogDescription>
              </div>
              <pre className="max-h-48 overflow-auto rounded-md border border-border/70 bg-muted/30 px-2.5 py-2 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap">
                {opened.message}
              </pre>
            </div>
            <footer className="space-y-3 border-t border-border/60 bg-muted/30 px-6 py-4">
              {failure !== undefined && (
                <p className="text-[12px] leading-relaxed text-error" data-git-ask-failure>
                  {failure}
                </p>
              )}
              <div className="flex items-center justify-end gap-2">
                <Button disabled={running} onClick={dismissAsk} size="sm" variant="ghost">
                  Not now
                </Button>
                <Button
                  data-git-ask-start
                  disabled={running}
                  onClick={() => opened && void startBranch(opened, actions)}
                  size="sm"
                >
                  Start a branch
                </Button>
              </div>
            </footer>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Chip() {
  // The open pages poll: a fetch runs only while somebody looks, as an editor's does. A failure keeps the last answer.
  const state = useAction(StateAction, null, { every: 30_000, onError: () => {} })
  const [, setPanel] = useExtensionUiState<PanelState>('panel', { path: null, side: 'local' })
  const { openPanel } = useUltimate()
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
        <Details
          onOpen={openHistory(openPanel, setPanel)}
          refetch={state.refetch}
          state={state.data}
        />
      </PopoverContent>
    </Popover>
  )
}

export default defineWebExtension({
  slots: {
    'statusline.right': [{ id: 'project-git.chip', component: Chip }],
    overlay: [AskDialog],
  },
  panels: [{ id: 'git', title: 'Git', icon: GitBranchIcon, component: GitPanel, order: 2.6 }],
  commands: [
    {
      id: 'project-git.open',
      title: 'Show Git history',
      run: (context) => context.openPanel('git'),
    },
  ],
})
