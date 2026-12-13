/** The sidebar's points for other extensions' browser code. */
import type { ReactNode } from 'react'
import { AllProvided, definePoint } from '@/sdk'

export { useShell, useSidebarState } from './state.tsx'

/**
 * Rows nested under @ultimate's row (`inbox` lists its questions there); several extensions may provide it and their rows
 * show in discovery order. Input is @ultimate's conversation id.
 */
export const UnderUltimate = definePoint<number | undefined, ReactNode>('sidebar.under-ultimate')
/**
 * Rows nested under the row of conversation `id` (`threads` lists its open threads there); several extensions may provide
 * it and their rows show in discovery order. Input is the id of the conversation whose row they sit under.
 */
export const UnderSource = definePoint<number, ReactNode>('sidebar.under-source')
/**
 * Top-level conversations no section lists (`threads` names its threads and the stored side chats, `voice-live` the Voice
 * conversation; both nest under another row instead); several extensions may provide it and the sidebar takes the union.
 * Input is @ultimate's conversation id.
 */
export const Unlisted = definePoint<number | undefined, ReadonlySet<number>>('sidebar.unlisted')

/** The rows another extension nests under conversation `id`'s own row; nothing while none provides them. */
export function UnderRow({ id }: { id: number }) {
  return (
    <AllProvided input={id} point={UnderSource}>
      {(rows) => rows.filter((value) => value !== null && value !== undefined)}
    </AllProvided>
  )
}
