import { SettingsIcon } from 'lucide-react'
import { defineWebExtension } from '@/sdk'
import { SettingsPage } from './page.tsx'
import { openSettings, SETTINGS_SURFACE } from './ui.tsx'

/**
 * One full-screen page for the settings, after the built-in surfaces so the existing `mod+1…9` keys stay where they
 * are. Every section comes from the extension that owns it; ⌘K **Open settings** shows the page with no section open.
 */
export default defineWebExtension({
  surfaces: [
    {
      id: SETTINGS_SURFACE,
      title: 'Settings',
      icon: SettingsIcon,
      description: 'Every setting in one place, each section from the extension that owns it',
      order: 80,
      component: SettingsPage,
    },
  ],
  commands: [
    { id: 'settings.open', title: 'Open settings', run: (context) => openSettings(context) },
  ],
})
