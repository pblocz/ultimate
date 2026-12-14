/** What the Inbox's own contributions show: the questions view a command asks for, from any surface. */
import { events } from '@/sdk'

/** The Inbox list's view, one per tab: every row, the open questions, or the notices and failed runs. */
export type InboxView = 'all' | 'questions' | 'alerts'

/** The row a link or a push wants shown, and the view a command asked for, held until the surface reads them. */
export const wanted: { row?: string; view?: InboxView } = {}

/** Shows the Inbox on the questions view, for ⌘K **Show open questions**: a mounted Inbox switches, else it starts there. */
export function showQuestions(showSurface: (id: string) => void) {
  wanted.view = 'questions'
  events.emit('inbox:view', 'questions')
  showSurface('inbox')
}
