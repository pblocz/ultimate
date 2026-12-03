import { expect, it } from 'vitest'
import { composerModes, cyclesMode, nextMode } from '../../web/src/app/composer-modes.ts'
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

it('cycles Normal, then each mode, back to Normal', () => {
  const ids = ['side-chat', 'coding-workflow.branch']
  expect(nextMode(undefined, ids)).toBe('side-chat')
  expect(nextMode('side-chat', ids)).toBe('coding-workflow.branch')
  expect(nextMode('coding-workflow.branch', ids)).toBeUndefined()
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
  await composerModes.mode(7)!.send('hello')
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
