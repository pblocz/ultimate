import { BlocksIcon } from 'lucide-react'
import { useState } from 'react'
import { defineWebExtension, useAction, useDialog, useSystem, useUltimate } from '@/sdk'
import type { EntryRecord } from '@/sdk'
import { talkToCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import { FirstRun } from './pages.tsx'
import { ExtensionsPanel } from './panel.tsx'
import { firstRunDialog } from './parts.tsx'
import { StatusAction } from './refs.ts'

/**
 * Get ready, the status line's reminder about an undecided project, and the Extensions panel. Nothing here starts an
 * agent: the first input in @ultimate is the user's own.
 */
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

/** The project's own `.ultimate/` is there, and nobody decided yet: the Extensions panel holds the choice. */
function Undecided() {
  const project = useSystem()?.project
  const ui = useUltimate()
  if (!project?.config || project.decision !== null) return null
  return (
    <button
      className="-mx-1 flex items-center gap-1.5 rounded-sm px-1 transition-colors hover:bg-accent hover:text-foreground"
      onClick={() => ui.openPanel('extensions')}
      title="Decide on this project's setup."
      type="button"
    >
      project setup
    </button>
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
  slots: {
    overlay: [Onboarding],
    'statusline.right': [{ component: Undecided, phone: true }],
  },
  panels: [
    {
      id: 'extensions',
      title: 'Extensions',
      icon: BlocksIcon,
      component: ExtensionsPanel,
      order: 8,
    },
  ],
  commands: [
    {
      id: 'onboarding.extensions',
      title: 'Extensions…',
      run: (context) => context.openPanel('extensions'),
    },
    {
      id: 'onboarding.first-run',
      title: 'Get ready…',
      run: (context) => context.open(firstRunDialog),
    },
  ],
})
