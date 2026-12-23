import type { ComponentType, ReactNode } from 'react'
import type { ImageContent, ToolCall, ToolResultMessage } from '@earendil-works/pi-ai'
import type { EntryRecord, InboxItem, JsonObject, ToolDiagnostic } from '@earendil-works/pi-durable'
import type { ConversationSummary, SubmitImageReference } from '../../../shared/protocol.ts'

/** Named places in the shell that extensions fill with components. */
export type SlotName =
  | 'sidebar'
  | 'sidebar.header'
  | 'sidebar.main'
  | 'sidebar.footer'
  | 'sidebar.title.actions'
  | 'titlebar.brand'
  | 'titlebar.project'
  | 'titlebar.left'
  | 'titlebar.right'
  | 'header.right'
  | 'statusline'
  | 'statusline.left'
  | 'statusline.right'
  | 'composer.toolbar'
  | 'composer.status'
  | 'composer.actions'
  | 'conversation.overlay'
  | 'transcript.top'
  | 'transcript.start'
  | 'transcript.end'
  | 'overlay'
  | 'shell.rail'
  | 'views.menu'

/**
 * A slot component, optionally with an `id` (used by a slot with a layout map), an `order` (default 0; ties keep
 * folder-name order) and `phone`. In the status line's sections, `phone` keeps the item on the line on a phone; the
 * others move behind its ⋯ popover there.
 */
export type Contribution =
  | ComponentType
  | { id?: string; component: ComponentType; order?: number; phone?: boolean }

/** A tab in the right panel. */
export interface PanelContribution {
  id: string
  title: string
  icon?: ComponentType<{ className?: string }>
  component: ComponentType
  order?: number
  /** `false` keeps the panel out of the tab row until it is opened (`openPanel`, a command); default `true`. */
  tab?: boolean
}

/**
 * A full-screen composition the user switches to: the built-in Agent surface (`extensions/agent`) or an app. Build it
 * from the primitives in `@/sdk` (`Header`, `Conversation`, `Dock`, `StatusLine`, …) and your own components.
 */
export interface SurfaceContribution {
  /** Global id, stored in `shell.surface`; prefix it with the extension name when it is generic. `agent` is the home. */
  id: string
  title: string
  icon: ComponentType<{ className?: string }>
  /** One line for the switcher. */
  description?: string
  /** Position after Agent in the switcher, ⌘K, and `mod+1…9`; lower first (default 0), then by title. */
  order?: number
  component: ComponentType
}

/** One tool call as the transcript sees it: the model's call, live progress, and the result. */
export interface ToolCallView {
  /** Tool call id, shared by the call and its result. */
  id: string
  name: string
  /** Arguments; partial while the model is still streaming them. */
  args: ToolCall['arguments']
  /**
   * `streaming`: the model is still writing the call. `pending`: queued. `running`: executing.
   * `done`/`error`: finished. `interrupted`: the run ended without a result.
   */
  status: 'streaming' | 'pending' | 'running' | 'done' | 'error' | 'interrupted'
  /** Streamed output while running; the result's text once finished. */
  output: string
  /** Images of the result, such as screenshots; `ToolImages` from `@/components/ai/tool` renders them. */
  images: readonly ImageContent[]
  /** Last `details()` while running, the result's details once finished; each tool defines its shape. */
  details?: unknown
  diagnostics: readonly ToolDiagnostic[]
  /** What the output bounds dropped while running. */
  dropped?: { bytes: number; lines: number }
  /** Epoch ms when the call started (its answer ended) and when its result was written; absent when interrupted. */
  startedAt?: number
  endedAt?: number
  result?: ToolResultMessage
}

/** `core` is the rendering so far, starting with the generic tool card. */
export type ToolRenderer = ComponentType<{ call: ToolCallView; core: ReactNode }>
/** A tool call as one short line of plain text, for a folded run's step list; hooks are allowed. */
export type ToolLineRenderer = ComponentType<{ call: ToolCallView }>
/**
 * `core` is the core's rendering of the entry: return it for entries you leave alone, or wrap it. `blocks` are the
 * content blocks of an assistant message a compact row shows, when it shows only some.
 */
export type EntryRenderer = ComponentType<{
  entry: EntryRecord
  core: ReactNode
  blocks?: readonly number[]
}>

/**
 * A link in Markdown (messages, reports): `href` and the link's `children`, and `core`, the rendering so far, starting
 * with the default link that asks before opening in a new tab. Return `core` for links you leave alone.
 */
