import { expect, it, vi } from 'vitest'
import { showOnAppIcon } from '../../items.tsx'

// items.tsx reads the questions' UI module, whose answer card needs the running app.
vi.mock('@ultimate/ext/questions/card.tsx', () => ({ MessageQuestions: () => null }))

/** The installed app's icon, as the browser's Badging API takes what it shows. */
const appIcon = () => ({
  setAppBadge: vi.fn<(count?: number) => Promise<void>>(async () => {}),
  clearAppBadge: vi.fn<() => Promise<void>>(async () => {}),
})

it('shows the count that waits on the icon, and the smaller count after a row leaves', () => {
  const icon = appIcon()
  showOnAppIcon(3, icon)
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(3)
  showOnAppIcon(2, icon)
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(2)
})

it('clears the icon when the last row leaves', () => {
  const icon = appIcon()
  showOnAppIcon(1, icon)
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(1)
  showOnAppIcon(0, icon)
  expect(icon.clearAppBadge).toHaveBeenCalledOnce()
})

it('leaves the icon alone until the count is known', () => {
  const icon = appIcon()
  showOnAppIcon(undefined, icon)
  expect(icon.setAppBadge).not.toHaveBeenCalled()
  expect(icon.clearAppBadge).not.toHaveBeenCalled()
  showOnAppIcon(2, icon)
  expect(icon.setAppBadge).toHaveBeenCalledOnce()
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(2)
})

it('sets nothing and raises nothing in a browser without the Badging API', () => {
  const calls: string[] = []
  // The API is absent; an attempt to use it is recorded instead of raising.
  const bare = new Proxy(
    {},
    {
      has: () => false,
      get: (_, name) => () => void calls.push(String(name)),
    },
  )
  expect(() => showOnAppIcon(1, bare)).not.toThrow()
  expect(() => showOnAppIcon(0, bare)).not.toThrow()
  expect(calls).toEqual([])
})

it('clears nothing on an icon that cannot be cleared', () => {
  const setAppBadge = vi.fn<(count?: number) => Promise<void>>(async () => {})
  expect(() => showOnAppIcon(0, { setAppBadge })).not.toThrow()
  expect(setAppBadge).not.toHaveBeenCalled()
})
