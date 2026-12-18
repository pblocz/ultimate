import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { mkdir, readdir, realpath, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { copyJson } from '@earendil-works/chord/json'
import type { Context } from '@earendil-works/chord/context'
import type { JsonObject } from '@earendil-works/pi-durable'
import { withAbortSignal } from '@earendil-works/chord/context'
import {
  defineEntry,
  defineTask,
  GenerationTask,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { ConversationDocToken, ConversationId, TaskId, Tx } from '@earendil-works/pi-durable'
import { git } from 'ultimate-project-git-support/run'
import { commitTrailers } from '@ultimate/lib/commit-trailers.ts'
import { needsRestart as restartNeeded } from '@ultimate/lib/layers.ts'
import { runGroup, sweepPidFiles } from '@ultimate/lib/process-group.ts'
import { landingWeight } from 'ultimate-project-git-support/token-weight'
import { submodules } from 'ultimate-project-git-support/submodules'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { CheckRan, SubmissionFailed, SubmissionLanded } from './api.ts'
import {
  attemptsLeft,
  retryHint,
  GateRecord,
  gatesOf,
  recordGateFailure,
  runGate,
} from './gates.ts'
import type { GateResult } from './gates.ts'
import { LandingResult } from './parked.ts'
import type { SubmitWait } from './parked.ts'
import { setup } from './setup.ts'
import {
  atPointers,
  branchOf,
  fastForward,
  fetchCommit,
  pointerAt,
  populate,
  remoteUrl,
  rewind,
} from './submodules.ts'
import { addCheckout, treePath } from './tree.ts'
import type {
  Landed,
  LandedSubmodule,
  LanderEntry,
  LanderGate,
  LanderOutcome,
  QueueEntry,
  WorkspaceIndex,
} from './types.ts'

/** One line of the lander conversation's log; it carries no model message, so no model ever sees it. */
export const LanderLog = defineEntry<LanderEntry>('ultimate.lander')
/** The entry kind of a submission's report: its outcome card, in the submitter and in whoever started it. */
export const LanderReportEntry = 'workspaces.lander-report'
/** Outcomes kept in the index for submit cards; older ones live on in the lander conversation. */
const kept = 50
/** The lander's own detached checkout of `source`, also its conversation's cwd. */
export async function landerPath(home: string, source: string, settings: JsonObject) {
  const configured = await treePath(settings, landerName(source))
  if (configured) return configured
  await mkdir(join(home, 'lander'), { recursive: true })
  return join(await realpath(join(home, 'lander')), landerHash(source))
}
const landerHash = (source: string) =>
  createHash('sha256').update(source).digest('hex').slice(0, 12)
/** The name a configured `isolates.worktree` layout gives the lander's checkout of `source`. */
const landerName = (source: string) => `ult-lander-${landerHash(source)}`
const checkouts = new Map<string, Promise<string>>()
/**
 * The lander's checkout of `source`, created detached at `tip` when it is not a registered worktree yet; an existing one
 * stays as it is. Serialize creation per path so another caller cannot remove a checkout being created.
 */
export async function landerCheckout(
  home: string,
  source: string,
  settings: JsonObject,
  tip = 'HEAD',
) {
  const path = await landerPath(home, source, settings)
  const queued = (checkouts.get(path) ?? Promise.resolve())
    .catch(
      // The previous caller receives its failure; a later call must still be able to recover.
      () => undefined,
    )
    .then(async () => {
      const registered = (await git(source, 'worktree', 'list', '--porcelain'))
        .split('\n\n')
        .some((entry) => entry.split('\n').includes(`worktree ${path}`))
      if (!registered) {
        // The directory is the lander's own; a crash may have left it half created.
        await rm(path, { recursive: true, force: true })
        await git(source, 'worktree', 'prune')
        await addCheckout(settings, source, path, landerName(source), ['--detach', tip])
      }
      return path
    })
  checkouts.set(path, queued)
  try {
    return await queued
  } finally {
    if (checkouts.get(path) === queued) checkouts.delete(path)
  }
}
/**
 * Append a log line about `entry`, a draft of its queue entry, to the lander conversation `id`; a step also joins the
 * entry's `steps`, which the submitter's cards show. `at` defaults to now; the outcome passes the landing's time so the
 * log line and the landing's cards agree.
 */
export const log = (
  tx: Tx,
  id: ConversationId,
  entry: Pick<
    QueueEntry,
    'id' | 'conversationId' | 'tip' | 'target' | 'at' | 'divergence' | 'subject' | 'steps'
  >,
  data: Omit<LanderEntry, 'submission' | 'conversationId' | 'tip' | 'target' | 'at'>,
  at = Date.now(),
) => {
  if (data.step)
    entry.steps.push({
      step: data.step,
      at,
      ...(data.runs ? { runs: data.runs } : {}),
      ...(data.runsGate ? { runsGate: data.runsGate } : {}),
      ...(data.check ? { check: data.check } : {}),
      ...(data.gate ? { gate: data.gate } : {}),
    })
  return tx.appendEntry(LanderLog, id, {
    data: {
      submission: entry.id,
      conversationId: entry.conversationId,
      tip: entry.tip,
      target: entry.target,
      at,
      sourceEntry: entry.at,
      divergence: entry.divergence,
      ...(entry.subject && (data.step === 'queued' || data.step === 'started' || data.outcome)
        ? { subject: entry.subject }
        : {}),
      ...data,
    },
  })
}
type Host = Pick<
  ExtensionHost,
  | 'home'
  | 'userHome'
  | 'ultimateRoot'
  | 'harness'
  | 'projectSettings'
  | 'doc'
  | 'metadata'
  | 'notice'
  | 'emit'
  | 'resource'
>
/**
 * The repository a lander lands in: its settings, and for another repository than the project's the folder that names
 * it, its GitHub name, and whether it is a submodule of the project's repository, whose pointer a landing leaves behind.
 */
export type LanderRepository = {
  settings: JsonObject
  folder?: string
  github?: string | null
  pointer?: boolean
  /** Why it may not land: the project does not list it (any more), so it has no checks of its own. */
  refused?: string
}
/** One check command, with its own total limit in seconds when set. */
type Check = { command: string; timeout?: number }
/** Checks run in order; an array is a group whose commands run concurrently. */
type Settings = {
  checks: (Check | Check[])[]
  push?: string
  /** `lander.queue`: whether a target that moved during the checks starts the whole attempt again. */
  queue: boolean
}
/** Bounded retries when the target moves while a submission is integrated. */
const attempts = 3
/** Seconds without output and total seconds allowed for one check, unless the check sets its own `timeout`. */
type CheckLimits = { stall: number; total: number }
const checkLimits: CheckLimits = { stall: 2 * 60, total: 10 * 60 }
/** A check's limits: its `timeout` replaces the total, and the stall limit never exceeds it. */
export const limitsFor = (check: Check, limits: CheckLimits): CheckLimits =>
  check.timeout === undefined
    ? limits
    : { stall: Math.min(limits.stall, check.timeout), total: check.timeout }
/** Lines naming failed tests (vitest's `FAIL`, `×` and `✗` marks), kept from a check's whole output. */
const failedLine = /^\s*(FAIL|×|✗)\s/
const seconds = (value: number) => (value < 60 ? `${value} s` : `${+(value / 60).toFixed(1)} min`)

/** Where running checks record their process groups, so a host that crashed mid-check stops them on its next open. */
export const checkPids = (home: string) => join(home, 'lander-checks')
/**
 * Stop the checks a previous process left running. Pi resumes a lander task before extensions open, so files of
 * this process name live checks, never leftovers.
 */
export const sweepChecks = async (home: string) => {
  await sweepPidFiles(checkPids(home), (name) => name.startsWith(`${process.pid}-`))
  // Temporary directories of checks whose process stopped; a live check of this process made none yet.
  const names = await readdir(checkTemp(home)).catch((error: NodeJS.ErrnoException) => {
    // No check ever ran in this home.
    if (error.code === 'ENOENT') return []
    throw error
  })
  for (const name of names)
    if (!name.startsWith(`${process.pid}-`))
      await rm(join(checkTemp(home), name), { recursive: true, force: true })
}
/**
 * Where checks keep temporary files: on disk under the project home, not in `/tmp`, which is often a small tmpfs
 * that test suites fill (EDQUOT) when interrupted runs leave their directories behind.
 */
export const checkTemp = (home: string) => join(home, 'lander-tmp')

/**
 * Run `command` with bash in its own process group, recorded in `pids` while it runs, with `TMPDIR` set to a fresh
 * directory in `temp` that is removed when it ends. The watchdog and task cancellation both stop the whole group:
 * TERM, then KILL after a short grace.
 */
export async function runLanderCheck(
  path: string,
  command: string,
  context: Context,
  pids: string,
  temp: string,
  limits: CheckLimits = checkLimits,
) {
  // Synchronous, so the watchdog's timers start in the same tick as the call.
  mkdirSync(temp, { recursive: true })
  const tmp = mkdtempSync(join(temp, `${process.pid}-`))
  let output = ''
  let partial = ''
  const failed = new Set<string>()
  let stopped: string | undefined
  const watchdog = new AbortController()
  const signal = AbortSignal.any([
    watchdog.signal,
    ...(context.abortSignal ? [context.abortSignal] : []),
  ])
  const stop = (reason: string) => {
    if (signal.aborted) return
    stopped = reason
    watchdog.abort()
  }
  const stalled = () => stop(`Stalled: no output for ${seconds(limits.stall)}, stopped`)
  let stallTimer = setTimeout(stalled, limits.stall * 1000)
  const totalTimer = setTimeout(
    () => stop(`Timed out after ${seconds(limits.total)}`),
    limits.total * 1000,
  )
  /** A failure report: what ended the check, the failed tests seen (at most 20), then the output tail. */
  const report = (reason: string, heading: string) => {
    const tests = [...failed].slice(-20)
    return [reason, ...(tests.length ? [heading, ...tests] : []), output].join('\n').trim()
  }
  const onOutput = (text: string) => {
    output = (output + text).slice(-3000)
    const split = (partial + text).split('\n')
    partial = split.pop()!.slice(-1000)
    for (const line of split) {
      const plain = stripVTControlCharacters(line).trim()
      if (failedLine.test(plain)) failed.add(plain.slice(0, 300))
    }
    clearTimeout(stallTimer)
    stallTimer = setTimeout(stalled, limits.stall * 1000)
  }
  try {
    let exitCode: number
    try {
      exitCode = await runGroup('/bin/bash', ['-c', command], {
        cwd: path,
        env: { ...process.env, TMPDIR: tmp },
        pidFile: join(pids, `${process.pid}-${randomUUID()}.pid`),
        signal,
        grace: 2000,
        onOutput,
      })
    } catch (error) {
      context.abortSignal?.throwIfAborted()
      return { failure: `${output}\n${String(error)}`.trim() }
    }
    context.abortSignal?.throwIfAborted()
    if (stopped) return { failure: report(stopped, 'Failed tests so far:'), timedOut: true }
    if (exitCode !== 0) return { failure: report(`exit ${exitCode}`, 'Failed tests:') }
    const last = lines(stripVTControlCharacters(output)).findLast((line) => line.trim())
    return { summary: last?.trim().slice(0, 200) }
  } finally {
    clearTimeout(stallTimer)
    clearTimeout(totalTimer)
    // Best effort: detached processes an e2e test leaves behind (supervisors, preview homes) can still be writing here,
    // the same race #43 fixed in test/sweep-temp.ts. Without retry and catch, rm throws ENOTEMPTY and refuses a landing
    // whose checks passed. sweepChecks removes the leftover at the next start. Can go once no check leaves writers.
    await rm(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
  }
}

/** A check from settings: a command, or `{ command, timeout }` with a positive timeout in seconds. */
const parseCheck = (value: unknown): Check | undefined => {
  if (typeof value === 'string') return { command: value }
  if (!value || typeof value !== 'object') return undefined
  const { command, timeout } = value as { command?: unknown; timeout?: unknown }
  if (typeof command !== 'string') return undefined
  if (timeout === undefined) return { command }
  return typeof timeout === 'number' && timeout > 0 ? { command, timeout } : undefined
}
/** The checks and push of a repository's `settings`: the project's, or a `folders` entry's. */
export const landerSettings = (settings: JsonObject): Settings => {
  const lander = settings.lander as
    | { checks?: unknown; push?: unknown; queue?: unknown }
    | undefined
  const entries = lander?.checks ?? []
  const checks = Array.isArray(entries)
    ? entries.map((entry) =>
        Array.isArray(entry)
          ? entry.length > 0
            ? entry.map(parseCheck)
            : [undefined]
          : parseCheck(entry),
      )
    : undefined
  if (!checks?.every((group) => (Array.isArray(group) ? group.every(Boolean) : group)))
    throw new Error(
      'lander.checks must be an array of checks or check groups; a check is a command or { "command", "timeout" } with timeout in seconds',
    )
  if (lander?.push !== undefined && typeof lander.push !== 'string')
    throw new Error('lander.push must be a remote name')
  if (lander?.queue !== undefined && typeof lander.queue !== 'boolean')
    throw new Error('lander.queue must be true or false')
  return {
    checks: checks as Settings['checks'],
    // On unless the settings turn it off: a moved target then starts the attempt again, checks included.
    queue: lander?.queue !== false,
    // A preview never pushes; its git hooks refuse it too (extensions/instance).
    ...(lander?.push && !process.env.ULTIMATE_PREVIEW_BRANCH ? { push: lander.push } : {}),
  }
}
export const contains = (cwd: string, ancestor: string, descendant: string) =>
  git(cwd, 'merge-base', '--is-ancestor', ancestor, descendant).then(
    () => true,
    () => false,
  )
const lines = (text: string) => text.split('\n').filter(Boolean)
const failure = (error: unknown) => {
  const output = error as Error & { stdout?: string; stderr?: string }
  return `${output.stdout ?? ''}${output.stderr ?? ''}${output.stdout || output.stderr ? '' : output.message}`
    .trim()
    .slice(-3000)
}
/** Run a network git command in `cwd`; longer than git()'s local timeout. */
const remote = (cwd: string, signal: AbortSignal, ...args: string[]) =>
  git({ cwd, signal, timeout: 300000 }, ...args)

/** The commits `sha` adds to `base` in `cwd`, and the paths that differ between them: what a landing brought. */
const landingOf = async (cwd: string, base: string, sha: string) => ({
  commits: lines(await git(cwd, 'log', '--oneline', `${base}..${sha}`)),
  paths: lines(await git(cwd, 'diff', '--name-only', base, sha)),
})
/**
 * Whether a raw diff line, as `git diff --raw` prints it, names a submodule pointer on either side. Only a landing may
 * move one, because that landing also has to move that submodule's own target.
 */
const pointerChange = (line: string) => /^(:\d+ 160000|:160000 \d+) /.test(line)

/**
 * The landing step: what an attempt merges and checks, and the setting that decides what a target that moved during the
 * checks costs. `lander.queue` on, the attempt starts again on the new tip and runs every check again; off, the arrived
 * commits join the checked merge and land as they stand, so no check runs again.
 */
export type LandInput = {
  source: string
  target: string
  /** The lander's own checkout, which the checks ran in and a landing on a moved target merges in. */
  path: string
  /** The target tip the checked merge was made on. */
  base: string
  /** The commit every check ran on: the merge of `base` and the submitted tip. */
  integrated: string
  /** The submitted tip, named in the merge commit that joins the arrived commits. */
  tip: string
  /** The submitter, named in the merge commit message and in its trailer. */
  conversationId: number
  /** The submodules this landing moves, if the submission changes any. */
  subs?: LandedSubmodule[]
  /** `lander.queue`: whether a target that moved during the checks starts the whole attempt again. */
  queue: boolean
  /** Whether the merge of the arrived commits carries the `Ultimate-Conversation` trailer; on unless `false`. */
  commitTrailers?: boolean
  /** Run `operation` holding the write turn of each path, in order. */
  hold: <T>(paths: string[], operation: () => Promise<T>) => Promise<T>
}
/** What the landing step did with the target branch. */
export type LandStep =
  /** The target now holds `sha`, whose `base` it moved from: nothing arrived, or `arrived` commits did. */
  | {
      result: 'landed'
      base: string
      sha: string
      arrived: number
      commits: string[]
      paths: string[]
    }
  /** The target moved, and the queue is on: the attempt starts again on its new tip. */
  | { result: 'again' }
  /** The checkout of `path` ('' for the target) refused the fast-forward to `sha`; nothing landed. */
  | { result: 'refused'; path: string; sha: string; reason: string }
  /** The merge of the arrived commits failed in the lander's checkout, with no conflicting path to name. */
  | { result: 'failed'; reason: string }
  /** A commit that arrived conflicts with the submission in `paths`; the target is where it was. */
  | { result: 'conflict'; paths: string[] }

/** The message of the merge that joins a submission to the target; the trailer names the submitter unless off. */
export function landingMergeMessage(
  tip: string,
  conversationId: number,
  target: string,
  trailers: boolean,
) {
  return `Merge ${tip.slice(0, 7)} from #${conversationId} into ${target}${trailers ? `\n\nUltimate-Conversation: ${conversationId}` : ''}`
}
/** The message of the merge that joins the commits which arrived on the target during the checks. */
export function arrivedMergeMessage(
  target: string,
  tip: string,
  conversationId: number,
  trailers: boolean,
) {
  return `Merge ${target} into ${tip.slice(0, 7)}${trailers ? `\n\nUltimate-Conversation: ${conversationId}` : ''}`
}

/**
 * The target moved while the checks ran. With the queue on, the attempt starts again on the new tip. With it off, the
 * arrived commits merge into the checked merge and land as they stand. Two cases keep the attempt even with the queue
 * off, because the landing would have to move a submodule's own target too: a submission that changes a submodule, and
 * an arrived commit that moves a submodule pointer.
 */
async function movedTarget(input: LandInput, current: string): Promise<LandStep> {
  const {
    source,
    target,
    path,
    base,
    integrated,
    tip,
    conversationId,
    queue,
    subs = [],
    commitTrailers: trailers = true,
  } = input
  if (queue || subs.length) return { result: 'again' }
  // An earlier attempt fast-forwarded the merge of the arrived commits and stopped before recording it: the target is
  // where that attempt left it, so record the landing it would have. Anything else on top of the checked commit, or a
  // target that is not a merge of it, starts the attempt again.
  if (await contains(path, integrated, current)) {
    const [, first, from] = (await git(path, 'rev-list', '--parents', '-n', '1', current)).split(
      ' ',
    )
    if (first !== integrated || !from) return { result: 'again' }
    return {
      result: 'landed',
      base: from,
      sha: current,
      arrived: Number(await git(source, 'rev-list', '--count', `${base}..${from}`)),
      ...(await landingOf(source, base, integrated)),
    }
  }
  // The target was reset or rewritten, so the attempt's own base is gone from it: start again there.
  if (!(await contains(path, base, current))) return { result: 'again' }
  if ((await git(path, 'diff', '--raw', base, current)).split('\n').some(pointerChange))
    return { result: 'again' }
  // A resumed attempt reuses this checkout, so put it back on the commit the checks ran on.
  await git(path, 'checkout', '-q', '--detach', '--force', integrated)
  await git(path, 'reset', '--hard', '-q')
  await git(path, 'clean', '-fdq')
  try {
    await git(
      path,
      'merge',
      '--no-edit',
      '-m',
      arrivedMergeMessage(target, tip, conversationId, trailers),
      current,
    )
  } catch (error) {
    const conflicts = lines(await git(path, 'diff', '--name-only', '--diff-filter=U'))
    // The next attempt starts from a reset, cleaned checkout, so a failed abort cannot leak into it.
    await git(path, 'merge', '--abort').catch(() => undefined)
    if (!conflicts.length) return { result: 'failed', reason: failure(error) }
    return { result: 'conflict', paths: conflicts }
  }
  const sha = await git(path, 'rev-parse', 'HEAD')
  try {
    await fastForward(source, target, current, sha)
  } catch (error) {
    // The target moved again while the arrived commits merged: nothing lands, the attempt starts again.
    if ((await git(source, 'rev-parse', `refs/heads/${target}`)) !== current)
      return { result: 'again' }
    return { result: 'refused', path: '', sha, reason: failure(error) }
  }
  return {
    result: 'landed',
    base: current,
    sha,
    arrived: Number(await git(source, 'rev-list', '--count', `${base}..${current}`)),
    // What the submission brought, which the arrived commits did not add to.
    ...(await landingOf(source, base, integrated)),
  }
}

/**
 * Move `target` to the commit the checks ran on, and report what that landing brought. A target that is no longer where
 * the checks started is decided by `lander.queue`, and by the submodules this landing moves (see `movedTarget`).
 */
export async function landTarget(input: LandInput): Promise<LandStep> {
  const { source, target, path, base, integrated, subs = [] } = input
  return input.hold(
    [source, ...subs.map((sub) => join(source, sub.path))],
    async (): Promise<LandStep> => {
      const current = await git(source, 'rev-parse', `refs/heads/${target}`)
      const landed = async (): Promise<LandStep> => ({
        result: 'landed',
        base,
        sha: integrated,
        arrived: 0,
        ...(await landingOf(source, base, integrated)),
      })
      // A replay after the fast-forward finds exactly the integrated commit; anything else moved.
      if (current === integrated) return await landed()
      if (current !== base) return await movedTarget(input, current)
      const inside = (sub: LandedSubmodule) => join(source, sub.path)
      for (const sub of subs) {
        const tip = await git(inside(sub), 'rev-parse', `refs/heads/${sub.target}`)
        // A replay after a crash between the fast-forwards finds the submodule already at its commit.
        if (tip !== sub.base && tip !== sub.sha) return { result: 'again' }
      }
      // The landed commits come into the source's submodule repository first, so the guard can read them: a
      // landing may only move a target forward, never back to a commit that lacks what the source has.
      for (const sub of subs) {
        try {
          await fetchCommit(
            inside(sub),
            await git(join(path, sub.path), 'rev-parse', '--absolute-git-dir'),
            sub.sha,
          )
        } catch (error) {
          return { result: 'refused', path: sub.path, sha: sub.sha, reason: failure(error) }
        }
        if (!(await contains(inside(sub), sub.base, sub.sha)))
          return {
            result: 'refused',
            path: sub.path,
            sha: sub.sha,
            reason: `${sub.target} of ${sub.path} is at ${sub.base.slice(0, 7)}, which ${sub.sha.slice(0, 7)} does not contain: the fast-forward would move it back.`,
          }
      }
      // Submodules first: the pointer the superproject lands on then names a commit the source has.
      const moves: LandedSubmodule[] = []
      const undo = async () => {
        // Nothing may stay moved: put each back from its new commit, keeping local changes.
        const stuck: string[] = []
        for (const sub of moves.toReversed())
          await rewind(inside(sub), sub.target, sub.base, sub.sha).catch((error: unknown) =>
            stuck.push(`${sub.path}: ${failure(error)}`),
          )
        return stuck.length
          ? `\nCould not move back ${stuck.join('; ')} (still at its landed commit in ${source}).`
          : ''
      }
      for (const sub of subs) {
        try {
          // A replay finds the submodule already at its commit, moved by the attempt that crashed: it still goes back
          // if the superproject refuses.
          if ((await git(inside(sub), 'rev-parse', `refs/heads/${sub.target}`)) !== sub.sha)
            await fastForward(inside(sub), sub.target, sub.base, sub.sha)
          moves.push(sub)
        } catch (error) {
          return {
            result: 'refused',
            path: sub.path,
            sha: sub.sha,
            reason: failure(error) + (await undo()),
          }
        }
      }
      try {
        // Fast-forward the checkout that has the target checked out, so its files follow the branch.
        await fastForward(source, target, base, integrated)
      } catch (error) {
        return {
          result: 'refused',
          path: '',
          sha: integrated,
          reason: failure(error) + (await undo()),
        }
      }
      return await landed()
    },
  )
}

/**
 * The text of a landing's report: what landed at `sha` on `target`, the commits it brought, its flaky checks, then each
 * of `notes` on its own line. `how` says how it landed, as ` locally` for a landing whose push failed.
 */
export function landedText(target: string, landed: Landed, sha: string, notes: string[], how = '') {
  return [
    landed.commits.length
      ? `landed${how} as ${sha.slice(0, 7)} on ${target}.`
      : `had nothing new to land on ${target}.`,
    ...(landed.commits.length ? [`Commits:\n${landed.commits.join('\n')}`] : []),
    ...landed.flaky.map((command) => `Flaky: ${command}`),
    ...notes,
  ].join('\n')
}
/** The report line of a landing on a target that moved during the checks: what arrived, and that no check ran again. */
export const movedLine = (target: string, arrived: number) =>
  `${target} moved during the checks: ${arrived === 1 ? '1 commit arrived' : `${arrived} commits arrived`}; no check ran again.`
/** The message a submission's report carries: what happened to it, then where its full log is. */
export function reportOf(
  submission: Pick<QueueEntry, 'id' | 'conversationId' | 'tip'>,
  text: string,
  lander: number,
  retry = '',
) {
  return `[lander] Submission ${submission.id} (#${submission.conversationId}, ${submission.tip.slice(0, 7)}) ${text}${retry}\nLog: lander conversation #${lander}.`
}

/** A submodule's target branch in the source, and where it stood when the attempt began; '' when it has no branch. */
type SubBase = { path: string; target: string; base: string }
type Prepared = {
  base: string
  integrated: string
  flaky: string[]
  /** Left out when the project has no submodule. */
  subs?: SubBase[]
}
/** The submodules whose pointer at `sha` is not the one at `base`, each with its new commit. */
const changedSubs = async (cwd: string, subs: SubBase[], base: string, sha: string) => {
  const changed: (SubBase & { sha: string })[] = []
  for (const sub of subs) {
    const pointer = await pointerAt(cwd, sha, sub.path)
    if (pointer && pointer !== (await pointerAt(cwd, base, sub.path)))
      changed.push({ ...sub, sha: pointer })
  }
  return changed
}
const landedOutcome = (landed: Landed): LanderOutcome => ({
  outcome: 'landed',
  sha: landed.sha,
  base: landed.base,
  commits: landed.commits,
  paths: landed.paths,
  flaky: landed.flaky,
  ...(landed.weight ? { weight: landed.weight } : {}),
})
type State =
  | { phase: 'next' }
  /** A rejected push integrates again once. */
  | { phase: 'land'; id: string; attempt: number; pushRetried?: boolean }
  | { phase: 'report'; id: string }
  | LegacyReport
  /** The committed decision and the work that was live before the branch could resume. */
  | {
      phase: 'deliver'
      id: string
      conversationId: number
      text: string
      outcome: WorkspaceIndex['results'][string]
      concluded: boolean
      starter?: number
      taken?: boolean
      keep?: TaskId
      callerTool?: TaskId
      through?: TaskId
    }
  /** A landed branch concluded in the report's last commit: free its checkout. */
  | { phase: 'release'; conversationId: number }

/** Version 1 report checkpoints written before the queue retained the pending result. */
type LegacyReport = {
  phase: 'report'
  id: string
  conversationId: number
  text: string
  outcome: WorkspaceIndex['results'][string]
  wait?: SubmitWait
}
export function legacyReport(source: string, checkpoint: unknown): QueueEntry | undefined {
  const saved = checkpoint as Partial<LegacyReport> | undefined
  if (saved?.phase !== 'report' || !saved.outcome || saved.conversationId === undefined)
    return undefined
  const { id, conversationId, text, outcome, wait } = saved as LegacyReport
  const { tip, target, at, divergence, steps, subject } = outcome
  return {
    id,
    conversationId,
    source,
    tip,
    target,
    at,
    divergence,
    steps,
    state: 'landing',
    step: 'reporting',
    ...(subject ? { subject } : {}),
    ...(wait ? { wait } : {}),
    report: { text, outcome },
  }
}

export function createLander(
  host: Host,
  Workspaces: ConversationDocToken<WorkspaceIndex>,
  /** Serializes source checkout writes with synchronous landing. */
  serial: <T>(source: string, operation: () => Promise<T>) => Promise<T>,
  /** Who started the branch, and how to conclude it and stop its work. */
  after: {
    starter: (id: ConversationId, context: Context) => Promise<number | undefined>
    conclude: (
      tx: Tx,
      id: ConversationId,
      beforeWrite: (concluded: boolean) => Promise<void>,
    ) => Promise<boolean>
    stop: (
      id: ConversationId,
      options: { keep?: TaskId; callerTool?: TaskId; through?: TaskId },
      context: Context,
    ) => Promise<void>
    release: (id: ConversationId, context: Context) => Promise<unknown>
    /** The repository of `source`, as its landing uses and reports it; without it, the project's settings. */
    repository?: (source: string) => Promise<LanderRepository>
  },
  limits: CheckLimits = checkLimits,
) {
  const repositoryOf =
    after.repository ??
    (async (): Promise<LanderRepository> => ({ settings: await host.projectSettings() }))
  /** Run `operation` holding the write turn of each path in `paths`, in order. */
  const holding = <T>(paths: string[], operation: () => Promise<T>): Promise<T> =>
    paths.reduceRight<() => Promise<T>>((inner, path) => () => serial(path, inner), operation)()
  async function checkout(source: string, tip: string) {
    const path = await landerCheckout(host.home, source, (await repositoryOf(source)).settings, tip)
    // Every attempt starts from a clean checkout at the target tip; ignored files such as installs stay.
    await git(path, 'reset', '--hard', '-q')
    await git(path, 'checkout', '-q', '--detach', '--force', tip)
    await git(path, 'clean', '-fdq')
    // The same for each submodule, at the pointer: a checkout made before the project had one gets it here.
    await populate(source, path)
    await atPointers(source, path)
    return path
  }

  const Lander = defineTask<{ source: string }, State, null>({
    name: 'workspaces.lander',
    version: 1,
    initial: () => ({ phase: 'next' }),
    phases: {
      next: (task, runtime, context) =>
        runtime.commit(async (tx) => {
          const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
          const entry = index.queue.find((item) => item.source === task.input.source)
          if (!entry) {
            delete index.landers[task.input.source]
            return { status: 'terminal', outcome: { status: 'completed', result: null } }
          }
          entry.state = 'landing'
          if (entry.report) {
            entry.step = 'reporting'
            return { status: 'running', checkpoint: { phase: 'report', id: entry.id } }
          }
          await log(tx, runtime.conversationId, entry, { step: 'started' })
          return { status: 'running', checkpoint: { phase: 'land', id: entry.id, attempt: 1 } }
        }, context),
      land: async (task, runtime, context) => {
        const { id, attempt, pushRetried } = task.state.checkpoint
        const { signal } = runtime
        const index = (await runtime.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
        const entry = index.queue.find((item) => item.id === id)!
        /** What this submission's fast-forward landed, if it happened yet. */
        const recorded = async () =>
          (await runtime.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.queue.find(
            (item) => item.id === id,
          )?.landed
        /**
         * Log a step; a check's `output` tail goes to the lander log only, not the submission's steps. A run check's
         * step also emits `workspaces.check`, with `ran` its duration and whether a watchdog stopped it. A step that
         * starts a check names its command in `runs`.
         */
        const step = (
          text: string,
          {
            runs,
            result,
            runsGate,
            gate,
            output,
            ran,
          }: {
            runs?: string
            result?: LanderEntry['check']
            runsGate?: string
            gate?: LanderEntry['gate']
            output?: string
            ran?: { ms: number; timedOut?: boolean }
          } = {},
        ) =>
          runtime.commit(async (tx) => {
            const saved = (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).queue.find(
              (item) => item.id === id,
            )!
            saved.step = text
            await log(tx, runtime.conversationId, saved, {
              step: text,
              ...(runs ? { runs } : {}),
              ...(result ? { check: result } : {}),
              ...(runsGate ? { runsGate } : {}),
              ...(gate ? { gate } : {}),
              ...(output ? { output } : {}),
            })
            if (result && ran)
              await host.emit(tx, CheckRan, {
                submission: id,
                command: result.command,
                result: ran.timedOut ? 'timeout' : result.result,
                ms: Math.round(ran.ms),
              })
          }, context)
        /** Save the outcome with the queue entry until report assigns it to the current waiter. */
        const finish = (text: string, facts: LanderOutcome, gateFailures?: string[]) =>
          runtime.commit(async (tx) => {
            const draft = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
            const saved = draft.queue.find((item) => item.id === id)!
            // A landing's moment is when its outcome is recorded, which is also the log line's time.
            const landedAt = facts.outcome === 'landed' ? Date.now() : undefined
            const outcome = {
              ...facts,
              ...(landedAt === undefined ? {} : { landedAt }),
              ...(saved.override ? { override: saved.override } : {}),
            }
            let retry = ''
            if (gateFailures) {
              const record = await tx.doc(GateRecord, entry.conversationId as ConversationId)
              if (!saved.override) recordGateFailure(record, id, gateFailures)
              outcome.hint = retryHint(attemptsLeft(record, entry))
              retry = `\n${outcome.hint}`
            }
            saved.step = 'reporting'
            saved.report = {
              outcome,
              text: reportOf(entry, text, runtime.conversationId, retry),
            }
            if (outcome.sha) draft.items[String(entry.conversationId)].landed = outcome.sha
            await log(tx, runtime.conversationId, entry, outcome, landedAt)
            if (outcome.outcome === 'failed')
              await host.emit(tx, SubmissionFailed, {
                submission: id,
                conversationId: entry.conversationId,
                target: entry.target,
                reason: outcome.reason ?? '',
              })
            if (outcome.outcome === 'landed') {
              const subject = entry.subject ?? {}
              const commits = (outcome.commits ?? []).map((commit) => {
                const space = commit.indexOf(' ')
                return { sha: commit.slice(0, space), subject: commit.slice(space + 1) }
              })
              await host.emit(tx, SubmissionLanded, {
                submission: id,
                conversationId: entry.conversationId,
                at: entry.at,
                sha: outcome.sha!,
                base: outcome.base!,
                target: entry.target,
                lander: runtime.conversationId,
                divergence: entry.divergence,
                title:
                  subject.title ??
                  (await tx.doc(host.metadata, entry.conversationId as ConversationId)).title ??
                  '',
                ...(subject.summary ? { summary: subject.summary } : {}),
                ...(subject.feature ? { feature: subject.feature } : {}),
                commits: commits.slice(0, 10),
                commitCount: commits.length,
                paths: (outcome.paths ?? []).slice(0, 8),
                ...(outcome.pushed ? { pushed: outcome.pushed } : {}),
                ...(outcome.landedAt ? { landedAt: outcome.landedAt } : {}),
                ...(outcome.override ? { override: outcome.override } : {}),
                ...(place.folder === undefined
                  ? {}
                  : { repository: { folder: place.folder, github: place.github ?? null } }),
              })
            }
            return {
              status: 'running',
              checkpoint: { phase: 'report', id },
            }
          }, context)
        /**
         * Report `reason`, with `output` (conflicting paths, a check's output tail) and what to do next.
         * Once the submission landed locally, a later failure only means its push failed.
         */
        const fail = async (reason: string, output?: string, hint?: string) => {
          const landed = await recorded()
          const detail = [output ? `${reason}:\n${output}` : reason, ...(hint ? [hint] : [])].join(
            '\n',
          )
          const facts = {
            reason: landed ? `Push failed: ${reason}` : reason,
            ...(output ? { output } : {}),
            ...(hint ? { hint } : {}),
          }
          return landed
            ? finish(
                landedText(
                  entry.target,
                  landed,
                  landed.sha,
                  [`Push failed: ${detail}`],
                  ' locally',
                ),
                { ...landedOutcome(landed), ...facts },
              )
            : finish(`was not landed: ${detail}`, { outcome: 'failed', ...facts })
        }
        const retry = (retried = pushRetried) =>
          runtime.commit(
            () => ({
              status: 'running',
              checkpoint: {
                phase: 'land',
                id,
                attempt: attempt + 1,
                ...(retried ? { pushRetried: retried } : {}),
              },
            }),
            context,
          )
        const { source, target } = entry
        const place = await repositoryOf(source)
        const checkContext = withAbortSignal(signal, context)
        /** Push `sha` when configured; on a rejection retry the integration once, then report it. */
        const push = async (settings: Settings, sha: string, subs: LandedSubmodule[]) => {
          if (!settings.push) return { text: 'Not pushed.' }
          await step(`pushing to ${settings.push}`)
          let of = ''
          try {
            // Each submodule first, so the pointer the superproject pushes names a commit its remote has.
            const text: string[] = []
            for (const sub of subs) {
              of = ` of submodule ${sub.path}`
              await remote(
                join(source, sub.path),
                signal,
                'push',
                '-q',
                settings.push,
                `${sub.sha}:refs/heads/${sub.target}`,
              )
              text.push(`Pushed ${sub.path} to ${settings.push}/${sub.target}.`)
            }
            of = ''
            // Push the checked commit, not whatever the branch points to by now.
            await remote(source, signal, 'push', '-q', settings.push, `${sha}:refs/heads/${target}`)
            return {
              remote: `${settings.push}/${target}`,
              text: [...text, `Pushed to ${settings.push}/${target}.`].join('\n'),
            }
          } catch (error) {
            if (signal.aborted) throw error
            if (!pushRetried) return { retry: retry(true) }
            return {
              retry: fail(`${settings.push} rejected the push${of}`, failure(error)),
            }
          }
        }
        /** Push what landed and report it: commits, flaky checks, push, restart hint. */
        const landedReport = async (
          settings: Settings,
          landed: Landed,
          sha: string,
          /** What to push before it: a resumed landing pushes exactly what it recorded. */
          subs = landed.submodules ?? [],
        ) => {
          const pushed = await push(settings, sha, subs)
          if (pushed.retry) return pushed.retry
          const root = await realpath(host.ultimateRoot)
          let needsRestart = (await realpath(source)) === root && restartNeeded(landed.paths)
          // A submodule that is the running Ultimate's folder: its own paths decide, as for a repository of its own.
          for (const sub of landed.submodules ?? [])
            if (!needsRestart && (await realpath(join(source, sub.path))) === root)
              needsRestart = restartNeeded(
                landed.paths
                  .filter((path) => path.startsWith(`${sub.path}/`))
                  .map((path) => path.slice(sub.path.length + 1)),
              )
          return finish(
            landedText(entry.target, landed, sha, [
              // A landing that joined the commits which arrived during its checks: no check ran again.
              ...(landed.arrived ? [movedLine(entry.target, landed.arrived)] : []),
              pushed.text,
              ...(needsRestart ? ['Needs restart.'] : []),
              // A submodule landed on its own: the project's pointer to it stays where it was.
              ...(place.pointer && landed.commits.length
                ? [
                    `${place.folder} is now ahead of the project's pointer; commit the pointer in the project.`,
                  ]
                : []),
            ]),
            {
              ...landedOutcome(landed),
              ...(pushed.remote ? { pushed: pushed.remote } : {}),
              ...(needsRestart ? { needsRestart } : {}),
            },
          )
        }
        /**
         * Run the gates captured with the submission, in order, before anything merges: each verdict is a row in the
         * steps and in the log. A resumed lander keeps a verdict it already recorded, and only a normal submit's
         * verdicts become the tip's override evidence. Returns whether it reported the submission as blocked.
         */
        const runGates = async (): Promise<boolean> => {
          const captured = entry.gates ?? []
          if (!captured.length) return false
          const gates = gatesOf(host)
          const failed: LanderGate[] = []
          for (const gateId of captured) {
            // A verdict and its row commit together, even if another lander task picks up this entry.
            let result: GateResult | LanderGate | undefined = entry.steps.find(
              (row) => row.gate?.id === gateId,
            )?.gate
            if (!result) {
              if (!entry.steps.some((row) => row.runsGate === gateId))
                await step(`gate ${gateId}`, { runsGate: gateId })
              const gate = gates.get(gateId)
              // Own property: a gate ID such as `constructor` must not read a reason it was never given.
              const reason =
                entry.override && Object.hasOwn(entry.override, gateId)
                  ? entry.override[gateId]
                  : undefined
              if (gate)
                result = await runGate(
                  gate,
                  {
                    submissionId: id,
                    conversationId: entry.conversationId,
                    sourceEntry: entry.at,
                    source,
                    target,
                    tip: entry.tip,
                    divergence: entry.divergence,
                    ...(reason === undefined ? {} : { overrideReason: reason }),
                  },
                  signal,
                )
              // A gate removed after the submit had to decide it: no verdict is a technical error, not a pass.
              else result = { result: 'error', message: 'was not registered when it had to run' }
              await step(`gate ${gateId}: ${result.result}`, { gate: { id: gateId, ...result } })
              // A block is the gate's verdict for the submitter; only a technical error is a diagnostic.
              if (result.result === 'error')
                host.notice(`Landing gate ${gateId} failed: ${result.message}`)
            }
            if (result.result !== 'passed') failed.push({ ...result, id: gateId })
          }
          if (!failed.length) return false
          const ids = failed.map((gate) => gate.id)
          const reason = `landing gates blocked it: ${ids.join(', ')}`
          const output = failed
            .map((gate) => `${gate.id}: ${gate.message ?? 'gave no message'}`)
            .join('\n')
          await finish(
            `was not landed: ${reason}\n${output}`,
            { outcome: 'failed', reason, output },
            ids,
          )
          return true
        }
        try {
          const settings = landerSettings(place.settings)
          const trailers = await commitTrailers(host)
          // An earlier lander task fast-forwarded this submission and then ended (a reload or fault before its push):
          // nothing to merge or check again, push exactly what landed and report that landing.
          if (
            entry.landed &&
            attempt === 1 &&
            !pushRetried &&
            (await contains(source, entry.landed.sha, `refs/heads/${target}`))
          )
            return await landedReport(settings, entry.landed, entry.landed.sha)
          // A repository the project stopped listing after the submission has no checks to land with.
          if (place.refused) return await fail(place.refused)
          // A gate that does not pass stops the submission before anything merges, with its own report.
          if (await runGates()) return
          // A crash after the checks keeps the integrated commit: go straight to fast-forwarding it.
          let prepared = await runtime.memo<Prepared>(`prepared:${id}:${attempt}`, context)
          if (!prepared) {
            // A crash after the merges resumes on the same merged commit instead of merging again.
            let merged = await runtime.memo<{
              base: string
              sha: string
              subs?: SubBase[]
            }>(`merged:${id}:${attempt}`, context)
            const path = await checkout(
              source,
              merged?.sha ?? (await git(source, 'rev-parse', `refs/heads/${target}`)),
            )
            if (!merged) {
              await step('preparing')
              const base = await git(path, 'rev-parse', 'HEAD')
              /** Merge `commit` into the checkout; true when it conflicted and the submission failed. */
              const merge = async (
                commit: string,
                message: string,
                reason: string,
                hint: string,
              ) => {
                try {
                  await git(path, 'merge', '--no-edit', '-m', message, commit)
                  return false
                } catch {
                  const conflicts = await git(path, 'diff', '--name-only', '--diff-filter=U')
                  // The next attempt starts from a reset, cleaned checkout, so a failed abort cannot leak into it.
                  await git(path, 'merge', '--abort').catch(() => undefined)
                  await fail(reason, conflicts, hint)
                  return true
                }
              }
              // The remote target of the superproject, when it is ahead: fetched first, so the submodules it changes
              // are known before anything merges.
              let remoteTip = ''
              if (
                settings.push &&
                (await remote(path, signal, 'ls-remote', settings.push, `refs/heads/${target}`))
              ) {
                await remote(path, signal, 'fetch', '-q', settings.push, target)
                const fetched = await git(path, 'rev-parse', 'FETCH_HEAD')
                if (!(await contains(path, fetched, 'HEAD'))) remoteTip = fetched
              }
              // The submodules this landing changes: those whose pointer the submitted tip or the remote target
              // changes, with where each one's target stands in the source now (a landing moves it from there, or
              // retries). A submodule neither of them touches is not fetched, merged or required to have a remote.
              const started: SubBase[] = []
              for (const sub of await submodules(path)) {
                let changes = false
                for (const side of [entry.tip, ...(remoteTip ? [remoteTip] : [])]) {
                  const forked = await git(path, 'merge-base', base, side).catch(() => base)
                  const pointer = await pointerAt(path, side, sub.path)
                  if (pointer && pointer !== (await pointerAt(path, forked, sub.path)))
                    changes = true
                }
                if (!changes) continue
                const inside = join(source, sub.path)
                const branch = await branchOf(inside)
                started.push({
                  path: sub.path,
                  target: branch,
                  base: branch ? await git(inside, 'rev-parse', `refs/heads/${branch}`) : '',
                })
              }
              /** The commit of each submodule's remote target, fetched into the lander's submodule. */
              const remoteTips = new Map<string, string>()
              if (settings.push) {
                // Fetched first, so the pointer merges below can see its commits. The submodule's remote is the one the
                // source's submodule has under the same name.
                for (const sub of started) {
                  if (!sub.target) continue
                  const url = await remoteUrl(source, sub.path, settings.push)
                  if (!url)
                    return await fail(
                      `submodule ${sub.path} of ${source} has no remote ${settings.push}`,
                    )
                  const inside = join(path, sub.path)
                  if (await remote(inside, signal, 'ls-remote', url, `refs/heads/${sub.target}`)) {
                    await remote(inside, signal, 'fetch', '-q', url, sub.target)
                    remoteTips.set(sub.path, await git(inside, 'rev-parse', 'FETCH_HEAD'))
                  }
                }
              }
              if (remoteTip) {
                await step(`merging ${settings.push}/${target}`)
                if (
                  await merge(
                    remoteTip,
                    `Merge ${settings.push}/${target}`,
                    `${settings.push}/${target} conflicts with local ${target} in`,
                    `Reconcile ${settings.push}/${target} with local ${target}, then submit again.`,
                  )
                )
                  return
              }
              await step('merging')
              if (
                await merge(
                  entry.tip,
                  // The subject names the conversation a landing in first-parent history came from.
                  landingMergeMessage(entry.tip, entry.conversationId, target, trailers),
                  `it conflicts with ${target} in`,
                  `Merge ${target} into your workspace, resolve, verify and submit again.`,
                )
              )
                return
              // Each submodule goes to the merged pointer, as the superproject went to the merged commit.
              try {
                await atPointers(source, path)
              } catch (error) {
                return await fail((error as Error).message)
              }
              // A submodule target the merged pointer lacks is merged as the superproject's target was: the local one
              // (the lander starts from it for the superproject, and the landing may only move it forward) and, with
              // a remote, the remote one. The merge commit becomes the pointer.
              for (const sub of started) {
                if (!sub.target) continue
                const inside = join(path, sub.path)
                const sources = [
                  { commit: sub.base, label: `local ${sub.target}` },
                  ...(remoteTips.has(sub.path)
                    ? [
                        {
                          commit: remoteTips.get(sub.path)!,
                          label: `${settings.push}/${sub.target}`,
                        },
                      ]
                    : []),
                ]
                for (const { commit, label } of sources) {
                  if (await contains(inside, commit, 'HEAD')) continue
                  await step(`merging ${label} of ${sub.path}`)
                  try {
                    await git(inside, 'merge', '--no-edit', '-m', `Merge ${label}`, commit)
                  } catch {
                    const conflicts = lines(
                      await git(inside, 'diff', '--name-only', '--diff-filter=U'),
                    )
                    await git(inside, 'merge', '--abort').catch(
                      // The next attempt starts from a reset checkout, so a failed abort cannot leak into it.
                      () => undefined,
                    )
                    return await fail(
                      `${label} conflicts with the submitted submodule ${sub.path} in`,
                      conflicts.map((conflict) => `${sub.path}/${conflict}`).join('\n'),
                      `Merge ${label} of ${sub.path} into your workspace's ${sub.path}, resolve, verify and submit again.`,
                    )
                  }
                  await git(path, 'add', '--', sub.path)
                  await git(path, 'commit', '-q', '-m', `Merge ${label} of ${sub.path}`)
                }
              }
              merged = await runtime.memo(
                `merged:${id}:${attempt}`,
                {
                  base,
                  sha: await git(path, 'rev-parse', 'HEAD'),
                  ...(started.length ? { subs: started } : {}),
                },
                context,
              )
            }
            const { base } = merged
            const subs = merged.subs ?? []
            const nowhere = (await changedSubs(path, subs, base, merged.sha)).find(
              (sub) => !sub.target,
            )
            if (nowhere)
              return await fail(
                `submodule ${nowhere.path} changed, but it has no branch checked out in ${source} to land on`,
                undefined,
                `Check out its target branch in ${join(source, nowhere.path)}, then submit again.`,
              )
            // Setup prepares the merged revision, for example installs its lockfile.
            await step('setting up')
            await setup(source, path, place.settings, signal)
            const flaky: string[] = []
            for (const [position, group] of settings.checks.entries()) {
              const members = Array.isArray(group) ? group : [group]
              const commands = members.map((check) => check.command)
              const run = (command: string, member: number) =>
                runLanderCheck(
                  path,
                  command,
                  checkContext,
                  checkPids(host.home),
                  checkTemp(host.home),
                  limitsFor(members[member], limits),
                )
              /** One command: its first run, then one rerun when that failed; its output tail if it failed twice. */
              const settle = async (command: string, member: number) => {
                // Outcomes are durable (memos are first-writer-wins, so the rerun has its own key): a resume
                // neither reruns a passed check nor grants another rerun, and keeps the flaky note.
                const key = `check:${id}:${attempt}:${Array.isArray(group) ? `${position}.${member}` : position}`
                let first = await runtime.memo<'passed' | 'failed'>(key, context)
                if (!first) {
                  await step(`checking: ${command}`, { runs: command })
                  const began = performance.now()
                  const ran = await run(command, member)
                  const result = ran.failure === undefined ? 'passed' : 'failed'
                  // Logged before the memo: a crash in between reruns the check and logs it again, as it ran.
                  // A failure keeps its output tail, so a check that passes on its rerun can still be diagnosed.
                  await step(`checked: ${command}`, {
                    result: { command, result, ...(ran.summary ? { summary: ran.summary } : {}) },
                    output: ran.failure,
                    ran: { ms: performance.now() - began, timedOut: ran.timedOut },
                  })
                  first = await runtime.memo(key, result, context)
                }
                if (first === 'passed') return {}
                // The rerun's outcome is durable either way: a resume while the group's other commands still run
                // neither grants a third run nor loses the failure.
                let rerun = await runtime.memo<{ failure?: string }>(`${key}:rerun`, context)
                if (!rerun) {
                  await step(`rerunning: ${command}`, { runs: command })
                  const began = performance.now()
                  const ran = await run(command, member)
                  const timing = { ms: performance.now() - began, timedOut: ran.timedOut }
                  if (ran.failure === undefined)
                    await step(`checked: ${command}`, {
                      result: {
                        command,
                        result: 'flaky',
                        ...(ran.summary ? { summary: ran.summary } : {}),
                      },
                      ran: timing,
                    })
                  else
                    await runtime.commit(async (tx) => {
                      await host.emit(tx, CheckRan, {
                        submission: id,
                        command,
                        result: ran.timedOut ? 'timeout' : 'failed',
                        ms: Math.round(timing.ms),
                      })
                    }, context)
                  rerun = await runtime.memo<{ failure?: string }>(
                    `${key}:rerun`,
                    ran.failure === undefined ? {} : { failure: ran.failure },
                    context,
                  )
                }
                return rerun.failure === undefined ? { flaky: true } : { failure: rerun.failure }
              }
              // Every command settles before a failure hands over, so none still runs in the checkout.
              const settled = await Promise.allSettled(commands.map(settle))
              const results = settled.map((outcome) => {
                if (outcome.status === 'rejected') throw outcome.reason
                return outcome.value
              })
              const failed = results.findIndex((result) => result.failure !== undefined)
              if (failed !== -1)
                return await fail(
                  `check failed twice: ${commands[failed]}`,
                  results[failed].failure,
                  'Fix it at its cause (a flaky test too: fix or delete it), verify and submit again.',
                )
              flaky.push(...commands.filter((_command, member) => results[member].flaky))
            }
            // Only the commit every check ran on lands: nothing may have moved or touched the checkout meanwhile.
            if (
              (await git(path, 'rev-parse', 'HEAD')) !== merged.sha ||
              (await git(path, 'status', '--porcelain'))
            )
              return await fail(
                'the integration checkout changed during checks',
                `${await git(path, 'log', '--oneline', '-3')}\n${await git(path, 'status', '--short')}`.trim(),
                'Submit again.',
              )
            prepared = await runtime.memo<Prepared>(
              `prepared:${id}:${attempt}`,
              {
                base,
                integrated: merged.sha,
                flaky,
                // Left out, not undefined: memos are JSON.
                ...(subs.length ? { subs } : {}),
              },
              context,
            )
          }
          const { base, integrated, flaky } = prepared
          await step('fast-forwarding')
          /** The submodules this attempt moves: their pointer changed, so their target branch follows it. */
          const changed = await changedSubs(source, prepared.subs ?? [], base, integrated)
          // A submodule's branch is written under its own repository's turn too, which that repository's lander takes.
          const landing = await landTarget({
            source,
            target,
            path: await landerPath(host.home, source, place.settings),
            base,
            integrated,
            tip: entry.tip,
            conversationId: entry.conversationId,
            ...(changed.length ? { subs: changed } : {}),
            queue: settings.queue,
            commitTrailers: trailers,
            hold: holding,
          })
          if (landing.result === 'conflict')
            return fail(
              `it conflicts with ${target} in`,
              landing.paths.join('\n'),
              `Merge ${target} into your workspace, resolve, verify and submit again.`,
            )
          if (landing.result === 'failed')
            return fail(`the merge of the commits that arrived on ${target} failed`, landing.reason)
          if (landing.result === 'refused')
            return fail(
              `the checkout of ${landing.path ? `submodule ${landing.path}` : target} refused the fast-forward to ${landing.sha.slice(0, 7)}`,
              landing.reason,
            )
          if (landing.result === 'again') {
            if (attempt < attempts) return retry()
            return fail(`${target} kept moving during ${attempts} attempts.`)
          }
          // A landing that joined the commits which arrived during its checks, instead of starting the attempt again.
          if (landing.arrived) await step('landing on the moved target')
          // The first fast-forward decides what the submission landed, durably on its queue entry with the target's
          // new tip, so any later lander task reports that landing; a push retry integrates again from there.
          const weight = await landingWeight(source, landing.base, landing.sha)
          const subpaths: string[] = []
          for (const sub of changed)
            subpaths.push(
              ...lines(
                await git(join(source, sub.path), 'diff', '--name-only', sub.base, sub.sha),
              ).map((path) => `${sub.path}/${path}`),
            )
          const candidate: Landed = {
            sha: landing.sha,
            base: landing.base,
            commits: landing.commits,
            paths: [...landing.paths, ...subpaths],
            flaky,
            // Left out, not undefined: documents refuse undefined values.
            ...(weight ? { weight } : {}),
            ...(landing.arrived ? { arrived: landing.arrived } : {}),
            ...(changed.length
              ? {
                  submodules: changed.map((sub) => ({
                    path: sub.path,
                    target: sub.target,
                    base: sub.base,
                    sha: sub.sha,
                  })),
                }
              : {}),
          }
          let landed = candidate
          await runtime.commit(async (tx) => {
            const draft = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
            const saved = draft.queue.find((item) => item.id === id)!
            saved.landed ??= candidate
            // A copy: the draft is gone once the commit settles.
            landed = copyJson(saved.landed) as Landed
            draft.items[String(entry.conversationId)].landed = landing.sha
          }, context)
          // A push retry integrated again: what it moved replaces what the first landing recorded, path by path.
          const pushes = [
            ...new Map(
              [...(landed.submodules ?? []), ...(candidate.submodules ?? [])].map((sub) => [
                sub.path,
                sub,
              ]),
            ).values(),
          ]
          return await landedReport(settings, landed, landing.sha, pushes)
        } catch (error) {
          if (signal.aborted) throw error
          return fail('it failed', failure(error))
        }
      },
      // Signal before concluding, in the same commit. A failed listener rolls the signal back too.
      report: async (task, runtime, context) => {
        const checkpoint = task.state.checkpoint
        const { id } = checkpoint
        const legacy = legacyReport(task.input.source, checkpoint)
        const saved =
          (await runtime.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.queue.find(
            (item) => item.id === id,
          ) ?? legacy
        const branch = saved!.conversationId as ConversationId
        const landed = saved!.report!.outcome.outcome === 'landed'
        const starter = landed ? await after.starter(branch, context) : undefined
        await runtime.commit(async (tx) => {
          const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
          const entry = index.queue.find((item) => item.id === id) ?? legacy!
          const { conversationId, wait } = entry
          const { text, outcome: facts } = entry.report!
          const tool = wait && (await tx.task(wait.task))
          const now = runtime.now()
          // Queue admission commits before Pi persists the tool's park. Do not miss a very fast landing.
          if (
            wait &&
            tool &&
            now < wait.until &&
            !tool.abortRequested &&
            (tool.state.status === 'pending' || tool.state.status === 'running')
          )
            return { status: 'sleeping', until: Math.min(wait.until, now + 25), checkpoint }

          const outcome = {
            ...facts,
            at: entry.at,
            divergence: entry.divergence,
            target: entry.target,
            tip: entry.tip,
            lander: runtime.conversationId,
            steps: entry.steps,
            conversationId,
            ...(entry.subject ? { subject: entry.subject } : {}),
          }
          const generation = tool?.owner === undefined ? undefined : await tx.task(tool.owner)
          // A later queued input may resume after this commit. Do not stop its new generation.
          const through = landed
            ? (await tx.scanTasks({ order: 'descending' }, 1)).items[0]?.id
            : undefined
          let taken = false
          const signal = async (concluded: boolean) => {
            if (!wait || now >= wait.until) return
            const delivered = await tx.signal(wait.task, LandingResult, wait.key, {
              text,
              ...(landed ? { sha: outcome.sha!, concluded } : {}),
            })
            taken = delivered === 'delivered' || delivered === 'duplicate'
          }
          const concluded = landed ? await after.conclude(tx, branch, signal) : false
          if (!landed) await signal(false)
          index.queue = index.queue.filter((item) => item.id !== id)
          index.results[id] = outcome
          for (const old of Object.keys(index.results).slice(0, -kept)) delete index.results[old]
          return {
            status: 'running',
            checkpoint: {
              phase: 'deliver',
              id,
              conversationId,
              text,
              outcome,
              concluded,
              taken,
              ...(starter !== undefined && starter !== branch ? { starter } : {}),
              ...(through === undefined ? {} : { through }),
              ...(taken && generation?.kind === GenerationTask.definition.name
                ? { keep: generation.id, callerTool: tool!.id }
                : {}),
            },
          }
        }, context)
      },
      deliver: async (task, runtime, context) => {
        const {
          id,
          conversationId,
          text,
          outcome,
          concluded,
          starter,
          taken,
          keep,
          callerTool,
          through,
        } = task.state.checkpoint
        const branch = conversationId as ConversationId
        const entry = { kind: LanderReportEntry, data: { id, outcome } }
        const requestId = `lander:${id}`
        if (!taken)
          await (
            await runtime.conversation(branch, context)
          )?.submit(
            outcome.outcome === 'failed'
              ? { type: 'input', content: text, entry, whenBusy: 'followUp', requestId }
              : {
                  type: 'write',
                  requestId,
                  entry: {
                    ...entry,
                    model: [{ role: 'user', content: text, timestamp: Date.now() }],
                  },
                },
            context,
          )
        if (starter !== undefined) {
          const content = `${text}\nDiverged: ${outcome.divergence}\n${concluded ? `#${branch} is concluded.` : `#${branch} stays open.`}`
          await (
            await runtime.conversation(starter as ConversationId, context)
          )?.submit({ type: 'input', content, entry, whenBusy: 'followUp', requestId }, context)
        }
        // After the starter's wake, so a failed or slow stop cannot keep the card from it.
        if (concluded)
          await after
            .stop(branch, { keep, callerTool, through }, context)
            .catch((error: unknown) => {
              context.abortSignal?.throwIfAborted()
              // The landing stands and the branch stays concluded, as for a failed release.
              host.notice(`Stopping #${branch} after landing failed: ${String(error)}`)
            })
        await runtime.commit(() => ({ status: 'running', checkpoint: { phase: 'next' } }), context)
      },
      // At least once, like the Conclude action's release: it frees only what a concluded, idle branch holds.
      release: async (task, runtime, context) => {
        await after
          .release(task.state.checkpoint.conversationId as ConversationId, context)
          .catch((error: unknown) => {
            context.abortSignal?.throwIfAborted()
            // The landing stands; the next open's reconciliation frees the checkout instead.
            host.notice(
              `Releasing #${task.state.checkpoint.conversationId} failed: ${String(error)}`,
            )
          })
        await runtime.commit(() => ({ status: 'running', checkpoint: { phase: 'next' } }), context)
      },
    },
    abort: (task, runtime, context) =>
      runtime.commit(async (tx) => {
        const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
        if (index.landers[task.input.source] === task.id) delete index.landers[task.input.source]
        const legacy = legacyReport(task.input.source, task.state.checkpoint)
        if (legacy && !index.queue.some((item) => item.id === legacy.id))
          index.queue.unshift(legacy)
        for (const item of index.queue)
          if (item.source === task.input.source) {
            item.state = 'queued'
            delete item.step
          }
        return { status: 'terminal', outcome: { status: 'aborted' } }
      }, context),
  })
  return Lander
}
