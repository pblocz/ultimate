/** Shared file views: an image, a video or a download panel from the handle URLs the caller passes. */
import { cn } from 'cn'
import {
  DownloadIcon,
  FileArchiveIcon,
  FileIcon,
  FileImageIcon,
  FileTextIcon,
  FileVideoIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { formatBytes } from '@/sdk/format.ts'

/** The six types that show inline; every other file shows the download panel. */
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm'])

const TYPE_LABELS: Record<string, string> = {
  'image/png': 'PNG image',
  'image/jpeg': 'JPEG image',
  'image/gif': 'GIF image',
  'image/webp': 'WebP image',
  'video/mp4': 'MP4 video',
  'video/webm': 'WebM video',
  'application/pdf': 'PDF document',
  'application/zip': 'ZIP archive',
}

/** The short type label from a MIME type, as a file row shows it: `PNG image`, `PDF document`, else `File`. */
export function fileTypeLabel(mimeType: string) {
  return TYPE_LABELS[mimeType] ?? 'File'
}

/** Whether the type shows inline as an image or a video; any other type shows the download panel. */
export function fileMediaKind(mimeType: string): 'image' | 'video' | undefined {
  if (IMAGE_TYPES.has(mimeType)) return 'image'
  if (VIDEO_TYPES.has(mimeType)) return 'video'
  return undefined
}

/** The icon for a file by its type, in the download panel and in a file row. */
export function FileTypeIcon({ mimeType, className }: { mimeType: string; className?: string }) {
  let Icon: LucideIcon = FileIcon
  if (mimeType.startsWith('image/')) Icon = FileImageIcon
  else if (mimeType.startsWith('video/')) Icon = FileVideoIcon
  else if (/zip|tar|gzip|compressed|7z|rar/.test(mimeType)) Icon = FileArchiveIcon
  else if (mimeType === 'application/pdf' || mimeType.startsWith('text/')) Icon = FileTextIcon
  return <Icon aria-hidden="true" className={className} />
}

/** The one line a media view shows when its element reports a load error. */
function Gone({ className }: { className?: string }) {
  return (
    <p className={cn('px-4 py-6 text-center text-sm text-muted-foreground', className)}>
      File no longer available
    </p>
  )
}

/**
 * An image from its inline URL: a click opens it full size in a dialog over the page. A load error replaces the
 * element with the line that says the file is gone.
 */
export function FileImage({
  url,
  name,
  className,
}: {
  url: string
  name: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Gone className={className} />
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          aria-label={`View ${name} full size`}
          className={cn(
            'flex max-h-[calc(94vh-3rem)] max-w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring',
            className,
          )}
          title={`View ${name} full size`}
          type="button"
        >
          <img
            alt={name}
            className="block max-h-[calc(94vh-3rem)] max-w-full object-contain"
            onError={() => setFailed(true)}
            src={url}
          />
        </button>
      </DialogTrigger>
      <DialogContent className="flex w-max max-w-[94vw] items-center justify-center border-none bg-transparent p-0 shadow-none sm:max-w-[94vw]">
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <DialogDescription className="sr-only">{`Full view of ${name}`}</DialogDescription>
        <img alt={name} className="block max-h-[94vh] max-w-[94vw] object-contain" src={url} />
      </DialogContent>
    </Dialog>
  )
}

/**
 * A video from its inline URL, with the browser's controls. Only its metadata loads until the user plays it, so a
 * large video does not stream in full on open. A load error replaces the element with the line that says the file
 * is gone.
 */
export function FileVideo({
  url,
  name,
  className,
}: {
  url: string
  name: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Gone className={className} />
  return (
    <video
      aria-label={name}
      className={cn('block max-h-[calc(94vh-3rem)] max-w-full rounded-sm bg-black', className)}
      controls
      onError={() => setFailed(true)}
      preload="metadata"
      src={url}
    />
  )
}

/**
 * The download panel of a file that shows no inline content: the file icon, its name, its type and size, and a
 * `Download <name>` link to the download URL.
 */
export function FileDownload({
  url,
  name,
  mimeType,
  size,
  className,
}: {
  url: string
  name: string
  mimeType: string
  size: number
  className?: string
}) {
  return (
    <div
      className={cn('flex min-w-0 flex-col items-center gap-2 px-6 py-8 text-center', className)}
      data-ui="file-download"
    >
      <span className="flex size-12 items-center justify-center rounded-lg border border-border/80 bg-card text-muted-foreground">
        <FileTypeIcon className="size-6" mimeType={mimeType} />
      </span>
      <p className="max-w-full truncate text-sm font-medium text-foreground" title={name}>
        {name}
      </p>
      <p className="text-xs text-muted-foreground">
        {`${fileTypeLabel(mimeType)} · ${formatBytes(size)}`}
      </p>
      <a
        className="mt-1 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-brand-foreground transition-colors outline-none hover:bg-brand/90 focus-visible:ring-1 focus-visible:ring-ring"
        download
        href={url}
      >
        <DownloadIcon aria-hidden="true" className="size-3.5" />
        {`Download ${name}`}
      </a>
    </div>
  )
}

/**
 * A file drawn from its inline and download URLs: an image or a video inline, or the download panel for any other
 * type. The caller passes the URLs, so the view imports no extension.
 */
export function FileView({
  inlineUrl,
  downloadUrl,
  name,
  mimeType,
  size,
  className,
}: {
  inlineUrl: string
  downloadUrl: string
  name: string
  mimeType: string
  size: number
  className?: string
}) {
  const kind = fileMediaKind(mimeType)
  if (kind === 'image') return <FileImage className={className} name={name} url={inlineUrl} />
  if (kind === 'video') return <FileVideo className={className} name={name} url={inlineUrl} />
  return (
    <FileDownload
      className={className}
      mimeType={mimeType}
      name={name}
      size={size}
      url={downloadUrl}
    />
  )
}
