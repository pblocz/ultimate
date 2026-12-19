/** Projects: this machine's Ultimate instances and configured remote projects, with their live state, and the rail's shared pin. */
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { defineExtension } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readJson, updateJson } from '@ultimate/lib/json-file.ts'
import { readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ListAction, PinAction } from './refs.ts'
import type { RunningProject } from './refs.ts'

/** How long another instance's `status` may take before its row is listed without live state. */
const STATUS_TIMEOUT_MS = 1_500

type LiveState = Pick<RunningProject, 'busy' | 'waiting'>
/** What `list` reads with: the fetch for other instances and the time limit of each read; tests pass fakes. */
export type ListOptions = { fetch?: typeof fetch; timeout?: () => AbortSignal }

const count = (value: unknown) =>
  Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : undefined

/** `busy` and `waiting` from a `status` answer (`extensions/status/refs.ts`); none when it lacks `busy`. */
function liveState(answer: unknown): LiveState {
  const status = (answer ?? {}) as { busy?: unknown; questions?: { count?: unknown } }
  const busy = count(status.busy)
  if (busy === undefined) return {}
  // An undefined `waiting` leaves the answer's JSON, as a missing count should.
  return { busy, waiting: count(status.questions?.count) }
}

/**
 * Another instance's `status` answer, over loopback. Its action route answers only a browser request, so the call
 * names that instance's own origin (`docs/extensions/actions.md`). A refusal or a failure answers `{ error }`, which
 * holds no `result`.
 */
async function remoteStatus(url: string, signal: AbortSignal, options: Required<ListOptions>) {
  const origin = new URL(url).origin
  const response = await options.fetch(`${origin}/api/extensions/status/actions/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ args: {} }),
    signal: AbortSignal.any([signal, options.timeout()]),
  })
  // A refusal or another HTTP error is not a status answer, even when its body carries a result.
  if (!response.ok) return undefined
  return ((await response.json()) as { result?: unknown }).result
}

/**
 * A stopped, slow or older instance, or Status off here: the row shows without live state, still with its link, and
 * the next poll asks again.
 */
const unanswered = () => undefined

type RemoteEntry = { name: string; origin: string }

/** An `http:` or `https:` URL from `remoteProjects`, or undefined for another value. */
function remoteUrl(value: unknown) {
  if (typeof value !== 'string') return undefined
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return undefined
  }
  return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined
}

/**
 * The configured remote projects from the user setting `remoteProjects`, a flat object from project name to URL.
 * Only user settings are read: a repository must not choose network destinations. A missing or unreadable settings
 * file and a value that is not an object count as unset. An invalid entry is skipped and reports one notice naming
 * its value, once while the server runs; valid entries remain.
 */
async function remoteEntries(host: ExtensionHost): Promise<RemoteEntry[]> {
  const settings = await readSettings(userSettingsPath(host.userHome)).catch(
    (): JsonObject => ({}),
  )
  const raw = settings.remoteProjects
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
  const reported = host.resource('projects.remoteProjects', () => new Set<string>())
  const report = (name: string, value: unknown) => {
    const message = `Invalid remoteProjects entry ${JSON.stringify(name)}: ${JSON.stringify(value)} in user settings; ignoring it`
    if (reported.has(message)) return
    reported.add(message)
    host.notice(message)
  }
  const entries: RemoteEntry[] = []
  for (const [name, value] of Object.entries(raw)) {
    const url = remoteUrl(value)
    if (!name.trim() || !url) {
      report(name, value)
      continue
    }
    entries.push({ name, origin: url.origin })
  }
  return entries
}

export async function list(
  host: ExtensionHost,
  signal: AbortSignal,
  {
    fetch: fetcher = fetch,
    timeout = () => AbortSignal.timeout(STATUS_TIMEOUT_MS),
  }: ListOptions = {},
): Promise<RunningProject[]> {
  const options = { fetch: fetcher, timeout }
  const running = (await host.projects()).flatMap(({ name, current, running: lock }) => {
    const url = current ? host.system().process.url : lock?.url
    return url ? [{ name, url, current }] : []
  })
  // Running local projects claim their origins first, then each remote entry claims its own in setting order.
  const origins = new Set(running.map((project) => new URL(project.url).origin))
  const remote: RemoteEntry[] = []
  for (const entry of await remoteEntries(host)) {
    if (origins.has(entry.origin)) continue
    origins.add(entry.origin)
    remote.push(entry)
  }
  const local = running.map(async (project): Promise<RunningProject> => ({
    ...project,
    ...liveState(
      await (
        project.current
          ? host.invoke('status', 'status', {}, signal)
          : remoteStatus(project.url, signal, options)
      ).catch(unanswered),
    ),
  }))
  const configured = remote.map(async ({ name, origin }): Promise<RunningProject> => {
    const state = liveState(await remoteStatus(origin, signal, options).catch(unanswered))
    return state.busy === undefined
      ? { name, url: origin, current: false, remote: true, offline: true }
      : { name, url: origin, current: false, remote: true, ...state }
  })
  return Promise.all([...local, ...configured])
}

const pinPath = (host: ExtensionHost) => join(host.userHome, '.ultimate', 'projects-rail.json')
const readPin = async (path: string) => {
  const value = await readJson<{ pinned?: unknown }>(path, {})
  return { pinned: value.pinned === true }
}

export default function projectsExtension() {
  return defineExtension({ name: 'projects' })
}

/** The rail polls both: the trace counts their repeats instead of writing each. */
export const pollActions = ['list', 'pin']

export const actions = {
  list: implementAction(ListAction, (_args, { host, signal }) => list(host, signal)),
  pin: implementAction(PinAction, async (args, { host }) => {
    // Any other JSON value has no `pinned` either: only null needs the guard.
    const pinned = (args as { pinned?: unknown } | null)?.pinned
    if (pinned !== undefined && typeof pinned !== 'boolean')
      throw new Error('pinned must be a boolean')
    const path = pinPath(host)
    if (pinned !== undefined)
      await updateJson(path, readPin, (value) => {
        value.pinned = pinned
      })
    return readPin(path)
  }),
}
