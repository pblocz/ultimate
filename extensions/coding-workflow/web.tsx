/** The coding project tree, branch rows, and coding onboarding. */
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { ComposerModes, defineWebExtension, LandingMark, provide } from '@/sdk'
import { ModelTargetPoint } from '@ultimate/ext/models/ui.tsx'
import { Unlisted } from '@ultimate/ext/sidebar/ui.tsx'
import { BranchFolderPicker, useBranchMode, useBranchTarget } from './branchmode.tsx'
import { useLandingMark } from './landing-mark.tsx'
import {
  NoGit,
  onboardingCommands,
  onboardingEntries,
  onboardingProvides,
  StartComposer,
} from './onboarding.tsx'
import { Conversations, Seen } from './sidebar.tsx'

/** The project's keeper conversation, which no sidebar list shows: the project bar stands for it. */
const keeperRows = new Set([ROOT_CONVERSATION_ID])

export default defineWebExtension({
  composer: StartComposer,
  entries: onboardingEntries,
  slots: {
    'composer.toolbar': [{ component: BranchFolderPicker, order: -1 }],
    sidebar: [{ component: Conversations, order: 100 }],
    overlay: [Seen],
    'statusline.right': [{ component: NoGit, phone: true, order: -1 }],
  },
  provides: [
    ...onboardingProvides,
    provide(ComposerModes, useBranchMode),
    provide(LandingMark, useLandingMark),
    provide(ModelTargetPoint, useBranchTarget),
    provide(Unlisted, () => keeperRows),
  ],
  commands: onboardingCommands,
})
