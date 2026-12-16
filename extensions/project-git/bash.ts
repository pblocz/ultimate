import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { ToolExecutionApi } from '@earendil-works/pi-durable'
import type { BashExecution } from '@earendil-works/pi-durable/tools'
import { Committed } from '@ultimate/ext/coding-tools/api.ts'
import type { BashInstrumentationService } from '@ultimate/ext/coding-tools/api.ts'
import { commitTrailers } from '@ultimate/lib/commit-trailers.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { git } from './support/run.ts'

/**
 * Process-local Git hooks for one bash call. Each appends tab-separated lines (kind, sha, branch, worktree, git common
 * dir, extra) to `$ULTIMATE_COMMIT_LOG` and swallows every failure, so it can never fail a commit; the trailing `#`
 * drops the arguments Git appends.
 */
const where = `"$(git symbolic-ref -q --short HEAD)" "$(git rev-parse --show-toplevel)" "$(git rev-parse --path-format=absolute --git-common-dir)"`
const logCommit = `printf 'commit\\t%s\\t%s\\t%s\\t%s\\n' "$(git rev-parse HEAD)" ${where} 2>/dev/null >> "$ULTIMATE_COMMIT_LOG" || true #`
const hooks = (conversation: number, trailers: boolean): Record<string, string> => ({
  ...(trailers
    ? {
        'prepare-commit-msg': `git interpret-trailers --in-place --if-exists doNothing --trailer "Ultimate-Conversation: ${conversation}" "$1" #`,
      }
    : {}),
  'post-commit': logCommit,
  // `git am` and the apply backend of rebase make commits without post-commit.
  'post-applypatch': logCommit,
  // Merges run no post-commit. Fast-forwards and squashes run post-merge too, so it also logs the HEAD before the
  // merge and the reflog's subject (`… Fast-forward` for one).
  'post-merge': `printf 'merge\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n' "$(git rev-parse HEAD)" ${where} "$(git rev-parse -q --verify ORIG_HEAD)" "$(git reflog -1 --format=%gs)" 2>/dev/null >> "$ULTIMATE_COMMIT_LOG" || true #`,
  // Git's stdin holds `old new` pairs of amended or rebased commits.
  'post-rewrite': `while read -r old new rest; do printf 'rewrite\\t%s\\t\\t\\t%s\\t%s\\n' "$new" "$(git rev-parse --path-format=absolute --git-common-dir)" "$old"; done 2>/dev/null >> "$ULTIMATE_COMMIT_LOG" || true #`,
})

/**
 * Install the hooks for bash call `api` in `execution`; they log its commits to `log` when given, and add the
 * `Ultimate-Conversation` trailer unless `trailers` is false.
 */
export function prepareBash(
  execution: BashExecution,
  api: Pick<ToolExecutionApi, 'conversationId'>,
  trailers: boolean,
  log?: string,
) {
  let count = Number(process.env.GIT_CONFIG_COUNT ?? 0)
  for (const [event, command] of Object.entries(hooks(api.conversationId, trailers))) {
    execution.env[`GIT_CONFIG_KEY_${count}`] = `hook.ultimate-${event}.event`
    execution.env[`GIT_CONFIG_VALUE_${count++}`] = event
    execution.env[`GIT_CONFIG_KEY_${count}`] = `hook.ultimate-${event}.command`
    execution.env[`GIT_CONFIG_VALUE_${count++}`] = command
  }
  execution.env.GIT_CONFIG_COUNT = String(count)
  if (log) execution.env.ULTIMATE_COMMIT_LOG = log
}

/** Git commands that may change a repository and must not run as an interruptible wait. */
export function gitChange(command: string) {
  const joined = command.replaceAll('\\\n', ' ')
  return /\bgit\s+(?:-C\s+\S+\s+|-\S+\s+)*(push|commit|merge)(?=$|[\s;&|)])/.exec(joined)?.[1]
}

type Made = {
  sha: string
  branch?: string
  toplevel: string
  common: string
  rewrittenFrom?: string
}

/**
 * The commits a bash call made, from its hook log at `path`, which this removes. Only a commit line, or a post-merge
 * line for a real merge commit (first parent the HEAD before it, not a fast-forward), records a commit; a rewrite line
 * only adds `rewrittenFrom` to one, since a resumed rebase also lists commits an earlier call made.
 */
async function madeCommits(path: string, conversation: number) {
  const log = await readFile(path, 'utf8').catch(() => '')
  await rm(path, { force: true })
  const made = new Map<string, Made>()
  const merges = new Map<string, string>()
  const rewrites: string[][] = []
  for (const line of log.split('\n')) {
    const [kind, sha, branch, toplevel, common, extra, reflog] = line.split('\t')
    if (!sha || !common) continue
    if (kind === 'rewrite') rewrites.push([sha, extra])
    else if (kind === 'merge' && reflog?.endsWith(': Fast-forward')) continue
    else if ((kind === 'commit' || kind === 'merge') && !made.has(sha)) {
      made.set(sha, { sha, ...(branch ? { branch } : {}), toplevel, common })
      if (kind === 'merge') merges.set(sha, extra ?? '')
    }
  }
  for (const [sha, old] of rewrites) {
    const commit = made.get(sha)
    if (commit && old) commit.rewrittenFrom = old
  }
  const byRepo = Map.groupBy(made.values(), (commit) => commit.common)
  const events = []
  for (const [common, commits] of byRepo) {
    // The commits stay readable from the repository after their worktree is gone.
    const shown = await git(
      common,
      'log',
      '--no-walk=unsorted',
      '--format=%H%x00%P%x00%s%x1e',
      ...commits.map((commit) => commit.sha),
    ).catch(() => '')
    const details = new Map(
      shown
        .split('\x1e')
        .map((record) => record.trim().split('\0'))
        .map(([sha, parents, subject]) => [sha, { parents, subject }]),
    )
    for (const commit of commits) {
      const found = details.get(commit.sha)
      if (!found) continue
      const parents = found.parents ? found.parents.split(' ') : []
      // A squash leaves HEAD where it was, which is no merge commit on the HEAD before it.
      const before = merges.get(commit.sha)
      if (before !== undefined && !(parents.length > 1 && parents[0] === before)) continue
      const repo = basename(common) === '.git' ? dirname(common) : common
      events.push({
        conversation,
        sha: commit.sha,
        parents,
        repo,
        ...(commit.toplevel && commit.toplevel !== repo ? { worktree: commit.toplevel } : {}),
        ...(commit.branch ? { branch: commit.branch } : {}),
        subject: found.subject,
        ...(commit.rewrittenFrom ? { rewrittenFrom: commit.rewrittenFrom } : {}),
      })
    }
  }
  return events
}

export function trackBashCommits(
  host: Pick<ExtensionHost, 'emit' | 'userHome' | 'projectSettings' | 'notice' | 'resource'>,
): BashInstrumentationService {
  return {
    unsafeCommand: gitChange,
    start(api) {
      // Task IDs can repeat in different projects or on retries. Each invocation has its own log.
      const log = join(tmpdir(), `ultimate-commits-${randomUUID()}.log`)
      return {
        prepare: async (execution) =>
          prepareBash(execution, api, await commitTrailers(host), log),
        async finish(context) {
          const commits = await madeCommits(log, api.conversationId)
          if (!commits.length) return
          await api.commit(async (tx) => {
            for (const commit of commits) await host.emit(tx, Committed, commit)
          }, context)
        },
      }
    },
  }
}
