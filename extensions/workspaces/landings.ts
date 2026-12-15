/**
 * The project's landing history: the note each landing leaves in conversation 1, the event that says it arrived, the
 * landings a sidebar reads with their DiffsHub compare links, and the project memory each landing updates.
 */
import { defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { Context } from '@earendil-works/chord/context'
import type { ConversationId, Cursor, EntryRecord, Tx } from '@earendil-works/pi-durable'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import type { LineageService } from '@ultimate/ext/lineage/api.ts'
import { MemoryApi } from '@ultimate/ext/memory/api.ts'
import { compareUrl } from '@ultimate/lib/compare.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { githubRepo } from 'ultimate-project-git-support/github'
import { LandingNoted } from './refs.ts'
import type { LandedData } from './refs.ts'
import type { Landing } from './types.ts'

/** What `leaveNote` of `LineageApi` takes as a note's source. */
type NoteSource = NonNullable<Parameters<LineageService['leaveNote']>[2]>

/** The note a landing leaves in its submitter's tree root: what landed, how it diverged, and the card's data. */
export function landingNote(landing: LandedData) {
  const more = landing.commitCount - landing.commits.length
  const text = [
    // The submit-time summary is often stale and the tally carries the abstract: the card shows it, the model does not.
    `Landed ${landing.sha.slice(0, 7)} on ${landing.target}${landing.repository ? ` in ${landing.repository.folder}` : ''} from #${landing.conversationId}/${landing.at} ${landing.title}${landing.feature ? ` (${landing.feature})` : ''}:`,
    `Diverged: ${landing.divergence}`,
    ...landing.commits.map((commit) => commit.subject),
    ...(more ? [`and ${more} more`] : []),
    `Changed: ${landing.paths.join(', ')}`,
  ].join('\n')
  const data = {
    at: landing.at,
    divergence: landing.divergence,
    sha: landing.sha,
    base: landing.base,
    target: landing.target,
    commits: landing.commits,
    paths: landing.paths,
    title: landing.title,
    more,
    lander: landing.lander,
    ...(landing.summary ? { summary: landing.summary } : {}),
    ...(landing.feature ? { feature: landing.feature } : {}),
    ...(landing.pushed ? { pushed: landing.pushed } : {}),
    ...(landing.landedAt ? { landedAt: landing.landedAt } : {}),
    ...(landing.repository ? { repository: landing.repository } : {}),
  }
  return { text, data }
}

/** A landing note's repository: the folder and GitHub name of another repository than the project's. */
const isRepository = (value: unknown): value is { folder: string; github: string | null } =>
  !!value &&
  typeof value === 'object' &&
  typeof (value as { folder?: unknown }).folder === 'string' &&
  ['string', 'object'].includes(typeof (value as { github?: unknown }).github)

/** The landing `entry` of conversation 1 is, read from its note; undefined for any other entry. */
export function landingOf(entry: EntryRecord): Landing | undefined {
  if (entry.kind !== 'lineage.note') return undefined
  const data = (entry.data ?? {}) as {
    source?: unknown
    from?: unknown
    sha?: unknown
    base?: unknown
    commits?: unknown
    more?: unknown
    feature?: unknown
    title?: unknown
    lander?: unknown
    repository?: unknown
  }
  if (data.source !== 'lander' || typeof data.sha !== 'string') return undefined
  const at = entry.model?.[0]?.timestamp
  const from = typeof data.from === 'number' ? data.from : undefined
  const listed = Array.isArray(data.commits) ? data.commits.length : 0
  return {
    type: 'landed',
    entry: entry.id,
    ...(at === undefined ? {} : { at }),
    sha: data.sha,
    ...(typeof data.base === 'string' ? { base: data.base } : {}),
    commits: listed + (typeof data.more === 'number' ? data.more : 0),
    ...(isRepository(data.repository) ? { repository: data.repository } : {}),
    ...(typeof data.feature === 'string' && data.feature ? { feature: data.feature } : {}),
    ...(typeof data.title === 'string' && data.title ? { title: data.title } : {}),
    ...(typeof data.lander === 'number' ? { lander: data.lander } : {}),
    ...(from === undefined ? {} : { from }),
  }
}

/** Inside `tx`, before its first table write: the project's newest landings, and the sha of the one before them. */
export async function latestLandings(tx: Tx, limit: number) {
  const landings: Landing[] = []
  // The landing before the oldest listed one: the base of a landing from before notes recorded it.
  let older: string | undefined
  let cursor: Cursor | undefined
  scan: do {
    const page = await tx.scanEntries({ conversationId: ROOT_CONVERSATION_ID }, 100, cursor)
    for (const entry of page.items) {
      const landing = landingOf(entry)
      if (!landing) continue
      if (landings.length === limit) {
        older = landing.sha
        break scan
      }
      landings.push(landing)
      // Each listed landing records its own base: none of them needs the one before it.
      if (landings.length === limit && landings.every((one) => one.base !== undefined)) break scan
    }
    cursor = page.next
  } while (cursor)
  return { landings, older }
}

/**
 * Each landing's DiffsHub compare URL, `base...sha`, when its repository is on GitHub: the project's `origin`, or the
 * repository a landing in another one recorded. A landing from before notes recorded their base takes the landing before
 * it, which is where the lander's serial queue left the target.
 */
export function compareLinks(
  remote: string | undefined,
  landings: Landing[],
  older: string | undefined,
): Landing[] {
  return landings.map((landing, index) => {
    const repo = landing.repository ? landing.repository.github : remote
    const base = landing.base ?? landings[index + 1]?.sha ?? older
    return repo && base ? { ...landing, compare: compareUrl(repo, base, landing.sha) } : landing
  })
}

/** `compareLinks` for the project's own `github.com/<owner>/<repo>`, if it has one. */
export async function withCompare(
  projectRoot: string,
  landings: Landing[],
  older: string | undefined,
): Promise<Landing[]> {
  if (!landings.length) return landings
  return compareLinks(await githubRepo(projectRoot), landings, older)
}

/**
 * The landing notes of the project: each landing of another conversation than conversation 1 leaves one note there
 * while lineage is enabled and updates the project memory once whenever memory is enabled, and the note's arrival
 * emits `workspaces.landing-noted`.
 */
export function landingNotes(host: ExtensionHost) {
  // Resolved at each use: an optional provider that is gone by then must leave its part out, not stop the reactor.
  const lineage = () => host.want(LineageApi)
  const memory = () => host.want(MemoryApi)
  const done = { status: 'terminal', outcome: { status: 'completed', result: null } } as const
  /**
   * Delivers a landing note to the project's keeper, which may be running a turn; its request id writes it once.
   */
  const LandingNote = defineTask<
    { to: ConversationId; text: string; source: NoteSource; submission: string },
    { phase: 'deliver' },
    null
  >({
    name: 'workspaces.landing-note',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async (task, runtime, ctx) => {
        const { to, text, source, submission } = task.input
        const wrote = await lineage()?.leaveNote(to, text, source)
        // Without lineage there is no note, so nothing arrived either.
        if (wrote === undefined) return runtime.commit(() => done, ctx)
        await runtime.commit(async (tx) => {
          // The note is there: a sidebar reading the project's landings reads them again.
          await host.emit(tx, LandingNoted, { submission })
          return done
        }, ctx)
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  /**
   * Inside `tx`: the note of landing `landing` while lineage is enabled and its memory update while memory is enabled,
   * unless it landed in conversation 1 itself, which already holds it. Both are tasks, so each survives the reload
   * that would drop a submission made here.
   */
  async function note(tx: Tx, landing: LandedData) {
    const from = landing.conversationId
    if (from === ROOT_CONVERSATION_ID) return
    const { text, data } = landingNote(landing)
    // Nothing writes the note nor reads it while lineage is off: a landing of that time stays unnoted for good.
    if (lineage()) {
      const source = {
        from,
        source: 'lander' as const,
        requestId: `lander-root:${landing.submission}`,
        data,
      }
      await tx.createTask(
        LandingNote,
        { to: ROOT_CONVERSATION_ID, text, source, submission: landing.submission },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      )
    }
    await memory()?.landingMemory(
      { submission: landing.submission, from, at: landing.at, note: text },
      tx,
    )
  }
  return { LandingNote, note }
}

/** The `landings` action of `workspaces`, in front of `latestLandings` and `withCompare`. */
export async function readLandings(
  host: ExtensionHost,
  requested: unknown,
  ctx: Context,
): Promise<Landing[]> {
  const limit =
    typeof requested === 'number' && Number.isSafeInteger(requested)
      ? Math.min(Math.max(requested, 1), 20)
      : 3
  const scanned = await host.harness().commit((tx) => latestLandings(tx, limit), ctx)
  return withCompare(host.projectRoot, scanned.landings, scanned.older)
}
