/** The status-line column: desktop sections, phone row and More popover, ordered by the default layout map. */
import { EllipsisIcon } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { AllProvided, Slot, StatusTarget, useViewport } from '@/sdk'
import { StatusLineLayout } from './ui.tsx'

/** The default order of the status line's contributions, by id. */
const DEFAULT_LAYOUT: Readonly<Record<string, number>> = {
  'status-line.usage': 100,
  'pause.item': 200,
  'pause.play': 300,
  'automations.chip': 400,
  'mcp.chip': 500,
  'project-git.chip': 600,
  'push.bell': 700,
  'sounds.control': 800,
  'cloud.status': 900,
  'extensions.undecided': 1000,
  'limits.chip': 1100,
  'self.restart': 1200,
  'setup.issues': 1300,
  'status-line.connection': 1400,
  'self.rebuild': 1500,
  'self.build': 1600,
}

/** The default map with each provided map applied in discovery order; a later value wins an id. */
function mergeLayout(
  maps: readonly Readonly<Record<string, number>>[],
): Readonly<Record<string, number>> {
  const merged: Record<string, number> = { ...DEFAULT_LAYOUT }
  for (const map of maps) Object.assign(merged, map)
  return merged
}

/**
 * The status-line body: desktop left and right section slots, or the phone's target, phone sections and More popover.
 */
export function StatusLineColumn() {
  const phone = useViewport() === 'phone'
  return (
    <AllProvided input={null} point={StatusLineLayout}>
      {(maps) => {
        const layout = mergeLayout(maps)
        if (phone)
          return (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap">
                <StatusTarget />
                <Slot layout={layout} name="statusline.left" phone variant="inline" />
                <Slot layout={layout} name="statusline.right" phone variant="inline" />
              </div>
              <StatusMore layout={layout} />
            </>
          )
        return (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap">
              <Slot layout={layout} name="statusline.left" variant="inline" />
            </div>
            <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
              <Slot layout={layout} name="statusline.right" variant="inline" />
            </div>
          </>
        )
      }}
    </AllProvided>
  )
}

/** On a phone, the status-line items that don't fit the line: one per row, each still opening its own popover. */
function StatusMore({ layout }: { layout: Readonly<Record<string, number>> }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="More status"
          className="flex size-10 shrink-0 items-center justify-center rounded-sm transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground"
          type="button"
        >
          <EllipsisIcon className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex w-auto max-w-[calc(100vw-2rem)] flex-col items-start gap-2.5 px-3 py-2.5 font-mono text-[11.5px] whitespace-nowrap text-muted-foreground"
        side="top"
      >
        <Slot layout={layout} name="statusline.left" phone={false} variant="inline" />
        <Slot layout={layout} name="statusline.right" phone={false} variant="inline" />
      </PopoverContent>
    </Popover>
  )
}
