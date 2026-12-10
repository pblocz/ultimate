import { defineWebExtension, provide } from '@/sdk'
import { OpenLatest, OrdinaryConversations, useChatIds } from './ordinary.tsx'
import { PinnedConversations } from './pinned.tsx'
import { Unlisted } from './ui.tsx'

export default defineWebExtension({
  slots: {
    sidebar: [{ component: OrdinaryConversations, order: 200 }],
    // The coding workflow's tree draws this slot between the automations and In flight; see `pinned.tsx`.
    'sidebar.top': [{ component: PinnedConversations, order: 0 }],
    overlay: [OpenLatest],
  },
  // Other sidebar sections (the coding workflow's project tree) leave the ordinary conversations to this list.
  provides: [provide(Unlisted, useChatIds)],
})