export type LinkRenderer = ComponentType<{ href: string; children: ReactNode; core: ReactNode }>

/**
 * An inline code span in Markdown (messages, reports): its text as `code`, and `core`, the rendering so far, starting
 * with the default `<code>`. Return `core` for spans you leave alone.
 */
export type InlineCodeRenderer = ComponentType<{ code: string; core: ReactNode }>

/**
 * A fenced code block in Markdown, by its language: `code`, `language`, `incomplete` while the fence still streams, and
 * `core`, the rendering so far, starting with the highlighted block with its copy button.
 */
export type CodeBlockRenderer = ComponentType<{
  code: string
  language: string
  incomplete: boolean
  core: ReactNode
}>

export type InboxRenderer = ComponentType<{ item: InboxItem; core: ReactNode; cancel: ReactNode }>

/** Wraps the shown conversation's composer (`core`); `dock` when it sits in a narrow side region. */
export type ComposerRenderer = ComponentType<{ core: ReactNode; dock?: boolean }>

/** What a document renderer receives: the shown conversation's document of its kind, live. */
export interface DocumentProps {
  value: Readonly<JsonObject>
  conversationId: number
}
/**
 * How the Documents tab shows one kind of extension document, a server facet's `docs` export (`codemode.store`).
 * Kinds without one show as a JSON tree.
 */
export interface DocumentContribution {
  kind: string
  title: string
  icon?: ComponentType<{ className?: string }>
  component: ComponentType<DocumentProps>
}

/** Navigation and shell actions, passed to commands and returned by `useUltimate()`. */
export interface UltimateActions {
  /** `replace` takes the current browser history entry instead of adding one, as a redirect does. */
  switchConversation: (id: number, options?: { replace?: boolean }) => void
  /** Show surface `id` (`agent` is the home); the conversation keeps running. */
  showSurface: (id: string) => void
  /** Open the right panel, on tab `id` when given. */
  openPanel: (id?: string) => void
  closePanel: () => void
  togglePanel: () => void
  toggleSidebar: () => void
  runCommand: (id: string) => void
  /** Open or close a dialog by id; an overlay reads it with `useDialog(id)`. */
  open: (dialog: string) => void
  close: (dialog: string) => void
  openPalette: () => void
  focusComposer: () => void
  /** Switch this browser to the light or dark theme; `getState().ui.theme` is the current one. */
  setTheme: (theme: 'dark' | 'light') => void
}
export interface UltimateContext extends UltimateActions {
  /** The shown conversation, once known. */
  conversationId?: number
  /** A stored message targeted by a contextual command. */
  entryId?: number
  /** The id of the surface on screen: Agent while a chosen surface that failed falls back. */
  surface: string
}

export interface CommandContribution {
  id: string
  title: string
  /** Shortcut: `mod+shift+m`, or a sequence such as `mod+k m` (`mod` is ⌘ on macOS, Ctrl elsewhere). */
  keys?: string
  /** Palette group; defaults to the extension name. */
  group?: string
  /**
   * Fire a plain-key shortcut (`escape`, `shift+tab`) even while the user types in the composer (not in other inputs),
   * though not while a dialog is open.
   */
  whileTyping?: boolean
  /** Hide the command when this returns false. */
  when?(context: UltimateContext): boolean
  /** Return a promise to have its failure reported. */
  run(context: UltimateContext): void | Promise<unknown>
}

/**
 * A conversation that uses compact mode: each run of tool calls and thinking between its inputs, messages and answers folds
 * into one "worked · N steps" row that expands to the usual rendering.
 */
