/** A branch's work: its own run, queued input, pending reporter, waking `notify` task and busy subagents. */
import { InboxDoc, LiveDoc } from '@earendil-works/pi-durable'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import { Subagents } from '@ultimate/ext/subagents/api.ts'

/** Every task state but `terminal`: queried by status, so finished tasks are never scanned. */
const LIVE = ['pending', 'running', 'waiting', 'sleeping', 'completing'] as const
/** Live tasks of `kind` in `conversationId` (any conversation when undefined). */
async function live(tx: Tx, kind: string, conversationId?: ConversationId) {
  const found = []
  for (const status of LIVE) {
    let cursor: Parameters<Tx['scanTasks']>[2]
    do {
      const page = await tx.scanTasks(
        { ...(conversationId === undefined ? {} : { conversationId }), kind, status },
        100,
        cursor,
      )
      found.push(...page.items)
      cursor = page.next
    } while (cursor !== undefined)
  }
  return found
}
/**
 * Whether `id` runs or has input queued, or one of its tasks will wake it: a subagent's report until its input is
 * admitted, or a waking `notify` on another conversation. Matched by kind, so messages needs neither extension.
 */
async function busy(tx: Tx, id: ConversationId) {
  if ((await tx.doc(LiveDoc, id)).run || (await tx.doc(InboxDoc, id)).items.length) return true
  if ((await live(tx, 'ultimate.subagent-reporter', id)).length) return true
  return (await live(tx, 'lineage.notify', id)).some(
    (task) => (task.input as { wake?: unknown }).wake !== false,
  )
}
/** Whether `id` or a descendant is busy. An open message alone is not work. */
export async function working(tx: Tx, id: ConversationId): Promise<boolean> {
  return (await busy(tx, id)) || (await children(tx, id))
}
async function children(tx: Tx, id: ConversationId): Promise<boolean> {
  for (const child of Object.values((await tx.doc(Subagents, id)).agents))
    if ((await busy(tx, child.conversationId)) || (await children(tx, child.conversationId)))
      return true
  return false
}
