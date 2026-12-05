import { expect, it, vi } from 'vitest'
import type { Reading } from '../../refs.ts'
import { currentUsage, usageLevel } from '../../web.tsx'

vi.mock('@/sdk', () => ({ defineWebExtension: (definition: unknown) => definition }))

const now = 1_800_000_000_000
const reading = (used: number, at = now, resetsAt = now + 1000): Reading => ({
  at,
  windows: [{ id: 'five_hour', name: 'five_hour', used, resetsAt }],
})

it('reports the highest current usage but ignores expired or stale readings', () => {
  const fresh = reading(82)
  const expired = reading(99, now, now)
  const stale = reading(95, now - 6 * 60 * 60_000)
  expect(currentUsage({ claude: fresh, codex: expired }, now)).toMatchObject({
    used: 82,
    level: 'warning',
  })
  expect(currentUsage({ claude: stale, codex: expired }, now)).toBeUndefined()
  expect(currentUsage({ codex: reading(0) }, now)).toMatchObject({ used: 0, level: 'normal' })
})

it('warns at 80% and shows an error at 95% or a provider limit', () => {
  expect([79, 80, 94, 95].map((used) => usageLevel(used))).toEqual([
    'normal',
    'warning',
    'warning',
    'error',
  ])
  expect(currentUsage({ codex: { ...reading(42), limited: true } }, now)).toMatchObject({
    level: 'error',
  })
})