export interface CompactContribution {
  /** Whether a conversation uses compact mode, from its summary and the root documents of `docs`. */
  when: (conversation: ConversationSummary, docs: CompactDocs) => boolean
  /**
   * Calls that stay visible between folded runs, such as the messages it sends: a tool name, or a test of a call, such
   * as a script whose nested calls sent a message.
   */
  tools?: readonly (string | CompactCallTest)[]
  /** Kinds of the root conversation's documents `when` and the tests read; the transcript follows them and passes them in. */
  docs?: readonly string[]
  /**
   * Rows that are the conversation the reader follows, such as @ultimate's messages to the user: everything between two of
   * them recedes into one faded stretch. A row is a stored entry with the visible calls it shows; `hidden` marks one that
   * renders nothing, so a stretch of only those shows no line.
   */
  thread?: (row: CompactRow, docs: CompactDocs) => boolean | 'hidden'
  /** The line a receded stretch shows; the first matching facet's wins, an update count otherwise. */
  summary?: ComponentType<CompactSummaryProps>
}
/** A compact transcript row: an entry, and the visible tool calls it shows when it shows only some of its blocks. */
export interface CompactRow {
  entry: EntryRecord
  calls: readonly ToolCall[]
}
export interface CompactSummaryProps {
  /** The stretch's rows that are no runs of work. */
  rows: readonly CompactRow[]
  /** Steps in its runs of work. */
  steps: number
  /** Every entry in it, those in its runs of work included. */
  entries: readonly EntryRecord[]
  /** Whether the agent still works in it. */
  working: boolean
}
/** The root conversation's documents of the contributions' `docs` kinds, by kind, as `useDocOf(1, kind)` reads them. */
export type CompactDocs = Readonly<Record<string, Readonly<JsonObject> | null | undefined>>
export type CompactCallTest = (call: ToolCall, docs: CompactDocs) => boolean

/**
 * A value one extension's browser code asks for and another provides: the web's extension point. The asking extension
 * declares it in its `ui.tsx` as `definePoint<Input, Value>('<owner>.<point>')` and renders `<Provided point input>`;
 * a higher extension imports it and lists `provide(Point, useValue)` under `provides`. Dependencies keep pointing at
 * the owner, as with a server extension point.
 */
export interface Point<Input, Value> {
  readonly point: string
  /** Phantom: carries the input type; never set at runtime. */
  readonly input?: Input
  /** Phantom: carries the value type; never set at runtime. */
  readonly value?: Value
}
export const definePoint = <Input, Value>(point: string): Point<Input, Value> => ({ point })
/**
 * The conversations whose run a pause of the host parked (the optional `pause` extension provides it): their work is
 * held, none of it executes, so the transcript and every list of conversations show them paused, not working.
 * Undefined, as none, while nothing provides it.
 */
export const ParkedRuns = definePoint<null, ReadonlySet<number>>('ultimate.parked')

/** The number of questions that wait on the user, for the phone's Views button. */
export const WaitingQuestions = definePoint<null, number>('ultimate.waitingQuestions')
/**
 * How the phone's Views button marks a landing: `landing` while one lands, `landed` for one that landed since the user
 * last opened the phone's sidebar, and undefined for no mark.
 */
/**
 * How the phone's Views button marks a landing: `landing` while one lands, `landed` for one that landed since the user
 * last opened the phone's sidebar, and undefined for no mark.
 */
export type LandingMarkState = 'landing' | 'landed'
export const LandingMark = definePoint<null, LandingMarkState | undefined>('ultimate.landingMark')
/**
 * When a run's task first ran, in epoch ms, by its task ID (the `tasks` extension provides it), for the working
 * indicator's clock. Undefined while unknown or while nothing provides it.
 */
export const RunStart = definePoint<number | undefined, number | undefined>('ultimate.runStart')
/**
 * What the title bar names a conversation's kind before its title (`messages` provides it: `branch · coordinator` for
 * the branches it starts); undefined shows the conversation's label as it is.
 */
export const ConversationKind = definePoint<ConversationSummary | undefined, string | undefined>(
  'ultimate.conversationKind',
)
/**
 * How the title bar and the window title name the project at a root (`workspaces` names a branch checkout
 * `<project> #<conversation>`). Undefined uses the project's folder and name.
 */
export const ProjectLabel = definePoint<string, { name: string; suffix: string } | undefined>(
  'ultimate.projectLabel',
)
/**
 * The text another conversation can follow to read message `id` of `conversation` (`codemode` provides it); a stored
 * message offers to copy it. No copy action while nothing provides it.
 */
export const MessageReference = definePoint<
  { conversation: number; id: number },
  string | undefined
>('ultimate.messageReference')

/** What the transcript's input strip shows for an input entry one extension owns. */
export interface InputLine {
  /** The one-line label before the text: a sender address, an automation's name or `You`. */
  label: ReactNode
  /** The one-line text, cut with an ellipsis in the strip and kept whole in the button's `title`. */
  text: string
  /** The source's row tint. Without it the row stays neutral. */
  tint?: {
    /** The fill class of the row, as its source card fills it. */
    fill: string
    /** The hairline edge class of the row. */
    edge: string
    /** The colour class of the label and the icon. */
    tone: string
    /** The icon or dot before the label. */
    icon: ReactNode
  }
}
/**
 * What the transcript's input strip shows for an input entry an extension owns: `messages` a message or reply,
 * `subagents` an instruction or report, `workspaces` a lander report and `automations` an automation fire. A
 * provider returns undefined for entries it does not own, and a line without a tint renders the neutral row. The
 * core renders `pi.user` itself and falls back to the neutral `system` row.
 */
