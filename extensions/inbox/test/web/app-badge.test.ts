import { expect, it, vi } from 'vitest'
import { showOnAppIcon } from '../../items.tsx'
import type { Message } from '@ultimate/ext/messages/refs.ts'

// items.tsx reads the questions' UI module, whose answer card needs the running app.
vi.mock('@ultimate/ext/questions/card.tsx', () => ({ MessageQuestions: () => null }))

const ask = (id: number, fields: Partial<Message> = {}): Message => ({
  id,
  from: 40 + id,
  to: 'user',
  text: `Question ${id}`,
  at: id * 100,
  reply: true,
  state: 'delivered',
  ...fields,
})

/** The installed app's icon, as the browser's Badging API takes what it shows. */
const appIcon = () => ({
  setAppBadge: vi.fn<(count?: number) => Promise<void>>(async () => {}),
  clearAppBadge: vi.fn<() => Promise<void>>(async () => {}),
})

it('shows how many items wait on the icon, and the smaller count after one is answered', () => {
  const icon = appIcon()
  const waiting = [ask(1), ask(2), ask(3, { state: 'answered' })]
  showOnAppIcon(waiting, icon)
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(2)
  const answered = waiting.map((m) => (m.id === 1 ? { ...m, state: 'answered' as const } : m))
  showOnAppIcon(answered, icon)
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(1)
})

it('clears the icon when the last item leaves', () => {
  const icon = appIcon()
  showOnAppIcon([ask(1)], icon)
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(1)
  showOnAppIcon([ask(1, { state: 'answered' })], icon)
  expect(icon.clearAppBadge).toHaveBeenCalledOnce()
})

it('clears a count another window set when the first list arrives empty', () => {
  const icon = appIcon()
  showOnAppIcon([], icon)
  expect(icon.clearAppBadge).toHaveBeenCalledOnce()
  expect(icon.setAppBadge).not.toHaveBeenCalled()
})

it('leaves the icon alone until the messages arrive', () => {
  const icon = appIcon()
  showOnAppIcon(undefined, icon)
  expect(icon.setAppBadge).not.toHaveBeenCalled()
  expect(icon.clearAppBadge).not.toHaveBeenCalled()
  showOnAppIcon([ask(1), ask(2)], icon)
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
  expect(() => showOnAppIcon([ask(1)], bare)).not.toThrow()
  expect(() => showOnAppIcon([], bare)).not.toThrow()
  expect(calls).toEqual([])
})

it('clears nothing on an icon that cannot be cleared', () => {
  const setAppBadge = vi.fn<(count?: number) => Promise<void>>(async () => {})
  expect(() => showOnAppIcon([], { setAppBadge })).not.toThrow()
  expect(setAppBadge).not.toHaveBeenCalled()
})

it('warns instead of failing when the browser denies the badge', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const denied = {
    setAppBadge: () => Promise.reject(new Error('denied')),
    clearAppBadge: async () => {},
  }
  showOnAppIcon([ask(1)], denied)
  await Promise.resolve()
  await Promise.resolve()
  expect(warn).toHaveBeenCalledWith('App icon badge', new Error('denied'))
  warn.mockRestore()
})
