/** The codemode action: one new conversation per fire, where the action's script runs as the conversation's one tool call. */
import type { AssistantMessage, ToolResultMessage, Usage } from '@earendil-works/pi-ai'
import {
  AgentDoc,
  AssistantEntry,
  defineTask,
  ROOT_CONVERSATION_ID,
  ToolResultEntry,
  ToolTask,
} from '@earendil-works/pi-durable'
import type {
  EntryId,
  TaskId,
  TaskOutcome,
  ToolDiagnostic,
  ToolTaskResult,
  TypedEntry,
} from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { hostDefault } from '@ultimate/lib/agents.ts'
import { Automations } from '../ledger.ts'
import type { ActionProvider, RunPatch } from '../types.ts'
import { RunLabel, text as textOf } from '../types.ts'
import { firstLine, profileOf, settle } from './run.ts'

/** The task kind of one fire of a codemode action: it owns the conversation this fire made. */
export const CODEMODE_TASK = 'ultimate.automation-codemode'
const owner = {
  ownership: { kind: 'conversation' as const },
  conversationId: ROOT_CONVERSATION_ID,
  background: true,
}
const terminal = {
  status: 'terminal' as const,
  outcome: { status: 'completed' as const, result: null },
}
const aborted = { status: 'terminal' as const, outcome: { status: 'aborted' as const } }
const emptyUsage: Usage = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
}

type ResultEntry = TypedEntry<{ diagnostics: ToolDiagnostic[] }>

/** The text blocks of a tool result, each on its own line. */
function outputText(blocks: ToolResultMessage['content']) {
  let text = ''
  for (const block of blocks) {
    if (block.type === 'text') text += `${block.text}\n`
  }
  return text
}

/**
 * What a codemode tool result records on its run: `done` with the first line of the script's output or returned value,
 * or `failed` with its error. The script's full output stays in the tool result entry.
 */
function patchOf(message: ToolResultMessage, entry: ResultEntry): RunPatch {
  if (message.isError) {
    const details = message.details as { error?: unknown } | undefined
    const error = typeof details?.error === 'string' ? details.error : undefined
    const diagnostic = entry.data.diagnostics[0]?.message
    return { outcome: 'failed', reason: firstLine(error ?? diagnostic) }
  }
  // The codemode tool writes the header, then the printed output blocks, then the returned value as its last block.
  const details = message.details as { value?: unknown }
  const blocks = message.content.slice(1)
  const value = details.value
  const printed = outputText(value === undefined ? blocks : blocks.slice(0, -1))
  const returned =
    value === undefined
      ? ''
      : firstLine(typeof value === 'string' ? value : JSON.stringify(value))
  const output = firstLine(printed) || returned
  return { outcome: 'done', ...(output ? { output } : {}) }
}