export const InputSummary = definePoint<EntryRecord, InputLine | undefined>('ultimate.inputSummary')
/**
 * One turn boundary a provider adds beyond input entries: a card inside tool call `toolCallId` of entry `entryId`, and
 * the strip line it shows from then on. The core measures the tool call's element and reveals it with the entry; it
 * does not know the tool.
 */
export interface TurnAnchor {
  /** The entry that holds the tool call. */
  entryId: number
  /** The tool call whose element is the card measured at the reading line and revealed on a click. */
  toolCallId: string
  /** What the strip shows once the card's top reached the reading line, until a later turn boundary reaches it. */
  line: InputLine
}
/**
 * Extra turn boundaries for the transcript's input strip, next to `InputSummary`: `messages` returns an anchor for a
 * blocking `ask_user` question card (a call whose `wait` is not false and whose message is in the log). The core merges
 * the anchors with the input entries in transcript order and picks the last reached box. An anchor whose entry is not
 * in the shown conversation is ignored.
 */
export const TurnAnchors = definePoint<
  { conversation: number | undefined; entries: readonly EntryRecord[] },
  readonly TurnAnchor[]
>('ultimate.turnAnchors')

/**
 * Where an error card can hand its report for debugging, unsent: `agent` provides it into the selected conversation's
 * draft, and `supercoordinator` replaces it with @ultimate's draft.
 * `title` labels the card's button. No button while nothing provides it.
 */
export const ErrorReport = definePoint<
  null,
  { title: string; send: (report: string) => void } | undefined
>('ultimate.errorReport')

/**
 * Where the composer puts a file that is not an inline image (`attachments` provides it): `upload` stores it on the
 * host and resolves with its absolute path, which the prompt references; files up to `maxBytes` attach, and the host
 * keeps them `keptMs`. Without a provider only images attach.
 */
export const FileUpload = definePoint<
  null,
  { upload: (file: File) => Promise<string>; maxBytes: number; keptMs: number } | undefined
>('ultimate.fileUpload')

/**
 * A place the composer can send to instead of its conversation, such as a new thread (`threads`) or a new branch
 * (`lineage`). Each mode is one segment of the composer's mode switch, after Normal; a bare Tab in the editor
 * cycles Normal and the modes in `order`, and the editor shows the chosen mode's `placeholder`. Send calls
 * `send(text, images)` with the draft's text and its uploaded image references, so inline images go along; on success
 * the draft clears and the composer goes back to Normal. On failure the draft, images, the mode and the error stay.
 * Choosing another mode clears the error, so a stale error cannot hide the new mode's state. Uploaded files go along as
 * their paths only with `files`. A legacy `ComposerRedirect` target takes text only and refuses a draft with images.
 */
export interface ComposerMode {
  /** Stable id, starting with the extension's name. */
  id: string
  label: string
  icon?: ComponentType<{ className?: string }>
  /** Place after Normal, lowest first. */
  order?: number
  placeholder: string
  /** What Enter does while the mode is chosen, after `↵`: `forks @ultimate`. */
  hint: string
  /** Shown left of the switch whichever mode is chosen. */
  aside?: ReactNode
  /**
   * The mode's own control, shown to the left of the mode switch only while the mode is chosen; the hint stays.
   */
  control?: ComposerModeControl
  /** Uploaded files go along as their paths; without it Send refuses a draft with files. */
  files?: boolean
  /** The mode runs its own model: the conversation's missing model does not stop Send. */
  ownModel?: boolean
  /**
   * The mode starts something from an empty draft: Send stays enabled and calls `send('', [])`, and shows `icon` with
   * `label` as its accessible label and title. A missing conversation model blocks only a draft with text.
   */
  emptySend?: { label: string; icon?: ComponentType<{ className?: string }> }
  /** Why Send is off in this mode. */
  blocked?: string
  send: (text: string, images: SubmitImageReference[]) => Promise<unknown>
}
/**
 * A mode's own control, such as the New mode's pin toggle. The mode switch shows `content` to the left of the pills
 * only while the mode is chosen, and keeps the hint. The composer editor handles `key` while the mode is chosen: it
 * matches the physical key `code` and the modifiers, calls `toggle` and prevents the default.
 */
