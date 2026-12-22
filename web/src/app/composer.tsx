import type { AgentState, InboxItem } from '@earendil-works/pi-durable'
import { cn } from 'cn'
import {
  CornerDownRightIcon,
  ListPlusIcon,
  LoaderCircleIcon,
  PaperclipIcon,
  XIcon,
} from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ImagePreviews, useImagePaste } from '@/components/image-paste'
import type { DraftFile } from '@/components/image-paste'
import type { KeyboardEvent, ReactNode } from 'react'
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from '@/components/ai/prompt-input'
import { Kbd } from '@/components/ui/kbd'
import { api } from '../sdk/client.ts'
import { ConversationIdContext } from '../sdk/conversation-scope.tsx'
import { errorMessage, formatBytes } from '../sdk/format.ts'
import { events } from '../sdk/events.ts'
import {
  TranscriptContext,
  useConversation,
  useExtensions,
  useModels,
  useStore,
} from '../sdk/hooks.ts'
import { isMac } from '../sdk/keys.ts'
import { touchKeyboard, useViewport } from '../sdk/viewport.ts'
import { createPortal } from 'react-dom'
import { useStatusTarget } from './status-target.ts'
import { imageMimeTypes, type ModelsResponse } from '../../../shared/protocol.ts'
import { AllProvided, ExtensionBoundary, Provided, Slot } from './boundary.tsx'
import { composerRenderers, inboxRenderer } from '../sdk/registry.ts'
import { ComposerModes, FileUpload } from '../sdk/types.ts'
import type { ComposerMode } from '../sdk/types.ts'
import { composerModes, cyclesMode, modeKeyMatches, nextMode } from './composer-modes.ts'
import { composerSend } from './composer-send.ts'
import { column } from './layout.ts'
import { splitAttachments, withAttachments } from './attachments.ts'
import { storeFiles, storedFiles, storeImages, storedImages } from './draft-images.ts'
import {
  atFirstLine,
  mergedSteer,
  previewParts,
  recallQueued,
  recalledText,
  spliced,
  withdrawQueuedSteer,
} from './queued.ts'

const alt = isMac ? '⌥' : 'Alt'

function blockedBy(agent: AgentState, models: ModelsResponse | undefined): string | undefined {
  const model = agent.model
  if (!model) return `No model yet: ${isMac ? '⌘K' : 'Ctrl+K'} → Log in`
  const found = models?.models.find(
    (candidate) => candidate.provider === model.provider && candidate.id === model.modelId,
  )
  if (models && !found?.available)
    return `${model.provider}/${model.modelId} is not available. Log in to ${model.provider}.`
  return undefined
}

function inboxText(item: InboxItem): string {
  if (item.mode === 'write') return 'entry write'
  const content = item.content
  const blocks = typeof content === 'string' ? [{ type: 'text' as const, text: content }] : content
  return blocks
    .flatMap((block) => {
      if (block.type !== 'text') return ['[image]']
      const { text, files } = splitAttachments(block.text)
      return [text, ...files.map((file) => `[${file.name}]`)].filter(Boolean)
    })
    .join(' ')
}

/** A queued text on one line that keeps its start and its end: the head gives way, the tail always shows. */
function QueuedPreview({ text }: { text: string }) {
  const parts = previewParts(text)
  return (
    <span className="flex min-w-0 flex-1" title={text}>
      <span className="min-w-0 truncate">{parts.head}</span>
      {parts.tail && <span className="shrink-0 whitespace-pre">{parts.tail}</span>}
    </span>
  )
}

