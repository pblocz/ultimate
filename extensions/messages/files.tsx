/** Files in a message bubble and the Inbox question pane: media tiles and file rows from their handles. */
import { DownloadIcon, SquareArrowOutUpRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  FileImage,
  FileTypeIcon,
  FileVideo,
  fileMediaKind,
  fileTypeLabel,
} from '@/components/ai/file-view'
import { api, cn, formatBytes } from '@/sdk'
import { CheckAction, fileUrl } from '@ultimate/ext/files/ui.tsx'
import type { MessageFile } from './refs.ts'

/** Follow the file's download URL through a link of this document, as a click on an anchor does. */
function clickDownload(handle: string) {
  const link = document.createElement('a')
  link.href = fileUrl(handle, { download: true })
  link.download = ''
  link.click()
}

/** The refs a message tool result kept in its details, or undefined when it has none. */
export function filesOfDetails(details: unknown): MessageFile[] | undefined {
  const files = (details as { files?: unknown } | null | undefined)?.files
  return Array.isArray(files) && files.length > 0 ? (files as MessageFile[]) : undefined
}

/** The caption of a media tile: name, type label and size, with a download link and, for an image, an open link. */
function MediaTile({ file }: { file: MessageFile }) {
  const kind = fileMediaKind(file.mimeType)
  const url = fileUrl(file.handle)
  const meta = `${fileTypeLabel(file.mimeType)} · ${formatBytes(file.size)}`
  return (
    <figure
      className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border/70 bg-card"
      data-file-tile={kind}
    >
      <div className="flex aspect-video min-w-0 items-center justify-center overflow-hidden bg-black/40 [&_img]:max-h-full [&_video]:max-h-full">
        {kind === 'image' ? (
          <FileImage className="h-full w-full rounded-none" name={file.name} url={url} />
        ) : (
          <FileVideo
            className="h-full w-full rounded-none object-contain"
            name={file.name}
            url={url}
          />
        )}
      </div>
      <figcaption className="flex min-w-0 items-center gap-2 px-2.5 py-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className="truncate text-[12.5px] leading-4 font-medium text-foreground"
            title={file.name}
          >
            {file.name}
          </span>
          <span className="truncate text-[11px] leading-4 text-muted-foreground" title={meta}>
            {meta}
          </span>
        </span>
        {kind === 'image' && (
          <a
            aria-label="Open the image in a new tab"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
            href={url}
            rel="noopener"
            target="_blank"
            title="Open the image in a new tab"
          >
            <SquareArrowOutUpRightIcon aria-hidden="true" className="size-3.5" />
          </a>
        )}
        <a
          aria-label={`Download ${file.name}`}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          download
          href={fileUrl(file.handle, { download: true })}
          title={`Download ${file.name}`}
        >
          <DownloadIcon aria-hidden="true" className="size-3.5" />
        </a>
      </figcaption>
    </figure>
  )
}

/** One row of a file that is not a media type; its download control checks the file before it downloads. */
export function FileRow({
  file,
  gone,
  onGone,
}: {
  file: MessageFile
  gone: boolean
  onGone: (handle: string) => void
}) {
  const meta = `${fileTypeLabel(file.mimeType)} · ${formatBytes(file.size)}`
  return (
    <div
      className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border/70 bg-card px-3 py-2.5"
      data-file-gone={gone ? '' : undefined}
      data-file-row=""
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border/70 bg-secondary/40 text-muted-foreground">
        <FileTypeIcon className="size-4" mimeType={file.mimeType} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'truncate text-[12.5px] leading-4 font-medium',
            gone ? 'text-muted-foreground' : 'text-foreground',
          )}
          title={file.name}
        >
          {file.name}
        </span>
        <span
          className="truncate text-[11px] leading-4 text-muted-foreground"
          title={gone ? 'File no longer available' : meta}
        >
          {gone ? 'File no longer available' : meta}
        </span>
      </span>
      {!gone && (
        <button
          aria-label={`Download ${file.name}`}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          onClick={async () => {
            try {
              const { available } = await api.action(CheckAction, { handle: file.handle })
              if (available) clickDownload(file.handle)
              else onGone(file.handle)
            } catch {
              // A refused check gives no way to download the file, so the row shows it as gone.
              onGone(file.handle)
            }
          }}
          title={`Download ${file.name}`}
          type="button"
        >
          <DownloadIcon aria-hidden="true" className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** The files of a message: images and videos as media tiles, every other file as a row. */
export function MessageFiles({
  files,
  className,
}: {
  files?: readonly MessageFile[]
  className?: string
}) {
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set())
  if (!files?.length) return null
  const markGone = (handle: string) => setGone((current) => new Set(current).add(handle))
  const media = files.filter((file) => fileMediaKind(file.mimeType) !== undefined)
  const rows = files.filter((file) => fileMediaKind(file.mimeType) === undefined)
  return (
    <div className={cn('flex min-w-0 flex-col gap-2 px-3 py-2', className)} data-message-files="">
      {media.length > 0 && (
        <div className="grid min-w-0 grid-cols-2 gap-2 max-sm:grid-cols-1" data-file-tiles="">
          {media.map((file) => (
            <MediaTile file={file} key={file.handle} />
          ))}
        </div>
      )}
      {rows.map((file) => (
        <FileRow file={file} gone={gone.has(file.handle)} key={file.handle} onGone={markGone} />
      ))}
    </div>
  )
}
