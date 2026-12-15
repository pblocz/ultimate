/**
 * Project memory: the memories kept in conversation 1, their batch write, the update each landing distils and the
 * brief @ultimate's compaction summary ends with. `lineage` and `workspaces` want this service, so disabling memory
 * leaves them working.
 */
import type { Context } from '@earendil-works/chord/context'
import type { Tx } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { MemoryItem } from './refs.ts'

/** One landing to distill the project memory from: the key of its one update, and what the distiller reads. */
export type LandingMemory = {
  /** The landing's id in the lander's queue: a second update for it is no second update. */
  submission: string
  /** The submitting conversation and the entry it submitted at, which the memory records as its source. */
  from: number
  at: number
  /** The landing note's text, which the distiller reads in place of the abstract it lost. */
  note: string
}

export type MemoryService = {
  /** Apply memory `ops` to the project memory in one atomic batch, written at `now`; returns what changed. */
  remember: (ops: readonly unknown[], ctx: Context, now?: number) => Promise<string>
  /** The project's memories, kept in conversation 1. */
  memoriesOf: (ctx: Context) => Promise<Record<string, MemoryItem>>
  /**
   * Distill the project memory from landing `input` inside the caller's transaction `tx`: one background task that
   * picks the summary model, created once per `submission` however many calls name it.
   */
  landingMemory: (input: LandingMemory, tx: Tx) => Promise<void>
  /**
   * Inside `tx`, before its first table write: the model text @ultimate's compaction summary ends with, or undefined
   * while the project has no memories.
   */
  brief: (tx: Tx) => Promise<{ text: string } | undefined>
}

/** The project memory, its landing distillation and the brief for @ultimate's compaction summary. `want` it: it is optional. */
export const MemoryApi = defineApi<MemoryService>()('memory')
