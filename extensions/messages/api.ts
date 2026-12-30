/**
 * Messages: messages between conversations and the user, delivered as inputs or notes. Other extensions send one-way
 * messages and answer the user's open questions here.
 */
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { defineDoc } from '@earendil-works/pi-durable'
import type {
  ConversationHandle,
  ConversationId,
  EntryId,
  JsonObject,
  ToolExecutionApi,
  ToolPark,
  Tx,
} from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { Device } from '@ultimate/shared/events.ts'
import { MessagesDoc } from './refs.ts'
import type { Answer, Parked, QuestionAnswered } from './parked.ts'
import type { ImagesRef, MessageFile, Question, Remote, Via } from './refs.ts'
import type { send } from './send.ts'
import type { DeliveryInput } from './delivery.ts'

/** Branch ownership and start time. */
export const Started = defineDoc<{ by?: number; at?: number }>({
  kind: 'board.started',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})

/** One message as the log stores it. */
export type Message = {
  id: number
  /** `remote`: another project's Ultimate, named by `remote`, in messages logged before cross-instance messages were removed. */
  from: number | 'user' | 'remote'
  to: number | 'user' | 'remote'
  text: string
  at: number
  reply: boolean
  nudged?: number
  re?: number
  state: 'sent' | 'delivered' | 'answered' | 'dismissed' | 'failed' | 'stopped' | 'unanswered'
  entry?: EntryId
  answer?: EntryId
  error?: string
  /** The tool call that sent it: the message tool's or `branch`'s own id, `<script>/<n>` for a nested codemode call. */
  call?: string
  /** Images forwarded with it: the sender's entry that holds them, attached to the recipient's input on delivery. */
  images?: { entry: EntryId; count: number }
  /** Local files sent with it: the registered handle and facts of each, in order. */
  files?: MessageFile[]
  /** The other project's Ultimate a `remote` side names. */
  remote?: Remote
  /** The questions a reply-expected message to the user asks, answered on its card. */
  questions?: Question[]
  /**
   * An `ask_user` call waits on this question: its tool task, the signal key its answer is delivered under, and when
   * that wait gives up. `answer()` and `dismiss()` deliver there instead of as a new input.
   */
  parked?: Parked
  /** A user answer or dismissal that @ultimate settled for the user, not their own click. */
  via?: Via
}
/** A note's sender, kind and data: the entry a note leaves is `lineage.note`, kept for old transcripts and readers. */
export type NoteSource = {
  from?: number
  source?: 'lander' | 'finished'
  data?: JsonObject
  requestId?: string
}

/** The card a parked tool sends to the user: its text, questions and optional files, images and timeout. */
export type ParkRequest = {
  /** The tool that asks, named in the Codemode refusal. */
  tool: string
  /** What the tool tells the model to do instead when a Codemode script cannot wait. */
  scriptHint: string
  /** The Markdown text above the questions. */
  text: string
  /** The questions shown on the card. */
  questions: Question[]
  /** Paths of local files to send with the card. */
  files?: string[]
  /** Images forwarded from the caller's conversation. */
  images?: ImagesRef
  /** Optional whole seconds to wait for the answer; default 24 hours. */
  timeout?: number
}

/** What a parked call gets back: still waiting, the user's answer, or the wait's expiry. */
export type ParkOutcome =
  | { status: 'waiting'; park: ToolPark }
  | { status: 'answered'; message: number; answer: Answer; files?: MessageFile[] }
  | { status: 'timedOut'; message: number; timeoutMs: number; files?: MessageFile[] }

/** Every message between conversations and the user, on the root conversation. */
export const Messages = defineDoc<{ messages: Message[]; next: number }>({
  kind: MessagesDoc.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ messages: [], next: 1 }),
})

