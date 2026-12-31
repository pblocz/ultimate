import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { onCommit } from '@ultimate/lib/commits.ts'
import { defineDoc, LiveDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, Cursor, SubmissionId } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { rateLimited } from '@ultimate/lib/rate-limit.ts'
import { ConversationsApi, Previews } from '@ultimate/ext/conversations/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { PauseApi } from './api.ts'
import { autoPlayMinutes } from './autoplay.ts'
import { lasted } from './lasted.ts'
import {
  AutoPlayAction,
  ConversationResumeAction,
  PauseAction,
  PauseDoc,
  PausedConversationsDoc,
  PlayAction,
  StateAction,
  StopAllAction,
} from './refs.ts'
import type {
  AutoPlayed,
  HeldNote,
  PauseDocState,
  PauseNote,
  PauseState,
  PausedConversationsState,
  RateLimit,
  RunningTask,
} from './refs.ts'

const State = defineDoc<PauseDocState>({
  kind: PauseDoc.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ paused: false }),
})
const ConversationsState = defineDoc<PausedConversationsState>({
  kind: PausedConversationsDoc.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})
export const docs: [typeof State, typeof ConversationsState] = [State, ConversationsState]

type Host = Pick<
  ExtensionHost,
  | 'harness'
  | 'resource'
  | 'onOpen'
  | 'onClose'
  | 'onRelease'
  | 'implement'
  | 'conversations'
  | 'need'
  | 'want'
  | 'notice'
>

/** The flag timers read synchronously; shared across reloads, set from the doc each time the harness opens. */
const flag = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource('pause.flag', () => ({ paused: false }))

const read = async (host: Host) =>
  (await host.harness().snapshot(State, ROOT_CONVERSATION_ID, context)) ?? { paused: false }

const readPaused = async (host: Host): Promise<PausedConversationsState> =>
  (await host.harness().snapshot(ConversationsState, ROOT_CONVERSATION_ID, context)) ?? {}

/** The conversation id of a pause action's `{ id }` argument. */
function conversationIdOf(args: unknown): ConversationId {
  const id =
    args && typeof args === 'object' && !Array.isArray(args)
      ? (args as { id?: unknown }).id
      : undefined
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1)
    throw new Error('Expected a conversation id')
  return id as ConversationId
}

/** Top-level conversations only: unknown and owned ids are refused. */
async function topLevel(host: Host, id: ConversationId) {
  const found = await host.harness().commit((tx) => tx.conversation(id), context)
  if (!found) throw new Error(`Unknown conversation ${id}`)
  if (found.owner) throw new Error(`Conversation ${id} is owned, not a top-level conversation`)
  return found
}

/** Live tasks of the tree that are not summaries, and watchdog retries that target it. */
async function liveTreeTasks(host: Host, tree: readonly number[]) {
  const scope = new Set(tree)
  return (await host.harness().inspect(context)).tasks
    .map(({ record }) => record)
    .filter(
      (task) =>
        task.state.status !== 'terminal' &&
        task.kind !== 'conversations.summary' &&
        (scope.has(task.conversationId) ||
          (task.kind === 'watchdog.failure' &&
            scope.has(
              (task.input as { conversation?: number } | undefined)?.conversation as ConversationId,
            ))),
    )
}

/**
 * Stop every task, queued input and preview of `id`'s tree, holding its conversations so nothing in it starts, and record
 * the pause. Repeats while a subagent joins the tree meanwhile, and returns only when no task of the tree is live.
 */
