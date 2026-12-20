/** The preview of a file: the path on a tool card and a path in a message open it, and the dialog shows the file. */
import { CheckIcon, CopyIcon, FileTextIcon, SquareArrowOutUpRightIcon, XIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { CodeBlock, languageFromPath } from '@/components/ai/code-block'
import { Shimmer } from '@/components/ai/shimmer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { errorMessage, formatBytes, useAction, useCopy } from '@/sdk'
import { isFilePath } from './path.ts'
import { ReadAction } from './refs.ts'
import type { FileRead } from './refs.ts'

const lines = (count: number) => `${count} line${count === 1 ? '' : 's'}`

/** How many lines `text` holds: an empty file has none, and a last line without its newline still counts. */
function lineCount(text: string) {
  if (!text) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}

const CONTROL =
  'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring'

/**
 * Show `image` in a new tab, alone at its own size. Chrome refuses a top-level `data:` URL, so the image travels as a
 * blob of its own type; the browser's image view then gives zoom and save. The URL stays valid until the new tab has
 * loaded the image; a blocked tab has no reader, so its URL is revoked at once.
 */
function openImageInNewTab(image: { data: string; mimeType: string }): void {
  const bytes = Uint8Array.from(atob(image.data), (char) => char.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: image.mimeType }))
  const tab = window.open(url, '_blank')
  if (!tab) {
    URL.revokeObjectURL(url)
    return
  }
  tab.opener = null
  tab.addEventListener('load', () => URL.revokeObjectURL(url), { once: true })
}

/**
 * The dialog's content for a read result: the path, its line count and size, a copy control, and the text with its
 * line numbers; an image with a control to open it in a new tab; or the one line that says why there is no text.
 * `shown` is how the header names the path: the shortened one a card draws, while the read uses the path itself.
 */
function PreviewBody({
  path,
  shown = path,
  value,
  failed,
  onClose,
}: {
  path: string
  shown?: string
  value: FileRead | undefined
  failed: Error | undefined
  onClose: () => void
}) {
  const { copied, copy } = useCopy()
  // A read that fails after it answered is shown as the failure: what the file held then may be gone now.
  const text =
    !failed && value && (value.state === 'text' || value.state === 'cut') ? value.text : undefined
  const cut = value?.state === 'cut'
  const image = !failed && value?.state === 'image' ? value : undefined
  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/80 px-3 py-2 text-[12px]">
        <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-mono text-foreground" title={path}>
          {shown}
        </span>
        {text !== undefined && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {lines(lineCount(text))}
            {cut ? '+' : ''}
          </span>
        )}
        {value && value.state !== 'missing' && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {formatBytes(value.size)}
          </span>
        )}
        {text !== undefined && (
          <button
            aria-label={cut ? 'Copy the preview' : 'Copy the file'}
            className={CONTROL}
            onClick={() => copy(text)}
            title={cut ? 'Copy the 256 KB the preview shows' : 'Copy the whole file'}
            type="button"
          >
            {copied ? (
              <CheckIcon className="size-3 text-success" />
            ) : (
              <CopyIcon className="size-3" />
            )}
          </button>
        )}
        {image && (
          <button
            aria-label="Open the image in a new tab"
            className={CONTROL}
            onClick={() => openImageInNewTab(image)}
            title="Open the image in a new tab"
            type="button"
          >
            <SquareArrowOutUpRightIcon className="size-3.5" />
          </button>
        )}
        <button
          aria-label="Close the preview"
          className={CONTROL}
          onClick={onClose}
          title="Close the preview"
          type="button"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
      <div className="min-h-0 overflow-auto">
        {failed ? (
          <p className="px-3 py-2 text-muted-foreground">
            {`Could not read ${shown} · ${errorMessage(failed)}`}
          </p>
        ) : !value ? (
          <div className="px-3 py-2">
            <Shimmer>reading the file…</Shimmer>
          </div>
        ) : value.state === 'missing' ? (
          <p className="px-3 py-2 text-muted-foreground">{`No file at ${shown}`}</p>
        ) : value.state === 'binary' ? (
          <p className="px-3 py-2 text-muted-foreground">{`Not a text file · ${formatBytes(value.size)}`}</p>
        ) : value.state === 'image-large' ? (
          <p className="px-3 py-2 text-muted-foreground">Image larger than 32 MB</p>
        ) : value.state === 'image' ? (
          <img
            alt={shown}
            className="block max-h-[calc(94vh-3rem)] max-w-full object-contain"
            src={`data:${value.mimeType};base64,${value.data}`}
          />
        ) : (
          <>
            {value.state === 'cut' && (
              <p className="border-b border-border/80 px-3 py-1.5 text-[11px] text-muted-foreground">
                {`Showing the first 256 KB of ${formatBytes(value.size)}`}
              </p>
            )}
            <CodeBlock
              className="rounded-none border-none"
              code={value.text}
              language={languageFromPath(path)}
              showLineNumbers
            />
          </>
        )}
      </div>
    </div>
  )
}

