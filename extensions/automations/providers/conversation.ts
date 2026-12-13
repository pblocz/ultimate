/** The conversation action: one new conversation per fire, with a prompt submitted to it. */
import { AssistantEntry, defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { AgentDoc } from '@earendil-works/pi-durable'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { discoverAgents, hostDefault } from '@ultimate/lib/agents.ts'
import { Automations } from '../ledger.ts'
import type { ActionProvider, Run, RunPatch } from '../types.ts'
import { RunLabel, text as textOf } from '../types.ts'

/** The task kind of one fire of a conversation action: it owns the conversation this fire made. */
export const CONVERSATION_TASK = 'ultimate.automation-conversation'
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

/** Settle one run in `tx`; a run no longer kept changes nothing. */
function settle(
  state: { automations: Record<string, { runs: Run[] }> },
  id: string,
  runId: string,
  patch: RunPatch,
) {
  const run = state.automations[id]?.runs.find((item) => item.id === runId)
  if (!run) return
  Object.assign(run, patch)
  if (run.outcome !== 'running') run.finishedAt = Date.now()
}

/** The definition a run starts with, or undefined for a copy of the root agent. */
export async function profileOf(host: ExtensionHost, name: unknown) {
  if (typeof name !== 'string' || !name.trim()) return undefined
  const found = (await discoverAgents(host, host.modelRuntime)).definitions.find(
    (definition) => definition.name === name,
  )
  if (!found) throw new Error(`Unknown agent: ${name}`)
  return found
}

export function conversationAction(host: ExtensionHost) {
  const RunTask = defineTask<
    {
      automationId: string
      runId: string
      name: string
      agent?: string
      prompt: string
      firedAt: number
      text: string
    },
    { phase: 'create' } | { phase: 'deliver'; conversationId: ConversationId },
    null
  >({
    name: CONVERSATION_TASK,
    version: 1,
    initial: () => ({ phase: 'create' }),
    phases: {
      create: async (task, runtime, context) => {
        try {
          const input = task.input
          // The root's agent for its tools, on the default model and thinking level: the root's stored model may have
          // lost its login.
          const parent = { ...(await runtime.agent(context)), ...(await hostDefault(host)) }
          const profile = await profileOf(host, input.agent)
          await runtime.commit(async (tx) => {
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
              cwd: (await tx.doc(AgentDoc, runtime.conversationId)).cwd ?? host.projectRoot,
            })
            const run = (await tx.doc(Automations)).automations[input.automationId]?.runs.find(
              (item) => item.id === input.runId,
            )
            if (run) run.conversationId = child.id
            return { status: 'running', checkpoint: { phase: 'deliver', conversationId: child.id } }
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
      deliver: async (task, runtime, context) => {
        const input = task.input
        try {
          const child = (await runtime.conversation(task.state.checkpoint.conversationId, context))!
          const result = await (
            await child.submit(
              {
                type: 'input',
                content: input.prompt + (input.text ? `\n\nFired: ${input.text}` : ''),
                requestId: `automation-fire:${task.id}`,
              },
              context,
            )
          ).wait(context)
          await runtime.commit(async (tx) => {
            const entry =
              result.status === 'done' && result.type === 'input'
                ? await tx.entry(AssistantEntry, result.answer)
                : undefined
            const answer = entry?.model?.[0]
            const text =
              answer?.role === 'assistant'
                ? answer.content
                    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
                    .join('')
                : result.status === 'unanswered'
                  ? typeof result.detail === 'string'
                    ? result.detail
                    : `Ended without an answer (${result.reason})`
                  : undefined
            settle(
              await tx.doc(Automations),
              input.automationId,
              input.runId,
              result.status === 'done'
                ? { outcome: 'done', ...(text ? { output: firstLine(text) } : {}) }
                : {
                    outcome:
                      result.status === 'unanswered' && result.reason === 'aborted'
                        ? 'failed'
                        : 'failed',
                    reason: text ? firstLine(text) : 'Ended without an answer',
                  },
            )
            return terminal
          }, context)
        } catch (error) {
          if (runtime.signal.aborted) throw error
          await runtime.commit(async (tx) => {
            settle(await tx.doc(Automations), input.automationId, input.runId, {
              outcome: 'failed',
              reason: String(error),
            })
            return terminal
          }, context)
        }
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
    label: 'Start a conversation',
    help: 'One new conversation per fire. A fire during its own previous run is recorded as skipped.',
    fields: [
      {
        name: 'prompt',
        label: 'Prompt',
        control: 'textarea',
        required: true,
        placeholder: 'What should the new conversation do?',
      },
      {
        name: 'agent',
        label: 'Agent',
        control: 'text',
        placeholder: 'a definition name; empty copies the main agent',
      },
    ],
    check(args) {
      if (typeof args.prompt !== 'string' || !args.prompt.trim())
        throw new Error('A prompt is required')
      const agent = typeof args.agent === 'string' ? args.agent.trim() : ''
      return { prompt: args.prompt.trim(), ...(agent ? { agent } : {}) }
    },
    describe: () => 'starts a conversation',
    async fire({ tx, automation, run, text }) {
      if (automation.runs.some((item) => item.id !== run.id && item.outcome === 'running'))
        return { outcome: 'skipped', reason: 'the previous run is still going' }
      await tx.createTask(
        RunTask,
        {
          automationId: automation.id,
          runId: run.id,
          name: automation.name,
          ...(typeof automation.action.agent === 'string'
            ? { agent: automation.action.agent }
            : {}),
          prompt: textOf(automation.action.prompt),
          firedAt: run.firedAt,
          text,
        },
        owner,
      )
      return { outcome: 'running' }
    },
    // Pause and delete leave this run alone: it is a conversation, not a command of ours.
  }
  return { provider, RunTask }
}

function firstLine(answer: string) {
  return answer.trim().split('\n')[0].slice(0, 200)
}