export function codemodeAction(host: ExtensionHost) {
  const RunTask = defineTask<
    {
      automationId: string
      runId: string
      name: string
      agent: string
      script: string
      firedAt: number
    },
    { phase: 'create' } | { phase: 'settle'; toolTaskId: TaskId },
    null
  >({
    name: CODEMODE_TASK,
    version: 1,
    initial: () => ({ phase: 'create' }),
    phases: {
      create: async (task, runtime, context) => {
        try {
          const input = task.input
          const parent = { ...(await runtime.agent(context)), ...(await hostDefault(host)) }
          const profile = await profileOf(host, input.agent)
          await runtime.commit(async (tx) => {
            const cwd = (await tx.doc(AgentDoc, runtime.conversationId)).cwd ?? host.projectRoot
            const state = await tx.doc(Automations)
            const child = await host.need(SubagentsApi).createChild(tx, {
              owner: { kind: 'task', taskId: task.id },
              definition: profile,
              parentAgent: parent,
              modelRuntime: host.modelRuntime,
              metadata: host.metadata,
              label: RunLabel,
              title: `${input.name} · ${new Date(input.firedAt).toLocaleString()}`,
              excludeTools:
                profile && !profile.tools?.includes('subagent')
                  ? ['automation', 'subagent']
                  : ['automation'],
              excludeExtensions: ['automations'],
              grantTools: ['codemode'],
              cwd,
            })
            const run = state.automations[input.automationId].runs.find(
              (item) => item.id === input.runId,
            )!
            run.conversationId = child.id
            const callId = `automation-codemode:${task.id}`
            const message: AssistantMessage = {
              role: 'assistant',
              content: [
                {
                  type: 'toolCall',
                  id: callId,
                  name: 'codemode',
                  arguments: { code: input.script },
                },
              ],
              api: 'automation',
              provider: 'automation',
              model: 'codemode',
              usage: emptyUsage,
              stopReason: 'toolUse',
              timestamp: runtime.now(),
            }
            const entry = await tx.appendEntry(AssistantEntry, child.id, { model: [message] })
            // Pi upstream: @earendil-works/pi-durable@1.9.0 src/harness/tool.ts — a ToolTask with a code-written assistant entry (kind "model") runs a tool call without a model turn. Drop when Pi Durable exposes a way to run a tool call in a conversation without a model turn.
            const toolTaskId = await tx.createTask(
              ToolTask,
              { kind: 'model', assistant: entry.id, callId },
              { ownership: owner.ownership, conversationId: child.id },
            )
            return {
              status: 'waiting',
              checkpoint: { phase: 'settle', toolTaskId },
              on: [toolTaskId],
              policy: 'allSettled',
            }
          }, context)
        } catch (error) {
          if (runtime.signal.aborted) throw error
          await runtime.commit(async (tx) => {
            settle(await tx.doc(Automations), task.input.automationId, task.input.runId, {
              outcome: 'failed',
              reason: String(error),
            })
            return terminal
          }, context)
        }
      },
      settle: async (task, runtime, context) => {
        const [outcome] = await runtime.outcomes([task.state.checkpoint.toolTaskId], context)
        const result = (outcome as TaskOutcome<ToolTaskResult>).result as {
          kind: 'model'
          entryId: EntryId
        }
        await runtime.commit(async (tx) => {
          const entry = (await tx.entry(ToolResultEntry, result.entryId))!
          const message = entry.model![0] as ToolResultMessage
          settle(
            await tx.doc(Automations),
            task.input.automationId,
            task.input.runId,
            patchOf(message, entry),
          )
          return terminal
        }, context)
      },
    },
    abort: (task, runtime, context) =>
      runtime.commit(async (tx) => {
        settle(await tx.doc(Automations), task.input.automationId, task.input.runId, {
          outcome: 'failed',
          reason: 'stopped',
        })
        return aborted
      }, context),
  })
  const provider: ActionProvider = {
    label: 'Run a codemode script',
    help: 'One new conversation per fire. The script runs with the tools of the chosen agent, and no model turn. A fire during its own previous run is recorded as skipped.',
    fields: [
      {
        name: 'script',
        label: 'Script',
        control: 'textarea',
        required: true,
        placeholder: 'The JavaScript function body to run',
      },
      {
        name: 'agent',
        label: 'Agent',
        control: 'text',
        placeholder: 'a definition name; empty copies the main agent',
      },
    ],
    check(args) {
      if (typeof args.script !== 'string' || !args.script.trim())
        throw new Error('A script is required')
      const agent = typeof args.agent === 'string' ? args.agent.trim() : ''
      return { script: args.script, ...(agent ? { agent } : {}) }
    },
    describe: () => 'runs a codemode script',
    async fire({ tx, automation, run }) {
      if (automation.runs.some((item) => item.id !== run.id && item.outcome === 'running'))
        return { outcome: 'skipped', reason: 'the previous run is still going' }
      await tx.createTask(
        RunTask,
        {
          automationId: automation.id,
          runId: run.id,
          name: automation.name,
          agent: textOf(automation.action.agent),
          script: textOf(automation.action.script),
          firedAt: run.firedAt,
        },
        owner,
      )
      return { outcome: 'running' }
    },
  }
  return { provider, RunTask }
}