/** Steers and follow-ups waiting for the run, as Pi lists them above its editor. */
function Inbox({ items }: { items: readonly InboxItem[] }) {
  const { id } = useConversation()
  const [error, setError] = useState<string>()
  const renderer = inboxRenderer(useExtensions())
  const queued = items.filter((item) => item.mode !== 'write')
  if (queued.length === 0) return null
  const cancel = async (submissionId: number) => {
    setError(undefined)
    try {
      await api.cancelSubmission(submissionId, id)
    } catch (failure) {
      setError(errorMessage(failure))
    }
  }
  return (
    <div className="mb-2 font-mono text-[12px]">
      <div className="max-h-40 space-y-1 overflow-y-auto">
        {queued.map((item) => {
          const cancellation = (
            <button
              aria-label={`Cancel queued input: ${inboxText(item)}`}
              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm hover:bg-accent hover:text-foreground"
              onClick={() => void cancel(item.id)}
              title="Cancel queued input"
              type="button"
            >
              <XIcon className="size-3" />
            </button>
          )
          const core = (
            <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
              {item.mode === 'steer' ? (
                <CornerDownRightIcon className="size-3 shrink-0 text-brand" />
              ) : (
                <ListPlusIcon className="size-3 shrink-0" />
              )}
              <span className="shrink-0 text-foreground/80">
                {item.mode === 'steer' ? 'steer' : 'follow-up'}
              </span>
              <QueuedPreview text={inboxText(item)} />
              {cancellation}
            </div>
          )
          if (!renderer) return <div key={item.id}>{core}</div>
          const Renderer = renderer.component
          return (
            <ExtensionBoundary
              key={`${renderer.extension}:${item.id}`}
              extension={renderer.extension}
              version={renderer.version}
              fallback={core}
            >
              <Renderer item={item} core={core} cancel={cancellation} />
            </ExtensionBoundary>
          )
        })}
      </div>
      <div className="mt-0.5 flex justify-end text-[11px] text-muted-foreground/70 pointer-coarse:hidden">
        <span>
          <Kbd>↑</Kbd> edit queued
        </span>
      </div>
      {error && <p className="mt-1 text-error">{error}</p>}
    </div>
  )
}

/**
 * A legacy redirect target: `send` gets the text only. A draft with images stays and shows the refusal.
 */
export interface ComposerTarget {
  placeholder: string
  send: (text: string) => Promise<unknown>
}
const ComposerTargetContext = createContext<ComposerTarget | undefined>(undefined)
/**
 * Redirects the composer inside it to `to` while it is set; a composer renderer wraps `core` in it. Unset, it keeps an
 * outer redirect, so a renderer that only sometimes redirects, such as one for a thread, does not hide another renderer's.
 */
export function ComposerRedirect({ to, children }: { to?: ComposerTarget; children: ReactNode }) {
  const outer = useContext(ComposerTargetContext)
  return <ComposerTargetContext value={to ?? outer}>{children}</ComposerTargetContext>
}

export function Composer({ dock }: { dock?: boolean }) {
  const { id, entries } = useConversation()
  // Keyed by the conversation it is for, also while that one loads: one mount per switch, not one for the loading state.
  const scoped = useContext(ConversationIdContext)
  const requested = useStore((state) => state.requested)
  const renderers = composerRenderers(useExtensions())
  const core = renderers.reduce<ReactNode>(
    (previous, renderer) => {
      const Renderer = renderer.component
      return (
        <ExtensionBoundary
          key={renderer.extension}
          extension={renderer.extension}
          fallback={previous}
          version={renderer.version}
        >
          <Renderer core={previous} dock={dock} />
        </ExtensionBoundary>
      )
    },
    <ConversationComposer dock={dock} key={id ?? scoped ?? requested} />,
  )
  return <TranscriptContext value={entries}>{core}</TranscriptContext>
}

type Draft = {
  text: string
  images: { data: string; mimeType: string }[]
  files: DraftFile[]
  error?: string
  sending: boolean
  revision: number
}

// In-flight submissions and retryable failures belong to the conversation, not its mounted editor.
const drafts = new Map<number | undefined, ReturnType<typeof createDraft>>()
/** Staged upload references by draft image object, so a retry reuses them until a reload makes new objects. */
const stagedReferences = new WeakMap<object, string>()

/** Uploads each draft image once and returns its staged reference in the draft's order, reusing retries. */
async function uploadReferences(images: Draft['images'], id: number) {
  const references: { ref: string }[] = []
  for (const image of images) {
    let ref = stagedReferences.get(image)
    if (!ref) {
      ref = (await api.uploadImage(image, id)).ref
      stagedReferences.set(image, ref)
    }
    references.push({ ref })
  }
  return references
}
function createDraft(id: number | undefined) {
  const key = id === undefined ? undefined : `ultimate.draft.${id}`
  let value: Draft = {
    text: key ? (localStorage.getItem(key) ?? '') : '',
    images: key ? storedImages(key) : [],
    files: key ? storedFiles(key) : [],
    sending: false,
    revision: 0,
  }
  const listeners = new Set<() => void>()
  return {
    key,
    get: () => value,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (change: Partial<Draft>) => {
      const { images, files } = value
      value = { ...value, ...change }
      if (key && value.images !== images) storeImages(key, value.images)
      if (key && value.files !== files) storeFiles(key, value.files)
      for (const listener of listeners) listener()
    },
  }
}

