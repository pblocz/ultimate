/**
 * `ask_user`: the user's answer as this call's own result. The call parks until they answer or its timeout comes, so the
 * turn neither ends nor asks again.
 *
 * A call with `wait: false` posts the same card and returns at once: no park marker, so the answer arrives later as an
 * input, as it does for any card whose call is gone.
 *
 * The card and its park marker commit with the call's receipt, so a rerun after a restart asks once. On the wake the
 * call reads the signal its answer was delivered to (the board record it settles with) and answers with it, or with
 * the expiry when the deadline came first.
 */
import type { Context } from '@earendil-works/chord/context'
import { defineTool, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ToolExecutionApi, ToolExecutionResult, ToolPark } from '@earendil-works/pi-durable'
import { bool, int, obj, opt, str } from '@earendil-works/pi-schema'
import type { Static } from '@earendil-works/pi-schema'
import { imagesParameter } from '@ultimate/lib/entries.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Messages } from './api.ts'
import type { Question } from './api.ts'
import {
  answeredResult,
  answerOf,
  askedWithoutWaiting,
  PARKED_BOUNDS_TEXT,
  PARKED_DEADLINE_MS,
  parkTimeout,
  QuestionAnswered,
  timedOut,
  timeoutText,
} from './parked.ts'
import type { Answer } from './parked.ts'
import { filesParameter } from './file-paths.ts'
import { questionsParameter } from './questions.ts'
import { send } from './send.ts'
import type { MessageFile } from './refs.ts'

/** What the call parked with: the card it waits on, when that wait gives up, how long it was to last, and its files. */
type Park = { message: number; deadline: number; timeoutMs: number; files?: MessageFile[] }
const text = (value: string, files?: MessageFile[]) => ({
  output: [{ type: 'text' as const, text: value }],
  ...(files?.length ? { details: { files } } : {}),
})
/**
 * Whether this call runs inside a Codemode script. Codemode runs a tool as a nested call, whose id it derives as
 * `${outer}/${n}` (`extensions/codemode/server.ts`), the one place tool call ids carry a slash. Such a call cannot
 * park: the bridge only refuses the returned park after the tool ran, by which time the card already committed. It asks
 * with `wait: false` instead.
 */
const fromScript = (api: ToolExecutionApi) => api.callId.includes('/')
/** The one park this tool makes: its answer's key, its deadline as the checkpoint, and the same deadline to give up at. */
const parked = (
  message: number,
  deadline: number,
  timeoutMs: number,
  files?: MessageFile[],
): ToolPark => ({
  kind: 'sleep',
  signals: [QuestionAnswered.key(String(message))],
  until: deadline,
  checkpoint: { message, deadline, timeoutMs, ...(files?.length ? { files } : {}) },
})