/**
 * The preview panel of `path`: the read result of the file and the dialog's content.
 */
export function PreviewPanel({
  path,
  shown = path,
  onClose,
}: {
  path: string
  shown?: string
  onClose: () => void
}) {
  const read = useAction(ReadAction, { path })
  return (
    <PreviewBody
      failed={read.error}
      onClose={onClose}
      path={path}
      shown={shown}
      value={read.data}
    />
  )
}

/**
 * The preview of `path` over the conversation: Escape, a click outside it and its close control leave it, and focus
 * goes back to the control that opened it.
 */
function PreviewDialog({
  path,
  shown,
  opener,
  onClose,
}: {
  path: string
  shown?: string
  /** The control the dialog opened from, which takes the focus again when the dialog closes. */
  opener?: RefObject<HTMLButtonElement | null>
  onClose: () => void
}) {
  const read = useAction(ReadAction, { path })
  const image =
    !read.error && (read.data?.state === 'image' || read.data?.state === 'image-large')
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      open
    >
      <DialogContent
        className={
          image
            ? 'flex max-h-[94vh] w-max max-w-[94vw] flex-col gap-0 overflow-hidden p-0 sm:w-max sm:max-w-[94vw]'
            : 'flex max-h-[85vh] w-[94vw] flex-col gap-0 overflow-hidden p-0 sm:w-[80vw] sm:max-w-[72rem]'
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          opener?.current?.focus()
        }}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">{path}</DialogTitle>
        <DialogDescription className="sr-only">The text of this file.</DialogDescription>
        <PreviewBody
          failed={read.error}
          onClose={onClose}
          path={path}
          shown={shown}
          value={read.data}
        />
      </DialogContent>
    </Dialog>
  )
}

/** The path of a tool card as a control of its own: a click opens its preview and leaves the card as it is. */
export function PathControl({ path, label }: { path: string; label: string }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        className="flex h-8 min-w-0 cursor-pointer items-center rounded-sm font-mono text-muted-foreground outline-none hover:text-foreground hover:underline hover:decoration-dotted hover:underline-offset-2 focus-visible:ring-1 focus-visible:ring-ring"
        onClick={() => setOpen(true)}
        ref={button}
        title={`Preview ${path}`}
        type="button"
      >
        <span className="truncate">{label}</span>
      </button>
      {open && (
        <PreviewDialog onClose={() => setOpen(false)} opener={button} path={path} shown={label} />
      )}
    </>
  )
}

/**
 * A path written as inline code, made clickable: it keeps the code it was written with, underlined with dots. A span
 * that does not name a file keeps its code, so a task ID still reaches the chip another renderer draws.
 */
export function PathInlineCode({ code, core }: { code: string; core: ReactNode }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (!isFilePath(code)) return core
  return (
    <>
      <button
        className="inline cursor-pointer rounded-sm underline decoration-dotted underline-offset-2 outline-none hover:decoration-solid focus-visible:ring-1 focus-visible:ring-ring"
        data-file-path={code}
        onClick={() => setOpen(true)}
        ref={button}
        title={`Preview ${code}`}
        type="button"
      >
        {core}
      </button>
      {open && <PreviewDialog onClose={() => setOpen(false)} opener={button} path={code} />}
    </>
  )
}
