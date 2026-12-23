import { defineWebExtension, provide, useSystem, useUltimate } from '@/sdk'
import { openSettings, SettingsSection } from '@ultimate/ext/settings/ui.tsx'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { ExtensionsSection } from './panel.tsx'

/** The Extensions section: its title, how many are on, and the body that lists them and writes the switches. */
export function useExtensionsSection(): Section {
  const system = useSystem()
  const all = system?.extensions ?? []
  const on = all.filter((extension) => extension.enabled).length
  return {
    id: 'extensions',
    title: 'Extensions',
    ...(system ? { summary: `${on} on · ${all.length - on} available` } : {}),
    body: ExtensionsSection,
  }
}

/** The project's own `.ultimate/` is there, and nobody decided yet: the Extensions section holds the choice. */
function Undecided() {
  const project = useSystem()?.project
  const ui = useUltimate()
  if (!project?.config || project.decision !== null) return null
  return (
    <button
      className="-mx-1 flex items-center gap-1.5 rounded-sm px-1 transition-colors hover:bg-accent hover:text-foreground"
      onClick={() => openSettings(ui, 'extensions')}
      title="Decide on this project's setup."
      type="button"
    >
      project setup
    </button>
  )
}

/**
 * The Extensions section of the Settings page, and the status line's reminder about an undecided project. Nothing here
 * starts an agent: the section writes settings and reloads the extensions that read them.
 */
export default defineWebExtension({
  provides: [provide(SettingsSection, useExtensionsSection)],
  slots: {
    'statusline.right': [{ id: 'extensions.undecided', component: Undecided, phone: true }],
  },
  commands: [
    {
      id: 'extensions.open',
      title: 'Extensions…',
      run: (context) => openSettings(context, 'extensions'),
    },
  ],
})
