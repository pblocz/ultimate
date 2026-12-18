import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { expect, it } from 'vitest'
import {
  chatBusy,
  chats,
  configuredRecent,
  DEFAULT_RECENT,
  isUnseen,
  nextSeenAt,
  pinToggle,
  splitChats,
  splitPinned,
} from '../chats.ts'
import { recentLimit } from '../server.ts'

it('splits sorted ordinary chats into recent and overflow with default 5', () => {
  const items: ConversationSummary[] = Array.from({ length: 8 }, (_, index) => ({
    id: index + 1,
    label: 'chat',
    busy: false,
    inputAt: (index + 1) * 1000,
  }))
  const sorted = chats(items)
  expect(sorted.map((item) => item.id)).toEqual([8, 7, 6, 5, 4, 3, 2, 1])

  const { recent, overflow } = splitChats(sorted)
  expect(recent.map((item) => item.id)).toEqual([8, 7, 6, 5, 4])
  expect(overflow.map((item) => item.id)).toEqual([3, 2, 1])

  // No overflow when the list fits within maxRecent.
  expect(splitChats(sorted.slice(0, 5))).toEqual({
    recent: sorted.slice(0, 5),
    overflow: [],
  })

  // maxRecent = 0 puts every chat into the folded overflow section.
  expect(splitChats(sorted.slice(0, 3), 0)).toEqual({
    recent: [],
    overflow: sorted.slice(0, 3),
  })
})

it('keeps the pinned chats out of the ordinary list, the newest pin first, and drops ids that are gone', () => {
  const items: ConversationSummary[] = [
    { id: 1, label: 'chat', busy: false, inputAt: 1000 },
    { id: 2, label: 'chat', busy: false, inputAt: 2000 },
    { id: 3, label: 'chat', busy: false, inputAt: 3000 },
    { id: 4, label: 'branch', busy: false, inputAt: 4000 },
  ]
  const sorted = chats(items)
  expect(sorted.map((item) => item.id)).toEqual([3, 2, 1])

  // Nothing pinned: every chat stays in the ordinary list.
  expect(splitPinned(sorted, [])).toEqual({ pinned: [], rest: sorted })

  // The last pin is the newest one, and a pinned chat leaves the ordinary list.
  const { pinned, rest } = splitPinned(sorted, [1, 3])
  expect(pinned.map((item) => item.id)).toEqual([3, 1])
  expect(rest.map((item) => item.id)).toEqual([2])

  // An id whose conversation is gone, or is no longer a chat, is skipped; unpinning puts the chat back in its place.
  expect(splitPinned(sorted, [99, 4])).toEqual({ pinned: [], rest: sorted })
  expect(splitPinned(sorted, [3]).rest.map((item) => item.id)).toEqual([2, 1])
})

it('adds a pin as the newest one and removes it when the chat is already pinned', () => {
  expect(pinToggle([], 4)).toEqual([4])
  expect(pinToggle([4], 7)).toEqual([4, 7])
  expect(pinToggle([4, 7], 4)).toEqual([7])
})

it('reads recentConversations from project settings over user settings and ignores a rejected value in its layer', async () => {
  expect(configuredRecent({})).toBeUndefined()
  expect(configuredRecent({ sidebar: { recentConversations: 3 } })).toBe(3)
  expect(configuredRecent({ sidebar: { recent: 4 } })).toBe(4)
  expect(configuredRecent({ recentConversations: 7 })).toBe(7)

  const home = mkdtempSync(join(tmpdir(), 'sidebar-settings-'))
  try {
    const notices: string[] = []
    const resources = new Map<string, unknown>()
    let project: JsonObject = {}
    const host = {
      userHome: home,
      projectSettings: async () => project,
      notice: (message: string) => {
        notices.push(message)
      },
      resource: <T>(key: string, create: () => T) => {
        if (!resources.has(key)) resources.set(key, create())
        return resources.get(key) as T
      },
    }

    expect(await recentLimit(host)).toBe(DEFAULT_RECENT)

    mkdirSync(join(home, '.ultimate'), { recursive: true })
    const userPath = join(home, '.ultimate/settings.json')
    writeFileSync(userPath, JSON.stringify({ sidebar: { recentConversations: 3 } }))
    expect(await recentLimit(host)).toBe(3)

    // Project settings take precedence over user settings, including 0.
    project = { sidebar: { recentConversations: 0 } }
    expect(await recentLimit(host)).toBe(0)

    // A rejected project value is ignored in its layer: the user value applies, with one notice.
    project = { sidebar: { recentConversations: -2 } }
    expect(await recentLimit(host)).toBe(3)
    expect(notices).toEqual([
      'Invalid sidebar.recentConversations -2 in project settings: expected a non-negative integer; ignoring it',
    ])

    // A rejected user value with no valid project value leaves the default.
    project = {}
    writeFileSync(userPath, JSON.stringify({ sidebar: { recentConversations: -1 } }))
    expect(await recentLimit(host)).toBe(DEFAULT_RECENT)
    expect(notices.at(-1)).toContain('in user settings')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

it('follows the live run instead of a lagging chat summary when marking new answers', () => {
  const chat = { id: 10, busy: true, answerAt: 500 }
  const foreground = new Set([10])
  const seen = { 10: 0 }
  expect(
    isUnseen({ ...chat, busy: chatBusy(10, 'answered', foreground, undefined) }, seen, 9),
  ).toBe(false)
  foreground.clear()
  expect(
    isUnseen({ ...chat, busy: chatBusy(10, 'answered', foreground, undefined) }, seen, 9),
  ).toBe(true)
})

it('marks idle non-shown chats with a newer answer as unseen and seeds seen state even while busy', () => {
  // Never opened before (seen[id] undefined) -> not unseen (prevents historical chats lighting up).
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, {}, 99)).toBe(false)

  // Seen at 0 (switched away while first turn was running) and now idle with answerAt 500 -> unseen!
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, { 10: 0 }, 99)).toBe(true)

  // Currently working or currently shown -> not unseen (working shows pulsing dot; shown clears it).
  expect(isUnseen({ id: 10, busy: true, answerAt: 500 }, { 10: 0 }, 99)).toBe(false)
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, { 10: 0 }, 10)).toBe(false)

  // Already seen at 500 -> not unseen.
  expect(isUnseen({ id: 10, busy: false, answerAt: 500 }, { 10: 500 }, 99)).toBe(false)

  // nextSeenAt: seeds 0 (or current answerAt) when viewing a busy top-level chat for the first time,
  // leaves recorded value untouched while a follow-up turn is busy, and updates once idle.
  expect(nextSeenAt({ busy: true, answerAt: undefined }, undefined)).toBe(0)
  expect(nextSeenAt({ busy: true, answerAt: 500 }, 500)).toBeUndefined()
  expect(nextSeenAt({ busy: false, answerAt: 900 }, 500)).toBe(900)
  expect(nextSeenAt({ busy: false, answerAt: 900 }, 900)).toBeUndefined()
  expect(
    nextSeenAt({ busy: false, answerAt: 900, parentConversationId: 1 }, undefined),
  ).toBeUndefined()
})
