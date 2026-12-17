import { expect, it } from 'vitest'
import { composerSend } from '../../web/src/app/composer-send.ts'
import type { ComposerMode } from '../../web/src/sdk/types.ts'

const Icon = () => null
const mode = (overrides: Partial<ComposerMode> = {}): ComposerMode => ({
  id: 'test.mode',
  label: 'Mode',
  placeholder: 'Write something…',
  hint: 'sends elsewhere',
  send: async () => {},
  ...overrides,
})
const base = { target: false, empty: false, loading: false, busy: false }

it('shows Send only for a draft it can send, and hides it while busy on an empty draft', () => {
  const empty = composerSend({ ...base, empty: true })
  expect(empty).toMatchObject({ shown: true, enabled: false, canSend: false })
  expect(empty.label).toBe('Send')
  expect(empty.title).toBe('Send (Enter)')

  // Busy hides Send on an empty Normal draft, leaving Stop alone.
  expect(composerSend({ ...base, empty: true, busy: true }).shown).toBe(false)
  // Busy keeps Send for a draft with text.
  expect(composerSend({ ...base, busy: true, empty: false }).title).toBe('Steer (Enter)')
  // A mode target sends instead of steering while busy.
  const target = mode()
  const sending = composerSend({ ...base, busy: true, mode: target, target: true })
  expect(sending.shown).toBe(true)
  expect(sending.title).toBe('Send (Enter)')
  // A busy conversation still shows an empty Send that the mode accepts.
  const emptySend = mode({ emptySend: { label: 'Start it' } })
  const starting = composerSend({ ...base, empty: true, busy: true, mode: emptySend, target: true })
  expect(starting.shown).toBe(true)
  expect(starting.enabled).toBe(true)
  expect(starting.canSend).toBe(true)
  expect(starting.label).toBe('Start it')
  expect(starting.title).toBe('Start it')
})

it('shows the loading and uploading labels and disables Send while loading, uploading, sending or reading', () => {
  const loading = composerSend({
    ...base,
    loading: true,
    empty: true,
    missing: 'Gone',
    modelBlocked: 'No model yet',
    mode: mode({ emptySend: { label: 'Start it' } }),
    target: true,
  })
  expect(loading.blocked).toBeUndefined()
  expect(loading.label).toBe('Loading conversation')
  expect(loading.title).toBe('Loading conversation')
  expect(loading.enabled).toBe(false)

  expect(composerSend({ ...base, uploading: true }).title).toBe('Uploading files…')
  for (const state of [
    { uploading: true },
    { sending: true },
    { reading: true },
    { loading: true },
  ]) {
    expect(composerSend({ ...base, ...state }).enabled).toBe(false)
  }
})

it('blocks a missing mode over every other reason, and the mode or model reason otherwise', () => {
  const missing = composerSend({
    ...base,
    missing: 'Gone',
    modelBlocked: 'No model yet',
    mode: mode({ blocked: 'Mode blocked' }),
  })
  expect(missing.blocked).toBe('Gone is not available here: choose where to send')
  expect(missing.enabled).toBe(false)

  expect(composerSend({ ...base, mode: mode({ blocked: 'Mode blocked' }) }).blocked).toBe(
    'Mode blocked',
  )
  // The mode runs its own model, so the conversation's missing model does not block it.
  const own = composerSend({
    ...base,
    modelBlocked: 'No model yet',
    mode: mode({ ownModel: true }),
  })
  expect(own.blocked).toBeUndefined()
  expect(own.enabled).toBe(true)
  // A draft with text needs the conversation's model.
  const plain = composerSend({ ...base, modelBlocked: 'No model yet' })
  expect(plain.blocked).toBe('No model yet')
  expect(plain.enabled).toBe(false)
  // An empty draft in a mode without an empty Send still needs a usable model.
  const noEmptySend = composerSend({ ...base, empty: true, modelBlocked: 'No model yet' })
  expect(noEmptySend.blocked).toBe('No model yet')
  expect(noEmptySend.enabled).toBe(false)
})

it('shows the empty-Send icon and label only for an empty draft, and the arrow for text', () => {
  const withIcon = mode({ emptySend: { label: 'Start a new conversation', icon: Icon } })
  const empty = composerSend({ ...base, empty: true, mode: withIcon, target: true })
  expect(empty.label).toBe('Start a new conversation')
  expect(empty.title).toBe('Start a new conversation')
  expect(empty.icon).toBe(Icon)

  const text = composerSend({ ...base, mode: withIcon, target: true })
  expect(text.label).toBe('Send')
  expect(text.title).toBe('Send (Enter)')
  expect(text.icon).toBeUndefined()

  const withoutIcon = composerSend({
    ...base,
    empty: true,
    mode: mode({ emptySend: { label: 'Start it' } }),
    target: true,
  })
  expect(withoutIcon.icon).toBeUndefined()
})
