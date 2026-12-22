/** The sidebar's points for other extensions' browser code. */
import { definePoint } from '@/sdk'

export { usePins, useShell, useSidebarState } from './state.tsx'

/**
 * The priority map of the sidebar's contributions: contribution id → priority, lower first. A provider adds a new id
 * or overrides a built-in id; a later provider in discovery order wins an id. A contribution with no entry comes after
 * the mapped contributions of its section, in its own `order`.
 */
export const SidebarLayout = definePoint<null, Readonly<Record<string, number>>>('sidebar.layout')
