/** The preview of a file: the path on a tool card and a path in a message open it, and the dialog shows the file. */
import { CheckIcon, CopyIcon, FileTextIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { CodeBlock, languageFromPath } from '@/components/ai/code-block'
import { Shimmer } from '@/components/ai/shimmer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { formatBytes, useAction, useCopy } from '@/sdk'
import { isFilePath } from './path.ts'
import { ReadAction } from './refs.ts'

const lines = (count: number) => `${count} line${count === 1 ? '' : 's'}`

/** How many lines `text` holds: an empty file has none, and a last line without its newline still counts. */
function lineCount(text: string) {
  if (!text) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}

const CONTROL =
  'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring'

/**
 * The dialog's content: the path, its line count and size, a copy control, and the text with its line numbers; or the
 * one line that says why there is no text. `shown` is how the header names the path: the shortened one a card draws,
 * while the read uses the path itself.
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
  const read = useAction(ReadAction, { path }).data
  const { copied, copy } = useCopy()
  const text = read && (read.state === 'text' || read.state === 'cut') ? read.text : undefined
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
            {read?.state === 'cut' ? '+' : ''}
          </span>
        )}
        {read && read.state !== 'missing' && (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {formatBytes(read.size)}
          </span>
        )}
        {text !== undefined && (
          <button
            aria-label="Copy the file"
            className={CONTROL}
            onClick={() => copy(text)}
            title="Copy the whole file"
            type="button"
          >
            {copied ? (
              <CheckIcon className="size-3 text-success" />
            ) : (
              <CopyIcon className="size-3" />
            )}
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
        {!read ? (
          <div className="px-3 py-2">
            <Shimmer>reading the file…</Shimmer>
          </div>
        ) : read.state === 'missing' ? (
          <p className="px-3 py-2 text-muted-foreground">{`No file at ${shown}`}</p>
        ) : read.state === 'binary' ? (
          <p className="px-3 py-2 text-muted-foreground">{`Not a text file · ${formatBytes(read.size)}`}</p>
        ) : (
          <>
            {read.state === 'cut' && (
              <p className="border-b border-border/80 px-3 py-1.5 text-[11px] text-muted-foreground">
                {`Showing the first 256 KB of ${formatBytes(read.size)}`}
              </p>
            )}
            <CodeBlock
              className="rounded-none border-none"
              code={read.text}
              language={languageFromPath(path)}
              showLineNumbers
            />
          </>
        )}
      </div>
    </div>
  )
}

/** The preview of `path` over the conversation: Escape, a click outside it and its close control leave it. */
export function PreviewDialog({
  path,
  shown,
  onClose,
}: {
  path: string
  shown?: string
  onClose: () => void
}) {
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      open
    >
      <DialogContent
        className="flex max-h-[85vh] w-[94vw] flex-col gap-0 overflow-hidden p-0 sm:w-[80vw] sm:max-w-[72rem]"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">{path}</DialogTitle>
        <DialogDescription className="sr-only">The text of this file.</DialogDescription>
        <PreviewPanel onClose={onClose} path={path} shown={shown} />
      </DialogContent>
    </Dialog>
  )
}

/** The path of a tool card as a control of its own: a click opens its preview and leaves the card as it is. */
export function PathControl({ path, label }: { path: string; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="min-w-0 cursor-pointer truncate rounded-sm font-mono text-muted-foreground outline-none hover:text-foreground hover:underline hover:decoration-dotted hover:underline-offset-2 focus-visible:ring-1 focus-visible:ring-ring"
        onClick={() => setOpen(true)}
        title={`Preview ${path}`}
        type="button"
      >
        {label}
      </button>
      {open && <PreviewDialog onClose={() => setOpen(false)} path={path} shown={label} />}
    </>
  )
}

/**
 * A path written as inline code, made clickable: it keeps the code it was written with, underlined with dots. A span
 * that does not name a file keeps its code, so a task ID still reaches the chip another renderer draws.
 */
export function PathInlineCode({ code, core }: { code: string; core: ReactNode }) {
  const [open, setOpen] = useState(false)
  if (!isFilePath(code)) return core
  return (
    <>
      <button
        className="inline cursor-pointer rounded-sm underline decoration-dotted underline-offset-2 outline-none hover:decoration-solid focus-visible:ring-1 focus-visible:ring-ring"
        data-file-path={code}
        onClick={() => setOpen(true)}
        title={`Preview ${code}`}
        type="button"
      >
        {core}
      </button>
      {open && <PreviewDialog onClose={() => setOpen(false)} path={code} />}
    </>
  )
}
