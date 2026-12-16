import { defineWebExtension, provide } from '@/sdk'
import { ConversationsListed } from '@ultimate/ext/conversations/ui.tsx'
import { SidebarColumn } from './column.tsx'
import { OpenLatest, OrdinaryConversations, useChatIds } from './ordinary.tsx'
import { PinnedConversations } from './pinned.tsx'
import { Seen } from './seen.tsx'
import { ProjectTitle } from './title.tsx'

export default defineWebExtension({
  slots: {
    sidebar: [{ component: SidebarColumn }],
    'sidebar.header': [{ id: 'sidebar.title', component: ProjectTitle }],
    'sidebar.main': [{ id: 'sidebar.pinned', component: PinnedConversations }],
    'sidebar.footer': [{ id: 'sidebar.chats', component: OrdinaryConversations }],
    overlay: [OpenLatest, Seen],
  },
  // The ordinary chats are the chat list's rows; other sidebar sections leave them to it.
  provides: [provide(ConversationsListed, useChatIds)],
})