function getDraft(id: number | undefined) {
  if (!drafts.has(id)) drafts.set(id, createDraft(id))
  return drafts.get(id)!
}

/**
 * Chooses `id` as the conversation's mode. An error from the mode just left does not apply to the new one, so the
 * draft's error clears; choosing the mode already selected keeps it.
 */
function chooseMode(conversation: number | undefined, id: string | undefined) {
  if (composerModes.view(conversation).selected === id) return
  getDraft(conversation).set({ error: undefined })
  composerModes.select(conversation, id)
}

/** Replace conversation `id`'s draft with `text`, as typing it would; the caller focuses the composer. */
export function fillComposer(id: number, text: string) {
  const draft = getDraft(id)
  draft.set({ text, revision: draft.get().revision + 1 })
  if (draft.key) localStorage.setItem(draft.key, text)
}

/**
 * Insert `text` into conversation `id`'s draft at its editor's cursor (or at the end without one), with a space on
 * each side where the neighbouring text needs one, as typing it would. The composer keeps focus as it was.
 */
export function insertIntoComposer(id: number, text: string) {
  const draft = getDraft(id)
  const current = draft.get().text
  const editor = document.querySelector<HTMLTextAreaElement>(`textarea[data-conversation="${id}"]`)
  const start = editor?.selectionStart ?? current.length
  const end = editor?.selectionEnd ?? current.length
  const { text: next, cursor } = spliced(current, start, end, text)
  draft.set({ text: next, revision: draft.get().revision + 1 })
  if (draft.key) localStorage.setItem(draft.key, next)
  // The cursor follows the inserted text once React has rendered the new value.
  requestAnimationFrame(() => editor?.setSelectionRange(cursor, cursor))
}

function clearDraft(
  draft: ReturnType<typeof createDraft>,
  snapshot: { text: string; revision: number },
) {
  const stored = draft.key ? (localStorage.getItem(draft.key) ?? '') : ''
  if (draft.get().revision !== snapshot.revision) return
  if (draft.key && stored === snapshot.text) localStorage.removeItem(draft.key)
  draft.set({ text: stored === snapshot.text ? '' : stored })
}

type Upload = typeof FileUpload.value
/** Hands the provided upload to the editor beside it: a provider installing late never remounts the editor mid-attach. */
function UploadBridge({ value, set }: { value: Upload; set: (value: Upload) => void }) {
  useEffect(() => set(value), [value, set])
  return null
}

/** The mode the composer of `conversation` sends in while a provider offers it; undefined is Normal. */
export function useComposerMode(conversation: number | undefined) {
  return useSyncExternalStore(
    (listener) => composerModes.subscribe(conversation, listener),
    () => composerModes.view(conversation).mode?.id,
  )
}

/**
 * The mode switch above the editor: Normal and every offered mode, chosen by click or by Tab in the editor. It hands the
 * offered modes to the editor beside it, so providers coming and going never remount the editor.
 */