async function stopAll(host: Host, args: unknown) {
  const id = conversationIdOf(args)
  return serial(host, async () => {
    const harness = host.harness()
    const conversations = host.need(ConversationsApi)
    await topLevel(host, id)
    if ((await conversations.concluded(context)).has(id))
      throw new Error(`Conversation ${id} is concluded; resume it first`)
    const before = await readPaused(host)
    if (before.paused?.[id]) return before
    const heldIds = new Set<number>()
    const holdAll = (tree: readonly number[]) => {
      for (const at of tree) {
        if (heldIds.has(at)) continue
        heldIds.add(at)
        harness.hold(at as ConversationId)
      }
    }
    const since = Date.now()
    const record = () =>
      harness.commit(async (tx) => {
        const doc = await tx.doc(ConversationsState, ROOT_CONVERSATION_ID)
        doc.paused = {
          ...doc.paused,
          [id]: { since, tree: [...heldIds].toSorted((a, b) => a - b) },
        }
      }, context)
    holdAll(await conversations.ownedTree([id], context))
    await record()
    for (let pass = 0; ; pass++) {
      if (pass > 64) throw new Error(`Could not stop the work of conversation ${id}`)
      const result = await conversations.stopTree([id], { withdrawTopLevel: true }, context)
      const fresh = result.tree.filter((at) => !heldIds.has(at))
      holdAll(result.tree)
      if (fresh.length > 0) {
        await record()
        continue
      }
      if ((await liveTreeTasks(host, result.tree)).length === 0) break
    }
    await host.want(Previews)?.stop(
      [...heldIds].toSorted((a, b) => a - b),
      context,
    )
    return readPaused(host)
  })
}

/** Resume a paused top-level conversation: its pause ends and its queued messages run in their order. */
async function resumeConversation(host: Host, args: unknown) {
  const id = conversationIdOf(args)
  return serial(host, async () => {
    const harness = host.harness()
    await topLevel(host, id)
    const doc = await readPaused(host)
    const entry = doc.paused?.[id]
    if (!entry) return doc
    await harness.commit(async (tx) => {
      const next = await tx.doc(ConversationsState, ROOT_CONVERSATION_ID)
      if (!next.paused) return
      delete next.paused[id]
      if (Object.keys(next.paused).length === 0) delete next.paused
    }, context)
    for (const at of new Set([id, ...entry.tree])) harness.release(at as ConversationId)
    return readPaused(host)
  })
}

/** Run pause, play and the reopen hold one at a time, across reloads: an interleaving could release a paused host. */
function serial<T>(host: Pick<ExtensionHost, 'resource'>, work: () => Promise<T>): Promise<T> {
  const queue = host.resource('pause.queue', () => ({
    chain: Promise.resolve() as Promise<unknown>,
  }))
  const next = queue.chain.then(work)
  // The caller gets the failure; the chain only waits for the work to settle.
  queue.chain = next.catch(() => undefined)
  return next
}

/**
 * Background phases that only wait on other work (a run, a submission, a timer), which a pause holds: they never end
 * while paused and execute nothing meanwhile, so they never keep the pause from being safe.
 */
const PASSIVE: Record<string, string[]> = {
  'ultimate.subagent-reporter': ['deliver', 'retry'],
  'ultimate.automation-scheduler': ['sleep'],
  'ultimate.automation-conversation': ['deliver'],
  'ultimate.automation-delivery': ['deliver'],
  'conversations.release-after-turn': ['wait'],
  'board.delivery': ['deliver', 'open', 'reply'],
  'supercoordinator.branch-input': ['submit'],
  'watchdog.quiet': ['settle', 'check', 'stale', 'answer'],
  'board.route': ['observe'],
  'conversations.summary': ['observe'],
}
export const passive = (record: { kind: string; state: unknown }) => {
  const phase = (record.state as { checkpoint?: { phase?: string } }).checkpoint?.phase
  return !!phase && (PASSIVE[record.kind] ?? []).includes(phase)
}

/**
 * Tasks with a running invocation that execute something (a model response, a tool, a summary streaming): each
 * finishes on its own, then nothing starts after it. Passive waiters never count.
 */
