/**
 * Coding tools for other extensions' browser code: the event each commit made through the bash tool records, the diff
 * rows the edit tool shows, and the point where an optional extension previews a file a card names.
 */
import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'
export { Committed } from './refs.ts'
export { Diff, parsePatch } from './diff.tsx'

/**
 * The control the read, write and edit cards show for the file they name, beside their toggle (`file-preview` provides
 * it), given the file's path and the label the card draws for it. Undefined while nothing previews a file, and the cards then
 * keep the header they have without it: one toggle that holds the path with the name and the facts.
 */
export const FilePreview = definePoint<{ path: string; label: string }, ReactNode | undefined>(
  'coding-tools.file-preview',
)
