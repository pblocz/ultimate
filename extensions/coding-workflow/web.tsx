/** The coding project tree, branch rows, and coding onboarding. */
import { ComposerModes, defineWebExtension, LandingMark, provide } from '@/sdk'
import { ModelTargetPoint } from '@ultimate/ext/models/ui.tsx'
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
  ],
  commands: onboardingCommands,
})