async function running(host: Host): Promise<RunningTask[]> {
  const harness = host.harness()
  const { tasks } = await harness.inspect(context)
  const titles = new Map(host.conversations().map((c) => [c.id, c.label ?? c.title]))
  const tools = new Map<number, Map<number, string>>()
  const toolName = async (conversationId: ConversationId, task: number) => {
    if (!tools.has(conversationId)) {
      const live = await harness.snapshot(LiveDoc, conversationId, context)
      const slots = [...(live?.tools ?? []), ...(live?.nestedTools ?? [])]
      tools.set(
        conversationId,
        new Map(
          slots.flatMap((slot) => (slot.taskId === undefined ? [] : [[slot.taskId, slot.name]])),
        ),
      )
    }
    return tools.get(conversationId)!.get(task)
  }
  const result: RunningTask[] = []
  for (const { record, state: inspected } of tasks) {
    if (inspected.kind !== 'running' || (record.background && passive(record))) continue
    const what =
      record.kind === 'pi.generation'
        ? 'model response'
        : record.kind === 'pi.tool'
          ? ((await toolName(record.conversationId, record.id)) ?? 'tool call')
          : record.kind
    const title = titles.get(record.conversationId)
    result.push({
      task: record.id,
      conversationId: record.conversationId,
      ...(title ? { title } : {}),
      what,
      ...(record.startedAt === undefined ? {} : { startedAt: record.startedAt }),
    })
  }
  return result
}

async function state(host: Host): Promise<PauseState> {
  const doc = await read(host)
  return {
    paused: doc.paused,
    ...(doc.since === undefined ? {} : { since: doc.since }),
    ...(doc.limit === undefined ? {} : { limit: doc.limit }),
    ...(autoPlayMinutes(doc) === undefined ? {} : { autoPlay: autoPlayMinutes(doc) }),
    ...(autoPlayAt(doc) === undefined ? {} : { autoPlayAt: autoPlayAt(doc) }),
    running: await running(host),
  }
}

// Pi upstream: @earendil-works/pi-durable@1.11.0 — patched Harness.hold()/release() keep the scheduler from starting tasks, for the host or one conversation.
/**
 * Hold the scheduler, then record the pause and each run mid-turn now (its task and first input), which Play notes;
 * `limit` when a rate limit pauses it, also into a pause already recorded, so the limit shows.
 */
async function hold(host: Host, limit?: RateLimit) {
  const harness = host.harness()
  harness.hold()
  flag(host).paused = true
  await harness.commit(async (tx) => {
    const doc = await tx.doc(State, ROOT_CONVERSATION_ID)
    if (doc.paused) {
      if (limit && !doc.limit) doc.limit = limit
      // The user pressed Pause too: this pause waits for them.
      if (!limit) doc.manual = true
      return
    }
    const runs: NonNullable<PauseDocState['runs']> = {}
    // Sleeping: a generation waiting out its retry backoff, as one that just hit a rate limit does.
    for (const status of ['pending', 'running', 'waiting', 'sleeping'] as const) {
      let cursor: Cursor | undefined
      do {
        const page = await tx.scanTasks({ kind: 'pi.generation', status }, 100, cursor)
        for (const task of page.items) {
          const run = (await tx.doc(LiveDoc, task.conversationId)).run
          if (run?.taskId === task.id)
            runs[task.conversationId] = { task: task.id, input: run.inputs[0] }
        }
        cursor = page.next
      } while (cursor)
    }
    Object.assign(doc, {
      paused: true,
      since: Date.now(),
      runs,
      ...(limit ? { limit } : { manual: true }),
    })
  }, context)
  arm(host, await read(host))
}

async function pause(host: Host) {
  await hold(host)
  return state(host)
}

/** When `doc`'s pause plays by itself: a rate-limit pause the user did not also pause, with the setting on. */
const autoPlayAt = (doc: PauseDocState) => {
  const minutes = autoPlayMinutes(doc)
  return doc.paused && doc.limit && !doc.manual && minutes !== undefined && doc.since !== undefined
    ? doc.since + minutes * 60_000
    : undefined
}

