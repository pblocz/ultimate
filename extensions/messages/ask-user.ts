/**
 * `ask_user`: the user's answer as this call's own result. The call parks through the shared park helper until they
 * answer or its timeout comes, so the turn neither ends nor asks again.
 *
 * A call with `wait: false` posts the same card and returns at once: no park marker, so the answer arrives later as an
 * input, as it does for any card whose call is gone.
 */
import type { ToolExecutionApi, ToolExecutionResult, ToolPark } from '@earendil-works/pi-durable'
import { defineTool } from '@earendil-works/pi-durable'
import { bool, int, obj, opt, str } from '@earendil-works/pi-schema'
import type { Static } from '@earendil-works/pi-schema'
import { imagesParameter } from '@ultimate/lib/entries.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ParkOutcome } from './api.ts'
import {
  answeredResult,
  askedWithoutWaiting,
  PARKED_BOUNDS_TEXT,
  PARKED_DEADLINE_MS,
  timedOut,
  timeoutText,
} from './parked.ts'
import { filesParameter } from './file-paths.ts'
import { messagePark } from './park.ts'
import { questionsParameter } from './questions.ts'
import { send } from './send.ts'
import type { MessageFile } from './refs.ts'

export function askUserTool(host: ExtensionHost) {
  const park = messagePark(host)
  const text = (value: string, files?: MessageFile[]) => ({
    output: [{ type: 'text' as const, text: value }],
    ...(files?.length ? { details: { files } } : {}),
  })
  const result = (outcome: ParkOutcome): ToolExecutionResult | ToolPark => {
    if (outcome.status === 'waiting') return outcome.park
    if (outcome.status === 'timedOut')
      return text(timedOut(outcome.message, outcome.timeoutMs), outcome.files)
    return text(answeredResult(outcome.message, outcome.answer), outcome.files)
  }
  const parameters = obj({
    text: str({ minLength: 1 }),
    images: opt(imagesParameter),
    files: filesParameter(),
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
    async execute(input, api: ToolExecutionApi, ctx) {
      // A call with `wait: false` posts the card without a park marker and returns at once.
      if (api.checkpoint === undefined && input.wait === false) {
        // Refused before `send()`: a wait that does not happen has no duration to bound.
        if (input.timeout !== undefined)
          throw new Error(
            'timeout goes only with a wait: a call with wait: false returns at once, so it has no wait to bound. Omit timeout, or leave wait out to wait for the answer.',
          )
        const sent = await send(
          host,
          api.conversationId,
          {
            to: 'user',
            text: input.text,
            reply: true,
            questions: input.questions,
            images: input.images,
            files: input.files,
            imagesFrom: api.conversationId,
          },
          ctx,
          { taskId: api.taskId, callId: api.callId },
        )
        return text(askedWithoutWaiting(sent.id), sent.files)
      }
      return result(
        await park(
          {
            tool: 'ask_user',
            scriptHint: 'Ask with wait: false, or ask from the conversation, outside the script.',
            text: input.text,
            questions: input.questions,
            files: input.files,
            images: input.images,
            timeout: input.timeout,
          },
          api,
          ctx,
        ),
      )
    },
  })
}
