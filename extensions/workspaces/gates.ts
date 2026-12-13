/**
 * Landing gates: the registry that extensions add gates to, the durable record of a branch's gate failures and override
 * attempts, the rules that admit an override, and the runner that gives each gate its deadline.
 */
import { defineDoc } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { LandingGate, LandingGateContext, LandingGateVerdict } from './api.ts'

/** A gate's outcome: the verdict the gate gave, or a technical error the runner found. */
export type GateResult = LandingGateVerdict | { result: 'error'; message: string }
/** What a gate gets: its context without the signal, which the runner owns. */
export type GateInput = Omit<LandingGateContext, 'signal'>
/** How many override attempts one tip admits; a normal submit does not reset the count. */
export const overrideAttempts = 3
/** Seconds a gate has to give its verdict before the lander moves on with a technical error. */
export type GateLimits = { deadline: number }
export const gateLimits: GateLimits = { deadline: 10 * 60 }

const duration = (seconds: number) =>
  seconds < 60 ? `${seconds} s` : `${+(seconds / 60).toFixed(1)} min`

/** The gate IDs and their gates, in registration order, in a host resource: a reload of this extension keeps them. */
export const gatesOf = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource('workspaces.landing-gates', () => new Map<string, LandingGate>())

/**
 * The registration point. Releasing the harness empties the list: on reacquire, each extension's `onOpen` registers
 * again.
 */
export function gatesService(host: Pick<ExtensionHost, 'resource' | 'onRelease'>) {
  const gates = gatesOf(host)
  host.onRelease(async () => gates.clear())
  return {
    registerGate(id: string, gate: LandingGate) {
      if (!id.trim()) throw new Error('Expected a landing gate id')
      if (gates.has(id)) throw new Error(`Landing gate ${id} is already registered`)
      gates.set(id, gate)
      // Only this gate: after a release cleared the list, its id may belong to a newer registration.
      return () => {
        if (gates.get(id) === gate) gates.delete(id)
      }
    },
  }
}

/**
 * Run `gate` with `input`: pass its verdict through, turn a throw into a technical error, and at `limits.deadline`
 * abort its signal and report an error instead of holding the lander longer. A canceled lander task (in `signal`)
 * throws, as every other step of a landing does.
 */
export async function runGate(
  gate: LandingGate,
  input: GateInput,
  signal?: AbortSignal,
  limits: GateLimits = gateLimits,
): Promise<GateResult> {
  signal?.throwIfAborted()
  const watchdog = new AbortController()
  const scoped = signal ? AbortSignal.any([watchdog.signal, signal]) : watchdog.signal
  const timeout = new Error(`Timed out after ${duration(limits.deadline)}`)
  let timer: ReturnType<typeof setTimeout> | undefined
  // Started before the gate, so the deadline also covers a gate that never answers.
  const deadline = new Promise<GateResult>((resolve) => {
    timer = setTimeout(() => {
      watchdog.abort(timeout)
      resolve({ result: 'error', message: timeout.message })
    }, limits.deadline * 1000)
  })
  // A canceled lander stops the landing even when the gate ignores the signal it was given.
  let onCancel: (() => void) | undefined
  const canceled = new Promise<never>((_resolve, reject) => {
    onCancel = () => reject(signal!.reason)
    signal?.addEventListener('abort', onCancel, { once: true })
  })
  const settled = (async (): Promise<GateResult> => {
    try {
      const verdict: LandingGateVerdict | undefined = await gate({ ...input, signal: scoped })
      if (verdict?.result === 'passed') return { result: 'passed' }
      if (verdict?.result === 'blocked' && typeof verdict.message === 'string')
        return { result: 'blocked', message: verdict.message }
      return { result: 'error', message: 'gave no verdict' }
    } catch (error) {
      signal?.throwIfAborted()
      return { result: 'error', message: error instanceof Error ? error.message : String(error) }
    }
  })()
  try {
    return await Promise.race([settled, deadline, canceled])
  } finally {
    clearTimeout(timer)
    if (onCancel) signal?.removeEventListener('abort', onCancel)
  }
}

/** Which repository, target, and tip a submission names. The document is scoped to the conversation. */
type GateRequest = { tip: string; source: string; target: string }
const tipKey = ({ source, target, tip }: GateRequest) => JSON.stringify([source, target, tip])

type GateRecordState = {
  normal?: GateRequest & { submission: string; failed: string[] }
  /** Attempts per tip, including tips that are no longer checked out. */
  attempts: Record<string, number>
}
/** The latest normal submit and override attempts, for this conversation. */
export const GateRecord = defineDoc<GateRecordState>({
  kind: 'workspaces.gates',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ attempts: {} }),
})
/** `value` as override reasons: at least one gate ID, each with a nonblank reason; throws otherwise. */
export function overrideReasons(value: unknown): Record<string, string> | undefined {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('override must map failed gate IDs to reasons')
  const given = Object.entries(value)
  if (!given.length) throw new Error('override must name at least one failed gate')
  for (const [id, reason] of given)
    if (typeof reason !== 'string' || !reason.trim())
      throw new Error(`The override reason of landing gate ${id} must be a nonblank string`)
  // The reasons as given, and as own properties: a gate ID such as `__proto__` sets no prototype.
  return Object.fromEntries(given)
}
export function recordSubmission(
  record: GateRecordState,
  request: GateRequest,
  submission: string,
  override: boolean,
) {
  if (!override) record.normal = { ...request, submission, failed: [] }
  else {
    const key = tipKey(request)
    record.attempts[key] = (record.attempts[key] ?? 0) + 1
  }
}

/** Record a gate failure only if this is still the latest normal submit. */
export function recordGateFailure(record: GateRecordState, submission: string, failed: string[]) {
  if (record.normal?.submission === submission) record.normal.failed = failed
}

export const attemptsLeft = (record: GateRecordState, request: GateRequest) =>
  overrideAttempts - (record.attempts[tipKey(request)] ?? 0)

/**
 * The hint after a submit that the gates blocked, with `left` override attempts for its tip: the fix comes first, and
 * the override only for a block that cannot be fixed before the landing.
 */
export const retryHint = (left: number) =>
  left > 0
    ? `Fix the cause of each block and submit again. Use \`override\` only for a block that cannot be fixed before the landing: give a reason for each failed gate ID you name. ${left} of ${overrideAttempts} override attempts left for this tip.`
    : 'No override attempt is left for this tip; fix the cause and submit normally.'
/**
 * Why an override submit may not go on from `record`, or undefined when it may: it needs a completed normal submit of
 * the same tip that failed at the gates, reasons only for the gates that failed it and are still registered, and an
 * attempt left.
 */
export function overrideRefusal(
  record: GateRecordState,
  request: GateRequest,
  reasons: Record<string, string>,
  registered: (id: string) => boolean,
): string | undefined {
  const normal = record.normal
  if (!normal?.failed.length || tipKey(normal) !== tipKey(request))
    return 'An override needs a completed normal submit of this tip that failed at its gates. Submit normally first.'
  for (const id of Object.keys(reasons))
    if (!normal.failed.includes(id))
      return `Landing gate ${id} did not fail for this tip; an override can name only ${normal.failed.join(', ')}.`
  for (const id of Object.keys(reasons))
    if (!registered(id))
      return `Landing gate ${id} is not registered any more; an override can name only a registered gate.`
  if (attemptsLeft(record, request) <= 0)
    return `This tip used its ${overrideAttempts} override attempts; fix the cause the gates named and submit without \`override\`.`
  return undefined
}
