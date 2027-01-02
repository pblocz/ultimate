/** The preview of a file: the path on a tool card and a path in a message open it, and the dialog shows the file. */
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  SquareArrowOutUpRightIcon,
  XIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { CodeBlock, languageFromPath } from '@/components/ai/code-block'
import { FileView, fileMediaKind } from '@/components/ai/file-view'
import { Shimmer } from '@/components/ai/shimmer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { fileUrl } from '@ultimate/ext/files/ui.tsx'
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
 * The dialog's content for a read result: the path, its line count and size, a copy control, a download control and
 * the text with its line numbers; an image or a video from the handle URL, with a control to open an image in a new
 * tab; the download panel for any other file; or the one line that says why there is no content.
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
  const readable =
    !failed && value && value.state !== 'missing' && value.state !== 'protected' ? value : undefined
  const text = readable?.state === 'text' || readable?.state === 'cut' ? readable.text : undefined
  const cut = readable?.state === 'cut'
  // Stryker disable next-line ConditionalExpression: a text or cut file has no mimeType, so fileMediaKind(undefined) is undefined too
  const binary = readable?.state === 'binary' ? readable : undefined
  const handle = readable?.handle
  const media = binary ? fileMediaKind(binary.mimeType) : undefined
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
        {readable && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {formatBytes(readable.size)}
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
        {media === 'image' && handle && (
          <a
            aria-label="Open the image in a new tab"
            className={CONTROL}
            href={fileUrl(handle)}
            rel="noopener"
            target="_blank"
            title="Open the image in a new tab"
          >
            <SquareArrowOutUpRightIcon className="size-3.5" />
          </a>
        )}
        {handle && (
          <a
            aria-label="Download the file"
            className={CONTROL}
            download
            href={fileUrl(handle, { download: true })}
            title="Download the file"
          >
            <DownloadIcon className="size-3.5" />
          </a>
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
        ) : value.state === 'protected' ? (
          <p className="px-3 py-2 text-muted-foreground">This file is protected</p>
        ) : value.state === 'binary' ? (
          <FileView
            downloadUrl={fileUrl(value.handle, { download: true })}
            inlineUrl={fileUrl(value.handle)}
            mimeType={value.mimeType}
            name={value.name}
            size={value.size}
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
 * goes back to the control that opened it. The Files panel opens it from a file row too.
 */
export function PreviewDialog({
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
  const media =
    !read.error && read.data?.state === 'binary' ? fileMediaKind(read.data.mimeType) : undefined
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      open
    >
      <DialogContent
        className={
          media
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
        <DialogDescription className="sr-only">A preview of this file.</DialogDescription>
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