function ModeSwitch({
  conversation,
  dock,
  offered,
}: {
  conversation: number | undefined
  dock?: boolean
  offered: readonly (ComposerMode | undefined)[]
}) {
  // A legacy redirect owns the editor: the switch would name a place Send does not go.
  const legacy = useContext(ComposerTargetContext)
  const modes = legacy ? [] : offered.filter((mode): mode is ComposerMode => mode !== undefined)
  // Offered on each render; an unmount keeps the last offer, so coming back never flashes a chosen mode as missing.
  useEffect(() => composerModes.offer(conversation, modes))
  const view = useSyncExternalStore(
    (listener) => composerModes.subscribe(conversation, listener),
    () => composerModes.view(conversation),
  )
  if (legacy || (modes.length === 0 && !view.missing)) return null
  const sorted = modes.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const chosen = sorted.find((mode) => mode.id === view.selected)
  const next = sorted.find((mode) => mode.id === nextMode(view.selected, view.ids))
  const asides = sorted.flatMap((mode) => (mode.aside ? [mode.aside] : []))
  const control = chosen?.control?.content
  const segments = [{ id: undefined, label: 'Normal', icon: undefined }, ...sorted]
  return (
    <div
      className={cn(column(dock), 'flex items-center justify-between gap-2 pb-1.5')}
      data-composer-mode={view.selected ?? 'normal'}
      data-ui="composer-modes"
    >
      <span aria-live="polite" className="sr-only">
        {view.missing
          ? `${view.missing} is not available here`
          : `Sends to ${chosen?.label ?? 'this conversation'}`}
      </span>
      <div
        className="flex min-w-0 items-center gap-3 font-mono text-[11px] text-muted-foreground/70"
        data-ui="composer-mode-hint"
      >
        {view.missing ? (
          <span className="truncate text-error">
            {view.missing} is not available here · choose where to send
          </span>
        ) : asides.length > 0 ? (
          asides
        ) : (
          <span className="truncate pointer-coarse:hidden">
            {chosen && (
              <>
                <span className="text-brand">↵</span> {chosen.hint} ·{' '}
              </>
            )}
            <Kbd>Tab</Kbd> {next ? next.label.toLowerCase() : 'back to normal'}
          </span>
        )}
      </div>
      {control && <span className="ml-auto shrink-0">{control}</span>}
      <div
        aria-label="Composer sends to · Tab switches"
        className="flex h-5 shrink-0 items-center rounded-full bg-muted/60 p-0.5 font-mono text-[10.5px]"
        role="group"
      >
        {segments.map((segment) => {
          const on = segment.id === view.selected
          const Icon = segment.icon
          return (
            <button
              aria-pressed={on}
              className={cn(
                'flex h-4 cursor-pointer items-center gap-1 rounded-full px-2.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-default',
                on ? 'bg-background shadow-xs' : 'text-muted-foreground/70 hover:text-foreground',
                on && segment.id !== undefined
                  ? 'text-brand ring-1 ring-brand/40'
                  : on && 'text-foreground',
              )}
              data-composer-mode-option={segment.id ?? 'normal'}
              disabled={view.sending}
              key={segment.id ?? 'normal'}
              onClick={() => {
                chooseMode(conversation, segment.id)
                document
                  .querySelector<HTMLTextAreaElement>(
                    `textarea[data-conversation="${conversation}"]`,
                  )
                  ?.focus()
              }}
              type="button"
            >
              {Icon && <Icon className="size-2.5" />}
              {segment.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ConversationComposer({ dock }: { dock?: boolean }) {
  const [upload, setUpload] = useState<Upload>()
  const id = useConversation((conversation) => conversation.id)
  return (
    <>
      <Provided input={null} point={FileUpload}>
        {(value) => <UploadBridge set={setUpload} value={value} />}
      </Provided>
      <AllProvided input={{ conversation: id, dock: !!dock }} point={ComposerModes}>
        {(offered) => <ModeSwitch conversation={id} dock={dock} offered={offered} />}
      </AllProvided>
      <ComposerEditor dock={dock} upload={upload} />
    </>
  )
}

function ComposerEditor({ dock, upload }: { dock?: boolean; upload: Upload }) {
  const { id, agent, busy, loading, inbox } = useConversation()
  const queued = inbox.filter((item) => item.mode !== 'write')
  const scoped = useContext(ConversationIdContext)
  const legacy = useContext(ComposerTargetContext)
  const modes = useSyncExternalStore(
    (listener) => composerModes.subscribe(id, listener),
    () => composerModes.view(id),
  )
  const mode = legacy ? undefined : modes.mode
  const target = legacy ?? mode
  // On a phone the shown conversation's status line folds into the status line: one row of chrome less.
  const statusTarget = useStatusTarget()
  const phone = useViewport() === 'phone'
  const foldStatus = phone && scoped === undefined && !dock ? statusTarget : null
  const draft = getDraft(id)
  const { text, images, files, error, sending } = useSyncExternalStore(draft.subscribe, draft.get)
  const setError = (message: string | undefined) => draft.set({ error: message })
  const setImages = (change: (images: Draft['images']) => Draft['images']) =>
    draft.set({ images: change(draft.get().images), revision: draft.get().revision + 1 })
  const setFiles = (change: (files: Draft['files']) => Draft['files']) =>
    draft.set({ files: change(draft.get().files), revision: draft.get().revision + 1 })
  const { paste, drop, attach, reading, pending } = useImagePaste({
    images,
    setImages,
    setFiles,
    setError,
    disabled: () => loading || draft.get().sending,
    upload,
  })
  const uploading = files.some((file) => !file.path)
  // The shown conversation's composer also takes images dropped anywhere else on the page, and lights up while a file is
  // dragged over it.
  const [dragging, setDragging] = useState(false)
  const dropRef = useRef(drop)
  dropRef.current = drop
  useEffect(() => {
    if (scoped !== undefined) return undefined
    let depth = 0
    const carriesFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files')
    const enter = (event: DragEvent) => {
      if (carriesFiles(event)) setDragging(++depth > 0)
    }
    const leave = (event: DragEvent) => {
      if (carriesFiles(event)) setDragging(--depth > 0)
    }
    const dropped = (event: DragEvent) => {
      depth = 0
      setDragging(false)
      const on = event.target instanceof Element ? event.target : null
      // Every composer's editor takes its own drops, a thread's too.
      if (!carriesFiles(event) || on?.closest('[data-ui="composer"] textarea')) return
      // oxlint-disable-next-line typescript/no-floating-promises -- drop reports failures in the draft's error state.
      void dropRef.current(event)
    }
    document.addEventListener('dragenter', enter)
    document.addEventListener('dragleave', leave)
    document.addEventListener('drop', dropped)
    return () => {
      document.removeEventListener('dragenter', enter)
      document.removeEventListener('dragleave', leave)
      document.removeEventListener('drop', dropped)
    }
  }, [scoped])
  const models = useModels()
  const key = draft.key
  useEffect(() => {
    const stored = (key ? localStorage.getItem(key) : null) ?? ''
    if (stored !== draft.get().text) draft.set({ text: stored, revision: draft.get().revision + 1 })
  }, [draft, key])
  const update = (value: string) => {
    draft.set({ text: value, revision: draft.get().revision + 1 })
    if (!key) return
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  }
  /** Put sent text back into the draft, such as a recalled steer: its attachment lines become file chips again. */
  const restore = (value: string) => {
    const { text: rest, files: back } = splitAttachments(value)
    update(rest)
    if (back.length)
      setFiles((current) => [
        ...back.map((file) => ({ ...file, id: crypto.randomUUID() })),
        ...current,
      ])
  }
  const empty = !text.trim() && images.length === 0 && files.length === 0
  const modelBlocked = loading ? undefined : blockedBy(agent, models)
  const missing = !legacy && modes.missing ? modes.missing : undefined
  const sendState = composerSend({
    mode,
    target: !!target,
    empty,
    loading,
    busy,
    ...(modelBlocked ? { modelBlocked } : {}),
    ...(missing ? { missing } : {}),
    uploading,
    sending,
    reading,
  })
  const SendIcon = sendState.icon

  async function send(whenBusy?: 'steer' | 'followUp') {
    if (
      loading ||
      !sendState.canSend ||
      sendState.blocked ||
      uploading ||
      draft.get().sending ||
      pending.current ||
      id === undefined
    )
      return
    const submitted = draft.get()
    if (legacy && images.length) {
      setError('Images stay here: remove them to send elsewhere')
      return
    }
    if (mode && !mode.files && files.length) {
      setError(`Files stay here: remove them to send to ${mode.label}`)
      return
    }
    // The destination as it is now: a mode changing while it sends never redirects this draft.
    const modeDestination = legacy ? undefined : mode ? composerModes.mode(id) : undefined
    draft.set({ sending: true, error: undefined })
    // Any send locks the switch, so a click while Normal sends never changes what the composer shows mid-send.
    composerModes.sending(id, true)
    const queue = busy ? (whenBusy ?? 'steer') : undefined
    let input = { text: withAttachments(text.trim(), files), images }
    let previous: typeof input | undefined
    try {
      if (legacy) {
        await legacy.send(input.text)
      } else if (modeDestination) {
        const references = input.images.length ? await uploadReferences(input.images, id) : []
        await modeDestination.send(input.text, references)
        composerModes.sending(id, false)
        composerModes.select(id, undefined)
      } else {
        // A steer queued behind another joins it as one: the run reads a single steer at its next boundary.
        previous = queue === 'steer' ? await withdrawQueuedSteer(api, id, inbox) : undefined
        if (previous) input = mergedSteer(previous, input)
        // Sending means following the run from here, wherever the reader had scrolled to.
        events.emit('ultimate:sent', { conversationId: id })
        const references = input.images.length ? await uploadReferences(input.images, id) : []
        await api.submit(input.text, queue, id, references)
      }
      clearDraft(draft, submitted)
      if (draft.get().images === submitted.images) draft.set({ images: [] })
      if (draft.get().files === submitted.files) draft.set({ files: [] })
    } catch (failure) {
      if (key && draft.get().revision === submitted.revision)
        draft.set({ text: localStorage.getItem(key) ?? '' })
      // A steer withdrawn for a merge that then failed to send would be lost: it comes back into the draft.
      if (previous) {
        restore(mergedSteer(previous, { text: draft.get().text, images: [] }).text)
        setImages((current) => [...previous!.images, ...current])
      }
      const message = errorMessage(failure)
      if (message === 'Unknown image upload' || message === 'Image upload expired') {
        for (const image of input.images) stagedReferences.delete(image)
      }
      setError(message)
    } finally {
      draft.set({ sending: false })
      composerModes.sending(id, false)
    }
  }
  /** ↑ on the first line brings every queued input back into the editor to edit and send again. */
  async function recall() {
    if (loading || draft.get().sending || id === undefined || queued.length === 0) return
    draft.set({ sending: true, error: undefined })
    try {
      const recalled = await recallQueued(api, id, queued)
      restore(recalledText(draft.get().text, recalled))
      setImages((current) => [...current, ...recalled.flatMap((input) => input.images)])
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      draft.set({ sending: false })
    }
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // The offered mode's latest control, not the view's snapshot: a provider may replace its toggle with the same key.
    const control = legacy ? undefined : (composerModes.mode(id) ?? mode)?.control?.key
    if (control && !sending && !event.nativeEvent.isComposing && modeKeyMatches(event, control)) {
      event.preventDefault()
      control.toggle()
      return
    }
    if (event.key === 'Tab' && !legacy && modes.ids.length > 0 && !sending) {
      const popup = event.currentTarget.getAttribute('aria-expanded') === 'true'
      const pressed = {
        key: event.key,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        isComposing: event.nativeEvent.isComposing,
        defaultPrevented: event.isDefaultPrevented(),
      }
      if (cyclesMode(pressed, popup)) {
        event.preventDefault()
        chooseMode(id, nextMode(modes.selected, modes.ids))
        return
      }
    }
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowUp' && !target && queued.length > 0) {
      const { value, selectionStart } = event.currentTarget
      if (!atFirstLine(value, selectionStart)) return
      event.preventDefault()
      // oxlint-disable-next-line typescript/no-floating-promises -- recall catches failures and displays them in the draft's error state.
      void recall()
      return
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    // A touch keyboard's return key writes a new line; the send button, or a
    // hardware keyboard's Cmd/Ctrl+Enter (iPad with Magic Keyboard), sends.
    if (touchKeyboard() && !event.metaKey && !event.ctrlKey) return
    event.preventDefault()
    // oxlint-disable-next-line typescript/no-floating-promises -- send catches submission failures and displays them in the draft's error state.
    void send(event.altKey ? 'followUp' : 'steer')
  }

  return (
    // Only the shown conversation's composer takes typing shortcuts (Escape, Shift+Tab): they act on that conversation.
    <div
      data-composer-target={scoped === undefined ? 'conversation' : 'scope'}
      data-ui="composer"
      className={cn(
        column(dock),
        'pb-2 [&_form]:transition-[border-color] [&_form]:duration-300',
        mode &&
          '[&_form]:border-dashed [&_form]:border-brand/60 [&_form]:focus-within:border-brand/80',
      )}
    >
      <Inbox items={inbox} />
      <PromptInput
        className={cn(dragging && 'ring-2 ring-brand/60')}
        onSubmit={(event) => {
          event.preventDefault()
          // oxlint-disable-next-line typescript/no-floating-promises -- send catches submission failures and displays them in the draft's error state.
          void send()
        }}
      >
        <ImagePreviews
          images={images}
          files={files}
          disabled={loading || sending || reading}
          remove={(index) => setImages((current) => current.filter((_, i) => i !== index))}
          removeFile={(fileId) =>
            setFiles((current) => current.filter((file) => file.id !== fileId))
          }
        />
        <PromptInputTextarea
          autoFocus={!touchKeyboard()}
          readOnly={loading || sending}
          onPaste={(event) => void paste(event)}
          onDrop={(event) => void drop(event)}
          // Chrome on Android offers a keyboard's images (Gboard's screenshot chip, clipboard bar) only to a rich editor
          // and delivers them as a paste with the file; a plain textarea gets nothing.
          style={touchKeyboard() ? { WebkitUserModify: 'read-write' } : undefined}
          id={scoped === undefined ? 'composer-input' : `composer-input-${scoped}`}
          data-conversation={id}
          onChange={(event) => update(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            target?.placeholder ??
            (busy ? 'Steer the run, or queue a follow-up…' : 'Ask Ultimate to change something…')
          }
          value={text}
        />
        <PromptInputFooter className="@container">
          {/* The toolbar gives way first, so Send and the composer actions always stay in reach. */}
          <PromptInputTools className="overflow-hidden">
            <Slot name="composer.toolbar" variant="inline" />
          </PromptInputTools>
          <div className="flex max-w-full min-w-0 shrink-0 items-center gap-2">
            <span
              className={cn(
                'truncate font-mono text-[11px]',
                error || sendState.blocked ? 'text-error' : 'text-muted-foreground/70',
              )}
            >
              {error ??
                sendState.blocked ??
                (busy && !target ? (
                  <span className="pointer-coarse:hidden">
                    <Kbd>↵</Kbd> steer · <Kbd>{alt} ↵</Kbd> follow-up · <Kbd>esc</Kbd> stop
                  </span>
                ) : null)}
            </span>
            <label
              aria-label={upload ? 'Attach files' : 'Attach images'}
              className={cn(
                'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground pointer-coarse:size-9',
                (loading || sending || reading) &&
                  'pointer-events-none opacity-50 hover:bg-transparent',
              )}
              title={
                upload
                  ? `Attach files: images inline, others up to ${formatBytes(upload.maxBytes).replace('.0 ', ' ')}`
                  : 'Attach images'
              }
            >
              <PaperclipIcon className="size-4" />
              <input
                accept={upload ? undefined : imageMimeTypes.join(',')}
                className="sr-only"
                disabled={loading || sending || reading}
                multiple
                onChange={(event) => {
                  const picked = Array.from(event.target.files ?? [])
                  event.target.value = ''
                  // oxlint-disable-next-line typescript/no-floating-promises -- attach reports failures in the draft's error state.
                  void attach(picked)
                }}
                type="file"
              />
            </label>
            {!target && <Slot name="composer.actions" variant="inline" />}
            {busy && (
              <PromptInputSubmit
                mode="stop"
                onClick={() =>
                  void api.abort(id).catch((failure: Error) => setError(failure.message))
                }
                title="Stop (Esc)"
              />
            )}
            {sendState.shown && (
              <PromptInputSubmit
                disabled={!sendState.enabled}
                aria-label={sendState.label}
                title={sendState.title}
                className={loading ? 'bg-muted text-muted-foreground' : undefined}
              >
                {loading ? (
                  <LoaderCircleIcon className="size-4 motion-safe:animate-spin" />
                ) : SendIcon ? (
                  <SendIcon className="size-4" />
                ) : undefined}
              </PromptInputSubmit>
            )}
          </div>
        </PromptInputFooter>
      </PromptInput>
      {foldStatus ? (
        createPortal(<Slot name="composer.status" variant="inline" />, foldStatus)
      ) : (
        <div className="flex items-center gap-3 overflow-hidden pt-1.5 font-mono text-[11px] whitespace-nowrap text-muted-foreground empty:hidden">
          <Slot name="composer.status" variant="inline" />
        </div>
      )}
    </div>
  )
}
