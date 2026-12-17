import { defineWebExtension } from '@/sdk'
import { Picker, pickerDialog } from './picker.tsx'
import { OpeningBar, Rail } from './rail.tsx'

export default defineWebExtension({
  slots: {
    'shell.rail': Rail,
    overlay: [OpeningBar, Picker],
  },
  commands: [
    {
      id: 'projects.go',
      title: 'Go to project…',
      run: (context) => context.open(pickerDialog),
    },
  ],
})
