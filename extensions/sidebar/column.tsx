/** The sidebar column and the priority map of its three sections. */
import { AllProvided, Slot } from '@/sdk'
import { SidebarLayout } from './ui.tsx'

/** The default order of the sidebar's contributions, by id. */
export const DEFAULT_LAYOUT: Readonly<Record<string, number>> = {
  'sidebar.title': 100,
  'supercoordinator.ultimate-row': 200,
  'inbox.row': 300,
  'workspaces.lander': 400,
  'subagents.standing': 500,
  'automations.section': 600,
  'sidebar.pinned': 700,
  'lineage.in-flight': 800,
  'conversations.summary': 900,
  'lineage.history': 1000,
  'sidebar.chats': 1100,
}

/** The default map with each provided map applied in discovery order; a later value wins an id. */
export function mergeLayout(
  maps: readonly Readonly<Record<string, number>>[],
): Readonly<Record<string, number>> {
  const merged: Record<string, number> = { ...DEFAULT_LAYOUT }
  for (const map of maps) Object.assign(merged, map)
  return merged
}

/**
 * The sidebar column: the header, main and footer slots in that order, each contribution ordered by the merged
 * `sidebar.layout` map.
 */
export function SidebarColumn() {
  return (
    <AllProvided input={null} point={SidebarLayout}>
      {(maps) => {
        const layout = mergeLayout(maps)
        return (
          <div className="flex flex-1 flex-col" data-sidebar-column>
            <div className="flex flex-col gap-px" data-sidebar-region="header">
              <Slot layout={layout} name="sidebar.header" />
            </div>
            <div className="flex flex-1 flex-col gap-px" data-sidebar-region="main">
              <Slot layout={layout} name="sidebar.main" />
            </div>
            <div className="flex flex-col" data-sidebar-region="footer">
              <Slot layout={layout} name="sidebar.footer" />
            </div>
          </div>
        )
      }}
    </AllProvided>
  )
}