/** The timer that plays a rate-limit pause by itself; outside the scheduler, which the pause holds. */
const timer = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource('pause.autoplay', () => ({ handle: undefined as NodeJS.Timeout | undefined }))

/** Set the timer for `doc`'s pause, or clear it when that pause never plays by itself. */
function arm(host: Host, doc: PauseDocState) {
  const slot = timer(host)
  clearTimeout(slot.handle)
  slot.handle = undefined
  const at = autoPlayAt(doc)
  if (at === undefined) return
  slot.handle = setTimeout(
    () => {
      autoPlay(host).catch((error: unknown) => {
        // The pause stands with Play in the status line; the user can still press it.
        console.error('pause: playing by itself failed:', error)
      })
    },
    Math.max(0, at - Date.now()),
  )
  // A pending Play keeps no process alive; the pause document re-arms it on the next open.
  slot.handle.unref()
}

/**
 * Play the pause by itself once its time came (`now`, for tests), once: Play ends the pause, and a limit that still
 * holds pauses again with a new start and a full grace period. Tells @ultimate with a `pause.autoplay` entry first,
 * while the pause is still recorded: a crash before Play reopens paused, re-arms the timer, and the entry's request ID
 * keeps the second announcement from repeating.
 */
export async function autoPlay(host: Host, now = Date.now()) {
  return serial(host, async () => {
    const doc = await read(host)
    const at = autoPlayAt(doc)
    if (at === undefined || now < at) return false
    const data: AutoPlayed = { since: doc.since!, at: now, minutes: autoPlayMinutes(doc)! }
    const harness = host.harness()
    const destination = await host.need(SubagentsApi).defaultConversation(context)
    if (destination !== undefined)
      await (
        await harness.conversation(destination, context)
      )?.submit(
        {
          type: 'write',
          requestId: `pause.autoplay:${data.since}`,
          entry: {
            kind: 'pause.autoplay',
            data,
            model: [
              {
                role: 'user',
                content: `Ultimate played by itself ${lasted(now - data.since)} after the rate limit paused it (Play by itself after ${data.minutes} min).`,
                timestamp: now,
              },
            ],
          },
        },
        context,
      )
    await play(host, true)
    return true
  })
}

