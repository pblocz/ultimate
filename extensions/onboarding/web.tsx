import { useState } from 'react'
import { defineWebExtension, useAction, useDialog, useUltimate } from '@/sdk'
import type { EntryRecord } from '@/sdk'
import { talkToCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import { FirstRun } from './pages.tsx'
import { StatusAction } from './refs.ts'

/** ⌘K Get ready…: the first run again, whatever the recorded state. */
const firstRunDialog = 'onboarding.first-run'

/** Get ready. Nothing here starts an agent: the first input in @ultimate is the user's own. */
function Onboarding() {
  const status = useAction(StatusAction)
  const ui = useUltimate()
  const [finished, setFinished] = useState(false)
  // ⌘K Get ready… opens the first run again, whatever the recorded state.
  const [again, setAgain] = useDialog(firstRunDialog)
  return (
    <FirstRun
      // A test drive of the page sets `navigator.webdriver`; a person on a preview does not.
      open={again || (!navigator.webdriver && status.data?.firstRun === true && !finished)}
      onClosed={() => ui.focusComposer()}
      onDone={async () => {
        setFinished(true)
        setAgain(false)
        // Continue opens @ultimate empty, focused: what it reads first is the user's own first input.
        await talkToCoordinator(ui).catch(() => {
          // No standing @ultimate, as with the supercoordinator off: the view stays where it is. The first run is
          // recorded either way.
        })
      }}
    />
  )
}

type Choice = { card: string; summary: string; toolCallId: string }
/**
 * `onboarding.choice`: the answer to a setup card. The cards went with the coding onboarding; what was chosen stays a
 * plain record of the transcript, with no control.
 */
function ChoiceCard({ entry }: { entry: EntryRecord }) {
  const data = entry.data as Choice
  return (
    <section className="rounded-md border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
      <span className="font-mono">Setup choice · {data.card}</span>
      <p className="mt-1 text-foreground/85">{data.summary}</p>
    </section>
  )
}

export default defineWebExtension({
  entries: {
    'onboarding.choice': ChoiceCard,
  },
  slots: { overlay: [Onboarding] },
  commands: [
    {
      id: 'onboarding.first-run',
      title: 'Get ready…',
      run: (context) => context.open(firstRunDialog),
    },
  ],
})
