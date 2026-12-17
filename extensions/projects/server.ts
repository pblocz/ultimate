/** Projects: the Ultimate instances running on this machine, with their live state, and the rail's shared pin. */
import { join } from 'node:path'
import { defineExtension } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readJson, updateJson } from '@ultimate/lib/json-file.ts'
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
  return ((await response.json()) as { result?: unknown }).result
}

/**
 * A stopped, slow or older instance, or Status off here: the row shows without live state, still with its link, and
 * the next poll asks again.
 */
const unanswered = () => undefined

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
  return Promise.all(
    running.map(async (project) => ({
      ...project,
      ...liveState(
        await (
          project.current
            ? host.invoke('status', 'status', {}, signal)
            : remoteStatus(project.url, signal, options)
        ).catch(unanswered),
      ),
    })),
  )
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