export interface ComposerModeControl {
  /** The control element, such as a checkbox. */
  content: ReactNode
  /** A key that toggles the control while the mode is chosen in the composer's editor. */
  key?: {
    /** The physical key (`KeyboardEvent.code`), so macOS shortcuts do not type a character. */
    code: string
    altKey?: boolean
    ctrlKey?: boolean
    metaKey?: boolean
    shiftKey?: boolean
    toggle: () => void
  }
}
/**
 * The modes the composer of `conversation` offers; each extension returns its mode or undefined where it does not
 * apply. `dock` is the phone's dock composer. Without any mode, the composer shows no switch. A legacy
 * `ComposerRedirect` around the composer hides the switch while it redirects.
 */
export const ComposerModes = definePoint<
  { conversation: number | undefined; dock: boolean },
  ComposerMode | undefined
>('ultimate.composerModes')

/** What a facet provides for a point: `useValue` is a hook, run once per `<Provided>` with its input. */
export interface Provision {
  point: string
  use: (input: never) => unknown
}
export const provide = <Input, Value>(
  point: Point<Input, Value>,
  useValue: (input: Input) => Value,
): Provision => ({ point: point.point, use: useValue })

/** The browser facet of an extension: `extensions/<name>/web.tsx` default-exports one. */
export interface WebExtension {
  slots?: Partial<Record<SlotName, Contribution | readonly Contribution[]>>
  panels?: readonly PanelContribution[]
  /** Badges after a right-panel tab's label or icon, by panel id (any extension's panel), in discovery order. */
  panelBadges?: Readonly<Record<string, ComponentType>>
  surfaces?: readonly SurfaceContribution[]
  /** Tool-call renderers by tool name. */
  tools?: Readonly<Record<string, ToolRenderer>>
  /** One-line step texts by tool name, for the compact transcript's folded work rows; the last facet providing a name wins. */
  toolLines?: Readonly<Record<string, ToolLineRenderer>>
  /** Entry renderers by entry kind; they also replace the core renderer of a `pi.*` kind. */
  entries?: Readonly<Record<string, EntryRenderer>>
  inbox?: InboxRenderer
  /** Wraps the shown conversation's composer; facets compose in discovery order, each receiving the previous core. */
  composer?: ComposerRenderer
  /** Renders links in Markdown; renderers compose in discovery order, each wrapping the one before it. */
  link?: LinkRenderer
  /** Renders inline code spans in Markdown; renderers compose in discovery order, each wrapping the one before it. */
  inlineCode?: InlineCodeRenderer
  /** Fenced code block renderers by language; they compose in discovery order, each wrapping the one before it. */
  codeBlocks?: Readonly<Record<string, CodeBlockRenderer>>
  /** Contributions to the hover action row on stored messages, in discovery order. */
  messageActions?: readonly ComponentType<{ entry: EntryRecord }>[]
  /** Readouts on the hover action row on stored messages, before its time, in discovery order. */
  messageDetails?: readonly ComponentType<{ entry: EntryRecord }>[]
  /** Inline labels after the Final answer heading on stored assistant messages. */
  answerLabels?: readonly ComponentType<{ entry: EntryRecord }>[]
  /** Overlays on the user's bubble, rendered after it inside a positioned box exactly its size (`absolute inset-0`). */
  userBubble?: readonly ComponentType<{ entry: EntryRecord }>[]
  /** Shows matching conversations in compact mode; the visible tools of every matching facet combine. */
  compact?: CompactContribution
  /** Document renderers; a later facet wins a kind. */
  documents?: readonly DocumentContribution[]
  commands?: readonly CommandContribution[]
  /** Values for other extensions' points; the last facet in discovery order providing a point wins. */
  provides?: readonly Provision[]
}

export function defineWebExtension(extension: WebExtension): WebExtension {
  return extension
}

const marked = new WeakSet<object>()
/**
 * Marks an entry or tool renderer as one that asks the user to act or decide, such as a Fall asleep card: in a compact
 * transcript its rows never fold away, and the stretch around them splits. Register it wrapped:
 * `entries: { 'my.kind': attention(MyCard) }`. The card shows it is still open with `<Card attention>`.
 */
export function attention<T extends EntryRenderer | ToolRenderer>(renderer: T): T {
  marked.add(renderer)
  return renderer
}
export const needsAttention = (renderer: object | undefined) => !!renderer && marked.has(renderer)
