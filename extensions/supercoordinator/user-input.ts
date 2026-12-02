import { awaitWithContext } from '@earendil-works/chord/context'
import { defineTask, GenerationTask, InboxDoc, LiveDoc } from '@earendil-works/pi-durable'
import type { ConversationId, EntryId, SubmissionId, TaskId, Tx } from '@earendil-works/pi-durable'
import { Started } from '@ultimate/ext/messages/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { UserInputEvent } from '@ultimate/shared/events.ts'

const terminal = { status: 'terminal', outcome: { status: 'completed', result: null } } as const

type Input = {
  from: ConversationId
  to: ConversationId
  entry?: EntryId
  submission?: SubmissionId
}

/** Find the turn that placed the input, even when the reactor ran after the turn ended. */
async function turnFor(tx: Tx, id: ConversationId, entry: EntryId): Promise<TaskId | undefined> {
  const active = (await tx.doc(LiveDoc, id)).run
  if (active?.first !== undefined && active.first <= entry) return active.taskId
  let turn: TaskId | undefined
  let cursor: Parameters<Tx['scanTasks']>[2]
  do {
    const page = await tx.scanTasks(
      { conversationId: id, kind: GenerationTask.definition.name, order: 'descending' },
      50,
      cursor,
    )
    for (const task of page.items) {
      if (task.state.status !== 'terminal' || task.state.outcome.status !== 'completed') {
        // A queued input is placed before its new generation is created, including a generation that fails.
        if (task.id > entry) turn = task.id
        continue
      }
      if ((task.state.outcome.result as { entryId: number }).entryId < entry) return turn
      turn = task.id
    }
    cursor = page.next
  } while (cursor)
  return turn
}

export function subscribeToBranchInput(host: ExtensionHost) {
  const task = defineTask<Input, { phase: 'submit' }, null>({
    name: 'supercoordinator.branch-input',
    version: 1,
    initial: () => ({ phase: 'submit' }),
    phases: {
      submit: async ({ input }, runtime, ctx) => {
        const { from, to, submission } = input
        const starter = await runtime.conversation(to, ctx)
        if (submission !== undefined) {
          const inbox = await runtime.watchDoc(InboxDoc, from, ctx)
          if (inbox) {
            const placed = Promise.withResolvers<void>()
            const inspect = (value: typeof inbox.value) => {
              if (!value?.items.some((item) => item.id === submission)) placed.resolve()
            }
            inbox.start(async (call) => {
              if (call.kind === 'value') inspect(call.value)
            })
            try {
              inspect(inbox.value)
              await awaitWithContext(placed.promise, ctx)
            } finally {
              await inbox.stop()
            }
          }
        }
        await runtime.commit(async (tx) => {
          const entry =
            input.entry ??
            (submission === undefined ? undefined : (await tx.submission(submission))?.entry)
          const turn = entry === undefined ? undefined : await turnFor(tx, from, entry)
          if (starter && turn !== undefined) {
            const text = `The user wrote in #${from}.`
            await starter.submit(tx, {
              type: 'write',
              requestId: `branch-user-input:${turn}`,
              entry: {
                kind: 'board.user-input',
                data: { from, text },
                model: [{ role: 'user', content: text, timestamp: runtime.now() }],
              },
            })
          }
          return terminal
        }, ctx)
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  host.react(
    'branch-user-input',
    [UserInputEvent],
    async (tx, { data }) => {
      if (!['prompt', 'steer', 'follow-up'].includes(data.kind)) return
      const from = data.conversation as ConversationId
      const to = (await tx.doc(Started, from)).by as ConversationId | undefined
      if (to === undefined) return
      await tx.createTask(
        task,
        {
          from,
          to,
          ...(data.entry === undefined ? {} : { entry: data.entry as EntryId }),
          ...(data.submission === undefined ? {} : { submission: data.submission as SubmissionId }),
        },
        { conversationId: to, ownership: { kind: 'conversation' }, background: true },
      )
    },
    { from: 'now' },
  )
  return task
}
