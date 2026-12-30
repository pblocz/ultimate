/**
 * The shared park helper: post a question card to the user and wait for the answer as the tool call's own result.
 * `ask_user` and `request_permission` run on top of it. The call resumes from its checkpoint after a restart, and a
 * call in a Codemode script is refused before any card goes out.
 */
import type { Context } from '@earendil-works/chord/context'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, TaskId, ToolExecutionApi, ToolPark } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Messages } from './api.ts'
import type { MessagesService, ParkRequest, Question } from './api.ts'
import { answerOf, parkTimeout, QuestionAnswered } from './parked.ts'
import type { Answer } from './parked.ts'
import type { MessageFile } from './refs.ts'
import { send } from './send.ts'

/** What the call parked with: the card it waits on, when that wait gives up, how long it was to last, and its files. */
type Park = { message: number; deadline: number; timeoutMs: number; files?: MessageFile[] }

/**
 * Whether this call runs inside a Codemode script. Codemode runs a tool as a nested call, whose id it derives as
 * `${outer}/${n}` (`extensions/codemode/server.ts`), the one place tool call ids carry a slash. Such a call cannot
 * park: the bridge only refuses the returned park after the tool ran, by which time the card already committed.
 */
function fromScript(api: ToolExecutionApi) {
  return api.callId.includes('/')
}

/** The one park this call makes: its answer's key, its deadline as the checkpoint, and the same deadline to give up at. */
function parked(
  message: number,
  deadline: number,
  timeoutMs: number,
  files?: MessageFile[],
): ToolPark {
  return {
    kind: 'sleep',
    signals: [QuestionAnswered.key(String(message))],
    until: deadline,
    checkpoint: { message, deadline, timeoutMs, ...(files?.length ? { files } : {}) },
  }
}

/** What the park helper needs from the messages extension: posting the card and reading its board record. */
export type ParkDeps = {
  /** Post the card to the user with its park marker and the call's ids; returns the message id and files. */
  post(
    input: {
      from: ConversationId
      text: string
      questions: Question[]
      imagesFrom: ConversationId
      parked: { task: TaskId; deadline: number }
      images?: ParkRequest['images']
      files?: string[]
    },
    options: { taskId?: TaskId; callId?: string },
    ctx: Context,
  ): Promise<{ id: number; files?: MessageFile[] }>
  /** The card's board record: its questions, outcome and the user's reply text. */
  recorded(
    message: number,
    ctx: Context,
  ): Promise<{
    outcome: 'dismissed' | undefined
    text: string | undefined
    questions: Question[] | undefined
  }>
}

/** The park helper over the messages internals that `deps` gives. */
export function parkWith(deps: ParkDeps): MessagesService['park'] {
  /** The answer delivered on the signal, or the board record it committed with: the same answer either way. */
  async function settled(message: number, given: Answer, ctx: Context): Promise<Answer> {
    const board = await deps.recorded(message, ctx)
    const outcome = board.outcome ?? given.outcome
    const text = board.text ?? given.text
    // One commit wrote both, so the parts need recomputing only if the log's copy has moved on.
    if (outcome === given.outcome && text === given.text) return given
    return answerOf(board.questions ?? [], text, outcome)
  }
  return async (request, api, ctx) => {
    if (api.checkpoint !== undefined) {
      const { message, deadline, timeoutMs, files } = api.checkpoint as Park
      const state = await api.readSignal(QuestionAnswered, String(message), ctx)
      // Recovered while still parked: nothing arrived yet, so the call waits out the rest of the same deadline.
      if (state === undefined)
        return { status: 'waiting', park: parked(message, deadline, timeoutMs, files) }
      if (state.kind === 'expired')
        return {
          status: 'timedOut',
          message,
          timeoutMs,
          ...(files?.length ? { files } : {}),
        }
      return {
        status: 'answered',
        message,
        answer: await settled(message, state.value, ctx),
        ...(files?.length ? { files } : {}),
      }
    }
    // Refused before the card: a script's call cannot park, so its card would wait on nothing.
    if (fromScript(api))
      throw new Error(
        `${request.tool} with a wait is not available here: a Codemode script cannot wait for the answer, so the card would have no call to resume. ${request.scriptHint}`,
      )
    const timeoutMs = parkTimeout(request.timeout)
    const deadline = api.now() + timeoutMs
    const sent = await deps.post(
      {
        from: api.conversationId,
        text: request.text,
        questions: request.questions,
        files: request.files,
        images: request.images,
        imagesFrom: api.conversationId,
        parked: { task: api.taskId, deadline },
      },
      { taskId: api.taskId, callId: api.callId },
      ctx,
    )
    return { status: 'waiting', park: parked(sent.id, deadline, timeoutMs, sent.files) }
  }
}

/** The park helper bound to the messages extension, as `MessagesApi.park`. */
export function messagePark(host: ExtensionHost): MessagesService['park'] {
  return parkWith({
    post: (input, options, ctx) =>
      send(
        host,
        input.from,
        {
          to: 'user',
          text: input.text,
          reply: true,
          questions: input.questions,
          images: input.images,
          files: input.files,
          imagesFrom: input.imagesFrom,
        },
        ctx,
        { ...options, parked: input.parked },
      ),
    recorded: async (message, ctx) => {
      const log = await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx)
      const asked = log?.messages.find((m) => m.id === message)
      return {
        outcome: asked?.state === 'dismissed' ? ('dismissed' as const) : undefined,
        text: log?.messages.find((m) => m.from === 'user' && m.re === message)?.text,
        questions: asked?.questions,
      }
    },
  })
}
