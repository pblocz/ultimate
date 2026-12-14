import { defineWebExtension, provide } from '@/sdk'
import { FilePreview } from '@ultimate/ext/coding-tools/ui.tsx'
import { PathControl, PathInlineCode } from './preview.tsx'

/** The path of a read, write or edit card as a control that opens its preview. */
function useFilePreview({ label, path }: { label: string; path: string }) {
  return <PathControl label={label} path={path} />
}

export default defineWebExtension({
  provides: [provide(FilePreview, useFilePreview)],
  inlineCode: PathInlineCode,
})