export type MessagesService = {
  /** The signal for a task waiting on a user question it posted. */
  questionAnswered: typeof QuestionAnswered
  /**
   * Post the user a card of `request.questions` and wait for the answer as the tool call's own result: return the park
   * to wait on, the answer, or the expiry. A wait in a Codemode script is refused before any card goes out. The card
   * commits with its park marker and the call id, so a restart resumes the same wait.
   */
  park(request: ParkRequest, api: ToolExecutionApi, ctx: Context): Promise<ParkOutcome>
  /**
   * Reply `text` from the user to open message `messageId`, from browser `device`; returns the reply's message
   * id. Records a `user.input` event.
   */
  answer(
    messageId: number,
    text: string,
    ctx: Context,
    device?: Device,
    via?: { via: Via; primary: number; fromLabel: string },
  ): Promise<number>
  /**
   * The messages that wait on the user's answer, oldest first: each one's id, the conversation that asked, when, and its
   * question in one line (the line its card's header shows).
   */
  openQuestions(
    ctx: Context,
  ): Promise<{ message: number; conversation: number; at: number; text: string }[]>
  /** Close open message `messageId` unanswered; its sender gets a one-way note. Returns the note's message id. */
  dismiss(
    messageId: number,
    ctx: Context,
    device?: Device,
    settlement?: { via: Via; reason: string; fromLabel: string },
  ): Promise<number>
  /** Admit through the same receipts, address rules, image checks, and delivery task as the message tools. */
  dispatch(
    from: number | 'user',
    input: Parameters<typeof send>[2],
    ctx: Context,
    options?: Parameters<typeof send>[4],
  ): Promise<number>
  /** Append a message inside the caller's existing transaction, using the same bounded ledger. */
  append(tx: Tx, input: Omit<Message, 'id' | 'at'>): Promise<Message>
  /** Submit a trusted notification through the caller's native handle, with its original entry and receipt. */
  notify(
    conversation: Pick<ConversationHandle, 'submit'>,
    input: { text: string; requestId: string; entry: { kind: string; data: JsonValue } },
    ctx: Context,
  ): Promise<void>
  /** Register the existing native delivery in the caller's transaction. */
  deliver(tx: Tx, input: DeliveryInput): Promise<void>
  /** The direct parent that an ordinary child may message. */
  parent(id: number, ctx: Context): Promise<ConversationId | undefined>
  /** The ordinary sender label, without workflow authority. */
  label(id: number | 'user', ctx: Context): Promise<string>
  /** The same question summary that the message cards use. */
  summary(message: Pick<Message, 'text' | 'questions'>): string
  /**
   * `text` as one line without its Markdown marks: a question in an Inbox row, a push body, a notice or a spoken line.
   * A link reads as its text, and a text's blocks join with one space.
   */
  oneLine(text: string): string
  /** Send a one-way message from conversation `from` to `to` (`#id`, `@name` or `user`), once per `requestId`. */
  send(
    from: number,
    input: { to: string; text: string; reply: false },
    requestId: string,
    ctx: Context,
  ): Promise<number>
  /**
   * Leave a note in conversation `to` without waking it: a `lineage.note` entry its agent reads with its next input.
   * Returns `to`.
   */
  leaveNote(to: number, text: string, source?: NoteSource): Promise<number>
}
export { MessageSent } from './refs.ts'
export type { Question, Remote, ImagesRef } from './refs.ts'
export type { Answer } from './parked.ts'
/** Messages between conversations; core, so `need` it. */
export const MessagesApi = defineApi<MessagesService>()('messages')

export type MessagesWorkflowService = {
  /** The workflow's primary conversation inside this transaction; absent means no primary privilege. */
  primary(tx: Tx): Promise<ConversationId | undefined>
  /** The existing full-app message instructions, including branch rules. */
  instructions(id: ConversationId, ctx: Context): Promise<string>
  /** Whether this conversation sees all user questions and the instruction for settling them. */
  questionContext(tx: Tx, id: ConversationId): Promise<{ all: boolean; settleHint?: string }>
  /** Settle a user question through the existing acting-conversation and input checks. */
  settle(
    from: ConversationId | undefined,
    input: { messageId: number; text: string; dismiss?: boolean },
    ctx: Context,
  ): Promise<number>
}
/** Optional coding rules; their absence never lets an agent settle the user's questions. */
export const MessagesWorkflow = defineApi<MessagesWorkflowService>()('messages.workflow')

export type MessagesPostedService = {
  /**
   * Publish facts about a message just admitted, in its admission transaction: a message to the user that expects a
   * reply, and an answer or dismissal of one, reach it with the message id. A system card reaches nobody.
   */
  posted(
    tx: Tx,
    message: Message,
    options: {
      answerId?: number
      dismiss?: boolean
    },
  ): Promise<void>
}
/** Watches the messages that are posted; `lineage` provides it, for the questions a branch asks. `want` it: optional. */
export const MessagesPosted = defineApi<MessagesPostedService>()('messages.posted')

export const tier = 'core'
