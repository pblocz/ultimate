/**
 * Agents & model families: the section of the Settings page that shows each family with what runs on it, and the
 * actions that add a family or an agent definition.
 */
import { useAction } from '@/sdk'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { useFamilies } from '@ultimate/ext/models/ui.tsx'
import { AgentsOverview } from './overview.tsx'
import { DefinitionsAction } from './refs.ts'

/** What the section is: its title, how many definitions and families there are, and the body that edits them. */
export function useAgentsSection(): Section {
  const definitions = useAction(DefinitionsAction, null).data
  const families = useFamilies()
  const count = definitions?.definitions.length
  return {
    id: 'agents',
    title: 'Agents & model families',
    ...(count === undefined || !families
      ? {}
      : {
          summary: `${count} ${count === 1 ? 'definition' : 'definitions'} · ${families.families.length} families`,
        }),
    body: AgentsOverview,
  }
}