/** The user's setting: play by itself `minutes` after a rate limit paused Ultimate; `null` turns it off. */
async function setAutoPlay(host: Host, minutes: unknown) {
  if (
    minutes !== null &&
    (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
  )
    throw new Error('minutes must be a whole number from 1 to 1440, or null to turn it off')
  await host.harness().commit(async (tx) => {
    const doc = await tx.doc(State, ROOT_CONVERSATION_ID)
    doc.autoPlay = minutes === null ? false : minutes
  }, context)
  arm(host, await read(host))
  return state(host)
}

/**
 * A model answered with a rate limit: pause, so nothing retries into it, and tell @ultimate with one `pause.limit`
 * card. Pi has already scheduled that generation's retry; the hold parks it, and every other run at its next step,
 * until Play. The caller holds the scheduler already, in the commit's publication, before that retry's timer can fire.
 */
async function limited(host: Host, limit: RateLimit) {
  try {
    await hold(host, limit)
  } catch (error) {
    // The commit recorded nothing, so nothing shows the pause or offers Play: let the work go on rather than hold it
    // unseen. Pi's retry and the watchdog's report still stand.
    flag(host).paused = false
    host.harness().release()
    throw error
  }
  await card(host, await read(host))
  await held(host, limit)
}

/**
 * The parent of a subagent that hit the limit, mid-turn, sits held with nothing in its transcript saying why: leave it
 * one `pause.held` entry naming the child. Only kind and data, so it shows at once while the parent is held and wakes
 * nobody; the parent's model learns of the pause from its Play note. Keyed by the child's run, so Plays that pause
 * again into the same limit add none.
 */
async function held(host: Host, limit: RateLimit) {
  const harness = host.harness()
  const child = limit.conversationId as ConversationId
  const parent = await harness.commit(
    async (tx) => (await tx.conversation(child))?.owner?.conversationId,
    context,
  )
  const input = (await harness.snapshot(LiveDoc, child, context))?.run?.inputs[0]
  if (parent === undefined || input === undefined) return
  if (!(await harness.snapshot(LiveDoc, parent, context))?.run) return
  const data: HeldNote = { child, provider: limit.provider, model: limit.model, at: limit.at }
  await (
    await harness.conversation(parent, context)
  )?.submit(
    {
      type: 'write',
      requestId: `pause.held:${child}:${input}`,
      entry: { kind: 'pause.held', data },
    },
    context,
  )
}

/** The `pause.limit` card for the limit that paused the host, once per pause (its request ID is the pause's start). */
async function card(host: Host, doc: PauseDocState) {
  if (!doc.paused || !doc.limit) return
  const destination = await host.need(SubagentsApi).defaultConversation(context)
  if (destination === undefined) {
    host.notice('Rate-limit pause: no default conversation for the pause card')
    return
  }
  // This passive entry shows at once without starting a new run.
  await (
    await host.harness().conversation(destination, context)
  )?.submit(
    {
      type: 'write',
      requestId: `pause.limit:${doc.since}`,
      entry: { kind: 'pause.limit', data: doc.limit },
    },
    context,
  )
}

/**
 * Whether Play notes conversation `id`: its run recorded at the pause continues (the same task, or the run it handed
 * over to, which keeps its inputs), or it completed during the drain. A run stopped meanwhile, or a new one, gets none.
 */
async function noted(host: Host, id: ConversationId, recorded: { task: number; input?: number }) {
  const harness = host.harness()
  const run = (await harness.snapshot(LiveDoc, id, context))?.run
  if (
    run &&
    (run.taskId === recorded.task ||
      (recorded.input !== undefined && run.inputs[0] === recorded.input))
  )
    return 'continued'
  // Only the recorded input's own answer counts as the run finishing: a completed generation may have handed the run
  // to a successor that was stopped, leaving the input unanswered.
  if (recorded.input === undefined) return undefined
  const input = await (
    await harness.submission(recorded.input as SubmissionId, context)
  )?.status(context)
  return input?.status === 'done' ? 'finished' : undefined
}

/**
 * Leave one note on each run that was mid-turn at the pause and still is, placed at its next step, then record the
 * end and release the scheduler. A retry after a crash finds the notes by request ID and leaves no second one.
 * `auto` when the user's setting played it, not the user.
 */
async function play(host: Host, auto = false) {
  const harness = host.harness()
  const doc = await read(host)
  if (doc.paused && doc.since !== undefined) {
    const until = Date.now()
    const span = `${lasted(until - doc.since)}${doc.limit ? ` (${doc.limit.provider} rate limited ${doc.limit.model})` : ''}`
    for (const [key, recorded] of Object.entries(doc.runs ?? {})) {
      const id = Number(key) as ConversationId
      const how = await noted(host, id, recorded)
      if (!how) continue
      const note: PauseNote = {
        since: doc.since,
        until,
        ...(how === 'finished' && { finished: true }),
        ...(auto && { auto: true }),
      }
      const content =
        how === 'finished'
          ? `Paused for ${span} after this run's last answer.`
          : `Paused for ${span}; the run continued after ${auto ? 'Ultimate played by itself' : 'Play'}.`
      const conversation = await harness.conversation(id, context)
      await conversation?.submit(
        {
          type: 'write',
          requestId: `pause.note:${note.since}`,
          entry: {
            kind: 'pause.note',
            data: note,
            model: [{ role: 'user', content, timestamp: note.until }],
          },
        },
        context,
      )
    }
  }
  await harness.commit(async (tx) => {
    const current = await tx.doc(State, ROOT_CONVERSATION_ID)
    current.paused = false
    delete current.since
    delete current.runs
    delete current.limit
    delete current.manual
  }, context)
  arm(host, await read(host))
  flag(host).paused = false
  harness.release()
  return state(host)
}

export default function pauseExtension(host: Host) {
  host.implement(PauseApi, { paused: () => flag(host).paused })
  let unsubscribe: (() => void) | undefined
  const close = async () => {
    unsubscribe?.()
    unsubscribe = undefined
    clearTimeout(timer(host).handle)
  }
  host.onClose(close)
  host.onRelease(close)
  // The server resumes scheduling only after every opener settled, so a paused host reopens with nothing started.
  host.onOpen(async () => {
    unsubscribe?.()
    // Before watching: scheduling starts only after the openers, so no model answer arrives in between.
    await serial(host, async () => {
      const doc = await read(host)
      flag(host).paused = doc.paused
      if (doc.paused) {
        host.harness().hold()
        arm(host, doc)
        // A crash between the pause and its card left none; its request ID makes this a no-op otherwise.
        await card(host, doc)
      }
      // Restore every paused conversation's hold before scheduling resumes, so a restart starts none of its work.
      const paused = await readPaused(host)
      for (const [key, entry] of Object.entries(paused.paused ?? {})) {
        host.harness().hold(Number(key) as ConversationId)
        for (const at of entry.tree) host.harness().hold(at as ConversationId)
      }
    })
    // Every model answer Pi records lands in a commit; the first rate-limited one pauses.
    unsubscribe = onCommit(host.harness(), (publication) => {
      // Pi commits a retried answer with its generation sleeping until the retry. The answer that spent the last retry
      // ends the run in the same commit instead: holding then continues nothing and only delays the failure's report.
      const retrying = new Set(
        publication.changes.flatMap((change) =>
          change.type === 'task' &&
          change.value.kind === 'pi.generation' &&
          change.value.state.status === 'sleeping'
            ? [change.value.conversationId]
            : [],
        ),
      )
      for (const change of publication.changes) {
        const message = change.type === 'entry' ? change.value.model?.[0] : undefined
        // A host already paused stays paused: requests in flight that hit the limit park the same way, and only the
        // first limit is recorded, into a pause the user started too.
        if (
          change.type !== 'entry' ||
          !retrying.has(change.value.conversationId) ||
          message?.role !== 'assistant' ||
          message.stopReason !== 'error' ||
          !rateLimited(message.errorMessage ?? '')
        )
          continue
        const limit: RateLimit = {
          provider: message.provider,
          model: message.model,
          error: message.errorMessage!,
          at: message.timestamp,
          conversationId: change.value.conversationId,
        }
        flag(host).paused = true
        host.harness().hold()
        serial(host, () => limited(host, limit)).catch((error: unknown) => {
          // A failed pause released its hold (limited); a failed card leaves the pause standing in the status line.
          console.error('pause: pausing for a rate limit failed:', error)
        })
      }
    })
  })
  return { name: 'pause' }
}

export const actions = {
  state: implementAction(StateAction, (_args, { host }) => state(host)),
  pause: implementAction(PauseAction, (_args, { host }) => serial(host, () => pause(host))),
  play: implementAction(PlayAction, (_args, { host }) => serial(host, () => play(host))),
  autoPlay: implementAction(AutoPlayAction, (args, { host }) =>
    serial(host, () => setAutoPlay(host, (args as { minutes?: unknown } | null)?.minutes)),
  ),
  stopAll: implementAction(StopAllAction, (args, { host }) => stopAll(host, args)),
  resume: implementAction(ConversationResumeAction, (args, { host }) =>
    resumeConversation(host, args),
  ),
}
/** Pause, Play, the autoplay setting and the conversation kill switch are the user's: no agent pauses or resumes them. */
export const userActions = ['pause', 'play', 'autoPlay', 'stopAll', 'resume']