export function askUserTool(host: ExtensionHost) {
  /** The answer the board recorded for `message`, preferred over the signal's copy while the log still holds it. */
  async function recorded(message: number, ctx: Context) {
    const log = await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx)
    const asked = log?.messages.find((m) => m.id === message)
    return {
      outcome: asked?.state === 'dismissed' ? ('dismissed' as const) : undefined,
      text: log?.messages.find((m) => m.from === 'user' && m.re === message)?.text,
      questions: asked?.questions,
    }
  }
  /** The answer delivered on the signal, or the board record it committed with: the same answer either way. */
  async function settled(message: number, given: Answer, ctx: Context): Promise<Answer> {
    const board = await recorded(message, ctx)
    const outcome = board.outcome ?? given.outcome
    const answer = board.text ?? given.text
    // One commit wrote both, so the parts need recomputing only if the log's copy has moved on.
    if (outcome === given.outcome && answer === given.text) return given
    return answerOf(board.questions ?? [], answer, outcome)
  }
  async function resumed(
    questions: Question[],
    api: ToolExecutionApi,
    ctx: Context,
  ): Promise<ToolExecutionResult | ToolPark> {
    const { message, deadline, timeoutMs, files } = api.checkpoint as Park
    const state = await api.readSignal(QuestionAnswered, String(message), ctx)
    // Recovered while still parked: nothing arrived yet, so the call waits out the rest of the same deadline.
    if (state === undefined) return parked(message, deadline, timeoutMs, files)
    if (state.kind === 'expired') return text(timedOut(message, timeoutMs), files)
    return text(answeredResult(message, await settled(message, state.value, ctx)), files)
  }
  const parameters = obj({
    text: str({ minLength: 1 }),
    images: opt(imagesParameter),
    files: filesParameter,
    questions: questionsParameter,
    // The bounds live in `parkTimeout()`, whose guided error tells the model what to do; the schema only names them.
    timeout: opt(
      int({
        description: `Optional seconds to wait for the answer; default ${timeoutText(PARKED_DEADLINE_MS)}, from ${PARKED_BOUNDS_TEXT}.`,
      }),
    ),
    wait: opt(
      bool({
        description:
          'Optional, default true: the call waits for the answer and returns it as its result. false returns at once; the card stays open and the answer arrives later as a new input. An unanswered card is not approval.',
      }),
    ),
  })
  return defineTool({
    name: 'ask_user',
    description: [
      'Ask for a decision when you need user input. The top-level text gives the context for the card.',
      'A question has text and kind. A choice or multi question has options.',
      'An option has a label and can have key, detail, recommended, and preview.',
      'Attach images when useful. Attach local files with files (paths); the user can view or download each. The call parks and returns the answer in this turn. Act on that result.',
      'Set wait: false to return at once when the work that does not need the answer can go on: the card stays open and its answer arrives later as a new input. An unanswered card is not approval.',
      'In Codemode only wait: false works; a waiting call is refused. If you can read the message-decisions skill, read it for card and reply details.',
      'Example:',
      '{"text":"Both checks are available.","questions":[{"text":"Which check should run?","kind":"choice","options":[{"key":"a","label":"Quick check"},{"key":"b","label":"Full check"}]}]}',
    ].join('\n'),
    parameters,
    prepareArguments(args) {
      // Give a specific error for misplaced option fields. Leave other checks to the schema.
      const input = args as Static<typeof parameters>
      if (!Array.isArray(input?.questions)) return input
      for (const [index, question] of input.questions.entries()) {
        if (!question || typeof question !== 'object') continue
        const field = ['key', 'detail', 'recommended', 'preview'].find((name) =>
          Object.hasOwn(question, name),
        )
        if (field === undefined) continue
        const ref = typeof question.ref === 'string' ? question.ref : index + 1
        throw new Error(
          `question ${ref}: '${field}' belongs on options, not on the question. Put it inside each entry of "options"`,
        )
      }
      return input
    },
    // The card and its park marker commit with the call's receipt; the wake reads the answer it was delivered.
    replay: 'safe',
    async execute(input, api, ctx) {
      if (api.checkpoint !== undefined) return resumed(input.questions, api, ctx)
      const waiting = input.wait ?? true
      // Refused before `send()`: a wait that does not happen has no duration to bound.
      if (!waiting && input.timeout !== undefined)
        throw new Error(
          'timeout goes only with a wait: a call with wait: false returns at once, so it has no wait to bound. Omit timeout, or leave wait out to wait for the answer.',
        )
      // Refused before `send()`: a script's call cannot park, so its card would wait on nothing.
      if (waiting && fromScript(api))
        throw new Error(
          'ask_user with a wait is not available here: a Codemode script cannot wait for the answer, so the card would have no call to resume. Ask with wait: false, or ask from the conversation, outside the script.',
        )
      const timeoutMs = parkTimeout(input.timeout)
      const deadline = api.now() + timeoutMs
      const sent = await send(
        host,
        api.conversationId,
        {
          to: 'user',
          text: input.text,
          reply: true,
          questions: input.questions,
          ...(input.images === undefined ? {} : { images: input.images }),
          ...(input.files === undefined ? {} : { files: input.files }),
          imagesFrom: api.conversationId,
        },
        ctx,
        {
          taskId: api.taskId,
          callId: api.callId,
          ...(waiting ? { parked: { task: api.taskId, deadline } } : {}),
        },
      )
      return waiting
        ? parked(sent.id, deadline, timeoutMs, sent.files)
        : text(askedWithoutWaiting(sent.id), sent.files)
    },
  })
}
