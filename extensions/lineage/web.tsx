import { GitForkIcon } from 'lucide-react'
import { ComposerModes, defineWebExtension, provide, useUltimate } from '@/sdk'
import type { EntryRecord } from '@/sdk'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { ModelTargetPoint } from '@ultimate/ext/models/ui.tsx'
import { BranchFolderPicker, useBranchMode, useBranchTarget } from './branchmode.tsx'
import { HistoryContribution, InFlightContribution } from './sidebar.tsx'

/** A branch started from this conversation: a quiet divider, never a model message. */
function Branched({ entry }: { entry: EntryRecord }) {
  const { switchConversation } = useUltimate()
  const { branch, intent } = entry.data as { branch: number; intent: string }
  return (
    <button
      className="flex w-full min-w-0 cursor-pointer items-center gap-3 font-mono text-[11px] text-muted-foreground/70 before:h-px before:flex-1 before:bg-border/70 after:h-px after:flex-1 after:bg-border/70 hover:text-foreground"
      data-lineage-branched={branch}
      onClick={() => switchConversation(branch)}
      title={`Open #${branch}`}
      type="button"
    >
      <span className="flex max-w-[70%] min-w-0 items-center gap-1.5">
        <GitForkIcon className="size-3 shrink-0" />
        <span className="shrink-0">Branched →</span>
        <ConversationRef id={branch} title={intent} />
      </span>
    </button>
  )
}

export default defineWebExtension({
  slots: {
    'composer.toolbar': [{ component: BranchFolderPicker, order: -1 }],
    'sidebar.main': [{ id: 'lineage.in-flight', component: InFlightContribution }],
    'sidebar.footer': [{ id: 'lineage.history', component: HistoryContribution }],
  },
  provides: [
    provide(ComposerModes, useBranchMode),
    provide(ModelTargetPoint, useBranchTarget),
  ],
  entries: {
    'lineage.branched': Branched,
  },
})
