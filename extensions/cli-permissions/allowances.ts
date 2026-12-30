/** The allowances document of `cli-permissions` and the in-memory copy its synchronous check reads. */
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { defineDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { matchesPattern } from './matching.ts'
import { AllowancesRef } from './refs.ts'
import type { Allowance, AllowancesDoc } from './refs.ts'

export type { Allowance, AllowancesDoc } from './refs.ts'

/** How long an allowance lasts: one hour. */
export const ALLOWANCE_DURATION_MS = 60 * 60 * 1000

/** The project-level document of active and expired allowances, on conversation 1. */
export const Allowances = defineDoc<AllowancesDoc>({
  kind: AllowancesRef.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ allowances: [] }),
})

/** What the check and the permission tool read and write for allowances. */
export type AllowanceStore = {
  /** The allowances in memory, as the synchronous check reads them. */
  list(): readonly Allowance[]
  /** Replace the in-memory list from the document. */
  load(allowances: readonly Allowance[]): void
  /** Add allowances from a permission answer and save the document. */
  add(added: readonly Allowance[]): Promise<void>
  /** Remove the 1-hour pattern allowance of `conversation` and `value` from memory and the document. */
  end(conversation: number, value: string): Promise<boolean>
  /**
   * Whether an allowance of `conversation` covers the command for `callId`: a pattern matches the normalized
   * `command`, and a once allowance matches the exact `display` command. A once use is recorded.
   */
  cover(conversation: number, command: string, display: string, callId: string): boolean
  /** Wait for pending document writes. */
  flush(): Promise<void>
}

type StoreHost = Pick<ExtensionHost, 'resource' | 'harness' | 'notice'>

/** The allowance store of one extension, shared across its reloads through a host resource. */
export function allowanceStore(host: StoreHost, now: () => number): AllowanceStore {
  const state = host.resource(
    // Stryker disable next-line StringLiteral: the resource key is private to this extension; any stable key behaves the same.
    'cli-permissions.allowances',
    () => ({ allowances: [] as Allowance[], chain: Promise.resolve() }),
  )
  /** Save the in-memory list to the document, one write after another. */
  const persist = () => {
    const snapshot = state.allowances.map((allowance) => ({ ...allowance }))
    state.chain = state.chain
      .then(async () => {
        await host.harness().commit(async (tx) => {
          const doc = await tx.doc(Allowances, ROOT_CONVERSATION_ID)
          doc.allowances = snapshot
        }, BACKGROUND_CONTEXT)
      })
      .catch((error: unknown) => {
        host.notice(`Could not save CLI permission allowances: ${String(error)}`)
      })
    return state.chain
  }
  return {
    list: () => state.allowances,
    load: (allowances) => {
      state.allowances = allowances.map((allowance) => ({ ...allowance }))
    },
    add: async (added) => {
      // Replace an allowance of the same kind and value: a replay of the answer adds it again, not twice.
      for (const allowance of added) {
        state.allowances = state.allowances.filter(
          (existing) =>
            existing.conversation !== allowance.conversation ||
            existing.kind !== allowance.kind ||
            existing.value !== allowance.value,
        )
        state.allowances.push({ ...allowance })
      }
      await persist()
    },
    end: async (conversation, value) => {
      const before = state.allowances.length
      state.allowances = state.allowances.filter(
        (allowance) =>
          !(
            allowance.kind === 'pattern' &&
            allowance.conversation === conversation &&
            allowance.value === value
          ),
      )
      if (state.allowances.length === before) return false
      await persist()
      return true
    },
    cover: (conversation, command, display, callId) => {
      const current = now()
      const active = (allowance: Allowance) =>
        allowance.conversation === conversation && current < allowance.endsAt
      if (
        state.allowances.some(
          (allowance) =>
            active(allowance) &&
            allowance.kind === 'pattern' &&
            matchesPattern(allowance.value, command),
        )
      )
        return true
      for (const allowance of state.allowances) {
        if (!active(allowance) || allowance.kind !== 'once' || allowance.value !== display) continue
        if (allowance.usedBy === callId) return true
        if (allowance.usedBy !== undefined) continue
        allowance.usedBy = callId
        // Memory already holds the use; the document write follows the synchronous check and reports its failure.
        // oxlint-disable-next-line typescript/no-floating-promises -- persist() catches its write failure and reports it.
        persist()
        return true
      }
      return false
    },
    flush: () => state.chain,
  }
}
