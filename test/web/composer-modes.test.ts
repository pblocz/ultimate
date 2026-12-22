import { expect, it } from 'vitest'
import {
  composerModes,
  cyclesMode,
  modeKeyMatches,
  nextMode,
} from '../../web/src/app/composer-modes.ts'
import type { ComposerMode } from '../../web/src/sdk/types.ts'

const tab = {
  key: 'Tab',
  shiftKey: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  isComposing: false,
  defaultPrevented: false,
}

it('cycles the mode on a bare Tab nothing else claimed', () => {
  expect(cyclesMode(tab, false)).toBe(true)
  // Shift+Tab stays the thinking level; other chords and IME composition keep their meaning.
  expect(cyclesMode({ ...tab, shiftKey: true }, false)).toBe(false)
  expect(cyclesMode({ ...tab, ctrlKey: true }, false)).toBe(false)
  expect(cyclesMode({ ...tab, isComposing: true }, false)).toBe(false)
  expect(cyclesMode({ ...tab, defaultPrevented: true }, false)).toBe(false)
  expect(cyclesMode({ ...tab, key: 'Enter' }, false)).toBe(false)
  // An open autocomplete or mention popup owns Tab.
  expect(cyclesMode(tab, true)).toBe(false)
})

it('matches a control key only on its physical key and exact modifiers', () => {
  const key = { code: 'KeyP', altKey: true }
  const event = { code: 'KeyP', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false }
  expect(modeKeyMatches(event, key)).toBe(true)
  expect(modeKeyMatches({ ...event, code: 'KeyQ' }, key)).toBe(false)
  expect(modeKeyMatches({ ...event, altKey: false }, key)).toBe(false)
  expect(modeKeyMatches({ ...event, ctrlKey: true }, key)).toBe(false)
  expect(modeKeyMatches({ ...event, metaKey: true }, key)).toBe(false)
  expect(modeKeyMatches({ ...event, shiftKey: true }, key)).toBe(false)
  expect(modeKeyMatches({ ...event, altKey: false }, { code: 'KeyP' })).toBe(true)
  expect(modeKeyMatches(event, { code: 'KeyP' })).toBe(false)
})

it('cycles Normal, then each mode, back to Normal', () => {
  const ids = ['threads', 'lineage.branch']
  expect(nextMode(undefined, ids)).toBe('threads')
  expect(nextMode('threads', ids)).toBe('lineage.branch')
  expect(nextMode('lineage.branch', ids)).toBeUndefined()
  // A choice no longer offered goes back to Normal.
  expect(nextMode('gone', ids)).toBeUndefined()
})

const mode = (id: string, order: number, sent: string[] = []): ComposerMode => ({
  id,
  label: id,
  order,
  placeholder: `to ${id}`,
  hint: id,
  send: async (text) => sent.push(`${id}:${text}`),
})

it('sends to the chosen mode and never falls back when it goes away', async () => {
  const sent: string[] = []
  const heard: string[] = []
  const stop = composerModes.subscribe(7, () => heard.push('changed'))
  composerModes.offer(7, [mode('b', 20, sent), mode('a', 10, sent)])
  expect(composerModes.view(7).ids).toEqual(['a', 'b'])
  composerModes.select(7, 'b')
  expect(composerModes.view(7).mode?.placeholder).toBe('to b')
  await composerModes.mode(7)!.send('hello', [])
  expect(sent).toEqual(['b:hello'])

  // A provider rendering again with the same mode is no change for the editor.
  heard.length = 0
  composerModes.offer(7, [mode('a', 10, sent), mode('b', 20, sent)])
  expect(heard).toEqual([])

  // Its provider goes away: the choice stays, names what went away, and offers nothing to send to.
  composerModes.offer(7, [mode('a', 10, sent)])
  expect(composerModes.view(7)).toMatchObject({ selected: 'b', missing: 'b' })
  expect(composerModes.mode(7)).toBeUndefined()

  // While a send runs, the choice is locked.
  composerModes.select(7, 'a')
  composerModes.sending(7, true)
  composerModes.select(7, undefined)
  expect(composerModes.view(7).selected).toBe('a')
  composerModes.sending(7, false)
  composerModes.select(7, undefined)
  expect(composerModes.view(7).selected).toBeUndefined()
  stop()
})

it('refreshes the editor view when a mode’s hint, empty send or control changes', () => {
  const base = mode('c', 10)
  const id = 12
  composerModes.offer(id, [base])
  composerModes.select(id, 'c')
  const heard: string[] = []
  const stop = composerModes.subscribe(id, () => heard.push('changed'))
  composerModes.offer(id, [{ ...base, hint: 'other' }])
  expect(heard).toHaveLength(1)
  expect(composerModes.view(id).mode?.hint).toBe('other')
  const icon = () => null
  composerModes.offer(id, [{ ...base, hint: 'other', emptySend: { label: 'Start', icon } }])
  expect(composerModes.view(id).mode?.emptySend?.label).toBe('Start')
  composerModes.offer(id, [{ ...base, hint: 'other', emptySend: { label: 'Start' } }])
  expect(composerModes.view(id).mode?.emptySend?.icon).toBeUndefined()
  composerModes.offer(id, [
    {
      ...base,
      hint: 'other',
      control: { content: null, key: { code: 'KeyP', altKey: true, toggle: () => {} } },
    },
  ])
  expect(composerModes.view(id).mode?.control?.key?.code).toBe('KeyP')
  composerModes.offer(id, [
    {
      ...base,
      hint: 'other',
      control: { content: null, key: { code: 'KeyQ', altKey: true, toggle: () => {} } },
    },
  ])
  expect(composerModes.view(id).mode?.control?.key?.code).toBe('KeyQ')
  heard.length = 0
  composerModes.offer(id, [composerModes.view(id).mode!])
  expect(heard).toEqual([])
  stop()
})
