import { FolderIcon } from 'lucide-react'
import { defineWebExtension, provide } from '@/sdk'
import { FilePreview } from '@ultimate/ext/coding-tools/ui.tsx'
import { FilesPanel } from './explorer.tsx'
import { PathControl, PathInlineCode } from './preview.tsx'

/** The path of a read, write or edit card as a control that opens its preview. */
function useFilePreview({ label, path }: { label: string; path: string }) {
  return <PathControl label={label} path={path} />
}

export default defineWebExtension({
  provides: [provide(FilePreview, useFilePreview)],
  inlineCode: PathInlineCode,
  // After the Git panel (2.6).
  panels: [{ id: 'files', title: 'Files', icon: FolderIcon, component: FilesPanel, order: 2.7 }],
  commands: [
    {
      id: 'file-preview.files',
      title: 'Show files',
      run: (context) => context.openPanel('files'),
    },
  ],
})
