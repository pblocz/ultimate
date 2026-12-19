import { defineWebExtension } from '@/sdk'
import { SummaryModelDialog, summaryModelDialog } from './dialogs.tsx'
import { SummaryAction } from './summary-entry.tsx'
import { MentionLink } from './mention.tsx'
import { Seen } from './seen.tsx'
import { ConversationSummaryLine } from './sidebar.tsx'
import { Woken } from './woken.tsx'

export default defineWebExtension({
  link: MentionLink,
  entries: {
    'conversations.identity': () => null,
    // Kept stored entry name: old transcripts keep rendering the divider with lineage disabled.
    'lineage.woken': Woken,
    'conversations.title-changed': SummaryAction,
    'conversations.feature-changed': SummaryAction,
    'conversations.intent-summarized': SummaryAction,
    'conversations.summarized': SummaryAction,
    'conversations.assessed': SummaryAction,
    'conversations.summary-discarded': SummaryAction,
  },
  slots: {
    overlay: [SummaryModelDialog, Seen],
    'sidebar.main': [{ id: 'conversations.summary', component: ConversationSummaryLine }],
  },
  commands: [
    {
      id: 'conversations.summary-model',
      title: 'Summary model…',
      group: 'Conversations',
      run: (actions) => actions.open(summaryModelDialog),
    },
  ],
})
