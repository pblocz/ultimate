import { PlayIcon, Volume2Icon, VolumeOffIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import {
  cn,
  defineWebExtension,
  useConnection,
  useDocOf,
  useEvents,
  useExtensionUiState,
} from '@/sdk'
import { MessagesDoc, emptyMessages } from '@ultimate/ext/messages/ui.tsx'
import { OverviewDoc } from '@ultimate/ext/conversations/ui.tsx'
import { useDefaultConversation } from '@ultimate/ext/subagents/ui.tsx'
import { SubmissionLanded } from '@ultimate/ext/workspaces/ui.tsx'
import { listener, sounds } from './cues.ts'
import type { Cue, Sound } from './cues.ts'
import * as tones from './tones.ts'

const playedKey = 'ultimate.sounds.played'

function useSettings() {
  const [muted, setMuted] = useExtensionUiState('muted', false)
  const [off, setOff] = useExtensionUiState<Sound[]>('off', [])
  const [volume, setVolume] = useExtensionUiState('volume', 0.8)
  return { muted, setMuted, off, setOff, volume, setVolume }
}

/**
 * Sounds `cue` in one tab only: every open tab sees the same event, and the first that may play claims it under a
 * lock, in this origin's storage. A tab nobody has clicked in yet may not play, so it leaves the event to another.
 */
async function claim(cues: readonly Cue[]) {
  if (!navigator.userActivation.hasBeenActive) return []
  return navigator.locks.request(playedKey, () => {
    const played: string[] = JSON.parse(localStorage.getItem(playedKey) ?? '[]')
    const fresh = cues.filter((cue) => !played.includes(cue.key))
    localStorage.setItem(
      playedKey,
      JSON.stringify([...played, ...fresh.map((cue) => cue.key)].slice(-100)),
    )
    return fresh
  })
}

/**
 * Watches @ultimate and sounds what it newly tells the user: a question, a finished answer,
 * a failed run, and each landing. Whatever it shows when this tab opens has been heard already.
 */
function Player() {
  const overview = useDocOf(1, OverviewDoc)
  const log = useDocOf(1, MessagesDoc)
  const { id: agent } = useDefaultConversation()
  const landings = useEvents({ events: [SubmissionLanded], limit: 20 })
  const { muted, off, volume } = useSettings()
  const [hear] = useState(listener)
  const catchingUp = useCatchingUp()
  useEffect(() => tones.setVolume(muted ? 0 : volume), [muted, volume])
  useEffect(() => {
    // Until the event feed has arrived, its whole history would come as news.
    if (!overview || agent === undefined || !landings) return
    const due = hear(
      {
        agent,
        row: overview.conversations[agent],
        messages: (log ?? emptyMessages).messages,
        landings: landings.map(({ id }) => ({ id })),
      },
      catchingUp(),
    ).filter((cue) => !muted && !off.includes(cue.sound))
    if (!due.length) return
    claim(due)
      .then(async (mine) => {
        for (const cue of mine) await tones.play(cue.sound)
      })
      .catch((error: unknown) => console.warn('Sound failed', error))
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `catchingUp` reads the time.
  }, [hear, overview, log, agent, landings, muted, off])
  return null
}

/** How long after the tab opens, shows again or reconnects its stream what arrives is taken as heard. */
const settleMs = 3000

/**
 * Whether what arrives now was heard already: while the tab is hidden or its stream is down, and for a moment after it
 * opens, shows again or reconnects, while the documents and the event feed catch up with what happened meanwhile.
 */
function useCatchingUp() {
  const connection = useConnection()
  const shown = useRef(Date.now())
  useEffect(() => {
    const update = () => {
      if (!document.hidden) shown.current = Date.now()
    }
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return () =>
    connection.status !== 'open' ||
    document.hidden ||
    Date.now() < Math.max(shown.current, connection.since) + settleMs
}

const preview = (sound: Sound) =>
  tones.play(sound).catch((error: unknown) => console.warn('Sound failed', error))

const row = 'flex h-8 items-center justify-between gap-2 px-2 text-[12px]'
const section = 'border-t border-border/70 pt-1'

/** The status-bar entry: sounds on or off, volume, and each notification cue. */
function Control() {
  const { muted, setMuted, off, setOff, volume, setVolume } = useSettings()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="Sounds"
          className={cn(
            '-mx-1 flex items-center gap-1.5 rounded-sm px-1 transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground',
            muted && 'text-muted-foreground/60',
          )}
          type="button"
        >
          {muted ? <VolumeOffIcon className="size-3" /> : <Volume2Icon className="size-3" />}
          sounds
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1 font-mono" side="top">
        <label className={cn(row, 'cursor-pointer')}>
          Sounds
          <Switch checked={!muted} onCheckedChange={(on) => setMuted(!on)} />
        </label>
        <label className={cn(row, muted && 'opacity-50')}>
          <span className="text-muted-foreground">Volume</span>
          <input
            aria-label="Volume"
            className="h-1 w-32 cursor-pointer accent-brand"
            disabled={muted}
            max={1}
            min={0}
            onChange={(event) => setVolume(Number(event.target.value))}
            step={0.05}
            type="range"
            value={volume}
          />
        </label>
        <div className={section}>
          {sounds.map(({ sound, label }) => (
            <div
              className={cn('flex h-7 items-center gap-2 px-2 text-[12px]', muted && 'opacity-50')}
              key={sound}
            >
              <label className="flex flex-1 cursor-pointer items-center gap-2">
                <Checkbox
                  checked={!off.includes(sound)}
                  disabled={muted}
                  onCheckedChange={(on) => {
                    setOff((previous) =>
                      on ? previous.filter((other) => other !== sound) : [...previous, sound],
                    )
                    // oxlint-disable-next-line typescript/no-floating-promises -- preview catches and logs playback failures.
                    if (on) void preview(sound)
                  }}
                />
                {label}
              </label>
              <button
                aria-label={`Play ${label}`}
                className="grid size-5 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                onClick={() => void preview(sound)}
                type="button"
              >
                <PlayIcon className="size-3" />
              </button>
            </div>
          ))}
          <div className="px-2 pt-0.5 pb-1 text-[11px] text-muted-foreground">
            Landings from any branch; other sounds from the default conversation
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default defineWebExtension({
  slots: {
    overlay: [Player],
    'statusline.right': [{ id: 'sounds.control', component: Control }],
  },
})
