import { GitForkIcon } from 'lucide-react'
import { ComposerModes, defineWebExtension, provide, useUltimate } from '@/sdk'
import type { EntryRecord } from '@/sdk'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { ModelTargetPoint } from '@ultimate/ext/models/ui.tsx'
import { Unlisted } from '@ultimate/ext/sidebar/ui.tsx'
import { BranchFolderPicker, useBranchMode, useBranchTarget } from './branchmode.tsx'
import { Conversations, Seen } from './sidebar.tsx'

/** The project's keeper conversation, which no sidebar list shows: the project bar stands for it. */
const keeperRows = new Set([ROOT_CONVERSATION_ID])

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
    sidebar: [{ component: Conversations, order: 100 }],
    overlay: [Seen],
  },
  provides: [
    provide(ComposerModes, useBranchMode),
    provide(ModelTargetPoint, useBranchTarget),
    provide(Unlisted, () => keeperRows),
  ],
  entries: {
    'lineage.branched': Branched,
  },
})
