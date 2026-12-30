import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { expect, it } from 'vitest'
import { ALLOWANCE_DURATION_MS, Allowances, allowanceStore } from '../allowances.ts'
import type { Allowance } from '../allowances.ts'

function fakeHost(commit?: () => Promise<void>) {
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const doc = { allowances: [] as Allowance[] }
  const harness = {
    commit: async (fn: (tx: unknown) => Promise<unknown>) => {
      await commit?.()
      const tx = { doc: async () => doc }
      return fn(tx)
    },
  }
  const host = {
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    notice: (message: string) => void notices.push(message),
    harness: () => harness,
  } as unknown as ExtensionHost
  return { host, notices, doc }
}

it('stores the allowances document with no checkpoint and an empty initial list', () => {
  expect(ALLOWANCE_DURATION_MS).toBe(3_600_000)
  expect(Allowances.definition.checkpointWhen({ allowances: [] }, [], {} as never)).toBe(false)
  expect(Allowances.definition.initial()).toEqual({ allowances: [] })
})

it('adds each allowance once and keeps allowances that differ in conversation, kind or value', async () => {
  const { host } = fakeHost()
  const store = allowanceStore(host, () => 10)
  const base: Allowance = {
    conversation: 1,
    kind: 'once',
    value: 'sudo a',
    endsAt: 100,
  }
  await store.add([base])
  await store.add([base])
  expect(store.list()).toEqual([base])
  await store.add([{ ...base, conversation: 2 }])
  await store.add([{ ...base, kind: 'pattern' }])
  await store.add([{ ...base, value: 'sudo b' }])
  expect(store.list()).toEqual([
    base,
    { ...base, conversation: 2 },
    { ...base, kind: 'pattern' },
    { ...base, value: 'sudo b' },
  ])
})

it('loads the document list and covers commands by pattern, exact command and call id', async () => {
  const { host } = fakeHost()
  const store = allowanceStore(host, () => 50)
  const allowances: Allowance[] = [
    { conversation: 1, kind: 'pattern', value: 'sudo apt install *', endsAt: 100 },
    { conversation: 1, kind: 'once', value: 'sudo -n apt-get install jq', endsAt: 100 },
    { conversation: 1, kind: 'once', value: 'sudo apt-get remove jq', endsAt: 10 },
    { conversation: 1, kind: 'pattern', value: 'sudo -n other', endsAt: 100 },
    { conversation: 1, kind: 'once', value: 'sudo only', endsAt: 100 },
    { conversation: 2, kind: 'once', value: 'sudo other-conv', endsAt: 100 },
    { conversation: 1, kind: 'pattern', value: 'sudo expired *', endsAt: 50 },
  ]
  store.load(allowances)
  expect(store.list()).toEqual(allowances)

  // A pattern covers a matching command in the same conversation only while it is active.
  expect(store.cover(1, 'sudo apt install jq', 'sudo apt install jq', 'c1')).toBe(true)
  expect(store.cover(2, 'sudo apt install jq', 'sudo apt install jq', 'c2')).toBe(false)
  expect(store.cover(1, 'sudo apt remove jq', 'sudo apt remove jq', 'c3')).toBe(false)
  expect(store.cover(1, 'sudo expired thing', 'sudo expired thing', 'c4')).toBe(false)

  // An expired once allowance is not used, and a once allowance covers only the exact display command.
  expect(store.cover(1, 'sudo apt-get remove jq', 'sudo apt-get remove jq', 'c5')).toBe(false)
  expect(store.cover(1, 'sudo only', 'sudo only', 'c6')).toBe(true)
  expect(store.list().find((item) => item.value === 'sudo only')?.usedBy).toBe('c6')
  expect(store.cover(1, 'sudo only', 'sudo only', 'c7')).toBe(false)
  expect(store.cover(1, 'sudo only', 'sudo only', 'c6')).toBe(true)

  // A pattern allowance is not a once allowance, even when its value equals the display command.
  expect(store.cover(1, 'sudo other', 'sudo -n other', 'c8')).toBe(false)
  // A once allowance covers only its own conversation and its own exact command.
  expect(store.cover(1, 'sudo other-conv', 'sudo other-conv', 'c9')).toBe(false)
  expect(store.cover(2, 'sudo other-conv', 'sudo other-conv', 'c10')).toBe(true)
  expect(store.cover(1, 'sudo -n apt-get install jq', 'sudo -n apt-get install jq', 'c11')).toBe(
    true,
  )
  expect(store.cover(1, 'sudo apt-get install jq', 'sudo apt-get install jq', 'c12')).toBe(false)
})

it('records the use of a once allowance in the document after the synchronous check', async () => {
  const { host, doc } = fakeHost()
  const store = allowanceStore(host, () => 100)
  await store.add([
    { conversation: 1, kind: 'once', value: 'sudo a', endsAt: 100 + ALLOWANCE_DURATION_MS },
  ])
  expect(store.cover(1, 'sudo a', 'sudo a', 'call-1')).toBe(true)
  await store.flush()
  expect(doc.allowances).toEqual([
    {
      conversation: 1,
      kind: 'once',
      value: 'sudo a',
      endsAt: 100 + ALLOWANCE_DURATION_MS,
      usedBy: 'call-1',
    },
  ])
})

it('reports a failed document save and keeps flushing the pending write', async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let failing = false
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const doc = { allowances: [] as Allowance[] }
  const host = {
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    notice: (message: string) => void notices.push(message),
    harness: () => ({
      commit: async (fn: (tx: unknown) => Promise<unknown>) => {
        await gate
        if (failing) throw new Error('disk full')
        return fn({ doc: async () => doc })
      },
    }),
  } as unknown as ExtensionHost
  const store = allowanceStore(host, () => 100)
  const adding = store.add([
    { conversation: 1, kind: 'pattern', value: 'sudo a', endsAt: 100 + ALLOWANCE_DURATION_MS },
  ])
  const flushed = store.flush()
  expect(flushed).toBeInstanceOf(Promise)
  release()
  await flushed
  await adding
  expect(doc.allowances).toHaveLength(1)

  failing = true
  await store.add([{ conversation: 1, kind: 'pattern', value: 'sudo b', endsAt: 200 }])
  expect(notices).toEqual(['Could not save CLI permission allowances: Error: disk full'])
})
