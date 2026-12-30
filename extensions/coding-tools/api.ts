/** Coding tools: Pi's file and shell tools, their transcript renderers, and optional shell instrumentation. */
import type { Context } from '@earendil-works/chord/context'
import type { ConversationId, ToolExecutionApi } from '@earendil-works/pi-durable'
import type { BashExecution } from '@earendil-works/pi-durable/tools'
import { defineApi } from '@ultimate/shared/extension-api.ts'

export { Committed } from './refs.ts'

/** An optional provider can check and observe a Bash call. */
export type BashInstrumentationService = {
  /** Name a change that makes the command unsuitable for an interruptible wait, if any. */
  unsafeCommand(command: string): string | undefined
  /** Prepare and finish the same call even if the provider reloads. */
  start(api: ToolExecutionApi): {
    prepare(execution: BashExecution): void | Promise<void>
    finish(context: Context): Promise<void>
  }
}

/** The optional point for Bash execution policy and call-local observation. */
export const BashInstrumentation = defineApi<BashInstrumentationService>()('coding-tools.bash')

/** The conversation and the call that made a Bash call, named as in `ToolExecutionApi`. */
export type BashCallIds = {
  /** The conversation that made the call. */
  conversationId: ConversationId
  /** The id of the tool call. */
  callId: string
}

/** One simple command of a Bash call, as the tool receives it. */
export type BashGuardCall = {
  tool: 'bash'
  /** The command as written. */
  command: string
  /** The words of each simple command, in order; an operator ends a simple command. */
  commands: readonly (readonly string[])[]
  /** The conversation that made the call. */
  conversationId: ConversationId
  /** The id of the tool call. */
  callId: string
}

/** A read call, for a guard that checks its path. */
export type ReadGuardCall = {
  tool: 'read'
  /** The path as given to `read`. */
  path: string
  /** The call's working folder, which resolves a relative path. */
  cwd: string
}

/** A call that the guards check before it starts. */
export type GuardCall = BashGuardCall | ReadGuardCall

/** A named check that may refuse a call: it returns a refusal message, or `undefined` to allow the call. */
export type GuardCheck = (call: GuardCall) => string | undefined

/** The registry of checks that run before a `bash`, `process run` or `read` call starts. */
export type GuardsService = {
  /**
   * Register `check` under `name`. Call it in `host.onOpen` and call the returned function in `host.onClose`, so a
   * reload registers its new code. A duplicate or blank `name` throws.
   */
  register(name: string, check: GuardCheck): () => void
  /** The first check's refusal message for a Bash `command` called by `ids`, or `undefined` when every check allows it. A check that throws is logged and does not block the command. */
  refuseBash(command: string, ids: BashCallIds): string | undefined
  /** The first check's refusal message for a read of `path` in `cwd`, or `undefined` when every check allows it. A check that throws is logged and does not block the read. */
  refuseRead(path: string, cwd: string): string | undefined
}

/** The guard registry that `bash`, `process run` and `read` consult before a call runs; `need` it to register a check. */
export const ToolGuards = defineApi<GuardsService>()('coding-tools.guards')

export const tier = 'core'
