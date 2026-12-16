/**
 * Project memory: the `memory` and `remember` tools, the user's `forget` action, the landing distillation, the brief
 * for @ultimate's compaction summary and recall. The memory stays on conversation 1 under the names lineage kept, so
 * existing projects and transcripts keep working.
 */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { obj, arr, opt, str } from '@earendil-works/pi-schema'
import {
  defineExtension,
  defineTool,
  ROOT_CONVERSATION_ID,
  wrapTool,
} from '@earendil-works/pi-durable'
import type { ToolRegistration } from '@earendil-works/pi-durable'
import { strEnum } from '@ultimate/lib/schema.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ClassifyApi } from '@ultimate/ext/classify/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { CompactionBrief } from '@ultimate/ext/conversations/api.ts'
import type { AgentMessageTool } from '@ultimate/ext/messages/tools.ts'
import { MemoryApi } from './api.ts'
import { ForgetAction } from './refs.ts'
import {
  applyMemoryOps,
  BODY_CHARS,
  LINE_CHARS,
  Memorized,
  Memory,
  memoryBrief,
  MEMORY_BRIEF_INSTRUCTION,
  MEMORY_RULES,
  MEMORY_SLUG,
  memoryIndex,
  memorizeTask,
  memoryText,
} from './memory.ts'
import { Recall, recallHook } from './recall.ts'

export const docs = [Memory, Recall]
/** Forgetting a memory is a decision of the user alone. */
export const userActions = ['forget']

export const actions = {
  /** `{slug}`: delete one memory of the project. User-only. */
  forget: implementAction(ForgetAction, async (args, { host }) => {
    const { slug } = (args ?? {}) as { slug?: unknown }
    const summary = await host.harness().commit(async (tx) => {
      const { memories } = await tx.doc(Memory, ROOT_CONVERSATION_ID)
      if (typeof slug !== 'string' || !Object.hasOwn(memories, slug))
        throw new Error(`The project has no memory ${String(slug)}`)
      return applyMemoryOps(tx, [{ op: 'delete', slug }])
    }, context)
    return { summary }
  }),
}

export default function memoryExtension(host: ExtensionHost) {
  const Memorize = memorizeTask(host)
  host.want(ClassifyApi)
  host.want(SubagentsApi)
  host.implement(MemoryApi, {
    remember: (ops, ctx, now) => host.harness().commit((tx) => applyMemoryOps(tx, ops, now), ctx),
    memoriesOf: async (ctx) =>
      (await host.harness().snapshot(Memory, ROOT_CONVERSATION_ID, ctx))?.memories ?? {},
    // Every landing distils the project memory once, in a background task of conversation 1 that picks the summary
    // model; a receipt per submission, kept for good, makes a repeated call a no-op.
    landingMemory: async ({ submission, from, at, note: text }, tx) => {
      const receipt = await tx.doc(Memorized, ROOT_CONVERSATION_ID, submission, null)
      if (receipt.task !== undefined) return
      receipt.task = await tx.createTask(
        Memorize,
        { root: ROOT_CONVERSATION_ID, submission, from, at, note: text },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      )
    },
  })
  // The brief @ultimate's compaction summary ends with: undefined for every other conversation and while the project
  // has no memories.
  host.implement(CompactionBrief, {
    brief: async (id, ctx) => {
      if ((await host.want(SubagentsApi)?.coordinator(ctx))?.id !== id) return undefined
      const brief = await host.harness().commit((tx) => memoryBrief(tx), ctx)
      return brief && { instruction: MEMORY_BRIEF_INSTRUCTION, text: brief.text }
    },
  })
  // Core `messages` cannot import optional `memory`: wrap its `agent_message` tool to recommend `remember` for a note.
  // A type-only import names its registration; the wrapper targets it by name, as `wrapTool` does.
  const agentMessage = { name: 'agent_message' } as unknown as AgentMessageTool
  return defineExtension({
    name: 'memory',
    tasks: [Memorize],
    hooks: [recallHook(host)],
    wraps: [
      wrapTool(agentMessage, (tool) => ({
        ...tool,
        description: `${tool.description} The project memory is kept in #1: read it with \`memory\`, and write it with \`remember\` rather than a note.`,
      })),
    ],
    // Each tool keeps its own parameters; the list is read through the base registration.
    tools: [
      defineTool({
        name: 'memory',
        description:
          "Read your project's memory, kept in conversation 1: without `read`, the index (one line per memory); with `read: slug`, that memory in full with its source. Every conversation of the project reads the same memory.",
        parameters: obj({
          read: opt(str({ minLength: 1 })),
        }),
        async execute({ read }, api, ctx) {
          const { memories } = (await host
            .harness()
            .snapshot(Memory, ROOT_CONVERSATION_ID, ctx)) ?? { memories: {} }
          if (read !== undefined) {
            const item = Object.hasOwn(memories, read) ? memories[read] : undefined
            if (!item) throw new Error(`The project has no memory ${read}`)
            return { output: [{ type: 'text', text: memoryText(read, item) }] }
          }
          const index = memoryIndex(memories)
          return {
            output: [
              {
                type: 'text',
                text: index.length
                  ? `The project's memory (${index.length}):\n${index.join('\n')}`
                  : 'The project has no memories yet.',
              },
            ],
          }
        },
      }),
      defineTool({
        name: 'remember',
        deferred: true,
        description: `Change the project's memory in one atomic batch, kept in conversation 1. Limits, checked before anything is written: ${MEMORY_RULES}. One op over a limit refuses the whole batch, so count a line's characters before you send it and keep detail in the body. Ops are {op:'add', slug, kind: 'decision'|'fact'|'lesson', line, body, source?}, {op:'update', slug, kind?, line?, body?, source?} and {op:'delete', slug}; source is \`#<conversation>/<entry>\`.`,
        parameters: obj({
          ops: arr(
            obj({
              op: strEnum(['add', 'update', 'delete']),
              slug: str({
                pattern: MEMORY_SLUG.source,
                maxLength: 48,
                description: 'kebab-case, at most 48 characters',
              }),
              kind: opt(strEnum(['decision', 'fact', 'lesson'])),
              line: opt(
                str({
                  maxLength: LINE_CHARS,
                  description: `The index line: one line, at most ${LINE_CHARS} characters`,
                }),
              ),
              body: opt(
                str({
                  maxLength: BODY_CHARS,
                  description: `The full memory, at most ${BODY_CHARS} characters; split longer text across memories`,
                }),
              ),
              source: opt(str({ description: '#<conversation>/<entry>' })),
            }),
            { minItems: 1 },
          ),
        }),
        // Not replay-safe (the default): an interrupted call is never rerun, so a batch commits at most once.
        async execute({ ops }, api, ctx) {
          // Deferred only hides it: a branch can still find it with tool_search, so the caller is checked here.
          const role = await host.want(SubagentsApi)?.coordinator(ctx)
          if (!role) throw new Error('Writing project memory needs the standing coordinator')
          if (role.id !== api.conversationId)
            throw new Error(
              `Only @${role.name} writes project memory; tell it what to remember (message, reply: false).`,
            )
          const summary = await api.commit((tx) => applyMemoryOps(tx, ops), ctx)
          return { output: [{ type: 'text', text: summary }] }
        },
      }),
    ] as ToolRegistration[],
  })
}
