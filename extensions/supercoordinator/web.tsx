import {
  api,
  defineWebExtension,
  ErrorReport,
  insertIntoComposer,
  provide,
  useUltimate,
  WaitingQuestions,
} from '@/sdk'
import { OpenCoordinatorAction, talkToCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import { ConversationsListed } from '@ultimate/ext/conversations/ui.tsx'
import { UltimateWordmark, useWaitingQuestions } from './shortcut.tsx'
import { UltimateSidebarRow, useUltimateListed } from './ultimate-row.tsx'

/** Put a report in the coordinator's draft, without sending it. */
function useErrorReport() {
  const { switchConversation, showSurface, focusComposer } = useUltimate()
  return {
    title: 'Debug with @ultimate',
    send: (report: string) =>
      void api
        .action(OpenCoordinatorAction, null)
        .then((id) => {
          insertIntoComposer(id, report)
          showSurface('agent')
          switchConversation(id)
          requestAnimationFrame(focusComposer)
        })
        .catch((error: unknown) => console.error('Could not open the coordinator', error)),
  }
}

export default defineWebExtension({
  slots: {
    'titlebar.brand': [UltimateWordmark],
    'sidebar.header': [{ id: 'supercoordinator.ultimate-row', component: UltimateSidebarRow }],
  },
  provides: [
    provide(ErrorReport, useErrorReport),
    provide(WaitingQuestions, useWaitingQuestions),
    provide(ConversationsListed, useUltimateListed),
  ],
  commands: [
    { id: 'subagents.ultimate', title: 'Talk to @ultimate', keys: 'mod+0', run: talkToCoordinator },
  ],
})
