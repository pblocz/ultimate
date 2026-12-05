import { expect, it } from 'vitest'
import {
  COMMIT,
  DECIDE,
  FLICK,
  LONG_PRESS,
  decide,
  settle,
  speed,
} from '../../web/src/app/swipe.ts'

it('waits for a clear movement before it decides', () => {
  expect(decide({ dx: DECIDE - 2, dy: 0, ms: 50 })).toBeUndefined()
})

it('takes a movement at least twice as far sideways as vertical for a swipe', () => {
  expect(decide({ dx: 20, dy: 10, ms: 80 })).toBe('swipe')
  expect(decide({ dx: -20, dy: 4, ms: 80 })).toBe('swipe')
  expect(decide({ dx: 20, dy: 11, ms: 80 })).toBe('scroll')
  expect(decide({ dx: 2, dy: -30, ms: 80 })).toBe('scroll')
})

it('leaves a long press to the browser, however it moves after', () => {
  expect(decide({ dx: 0, dy: 0, ms: LONG_PRESS + 1 })).toBe('abandon')
  expect(decide({ dx: 40, dy: 0, ms: LONG_PRESS + 1 })).toBe('abandon')
})

it('measures the speed over the newest samples', () => {
  expect(speed([])).toBe(0)
  expect(speed([{ x: 10, at: 0 }])).toBe(0)
  // The first sample is older than the window and does not count.
  expect(
    speed([
      { x: 0, at: 0 },
      { x: 100, at: 200 },
      { x: 150, at: 250 },
    ]),
  ).toBe(1)
  expect(
    speed([
      { x: 100, at: 0 },
      { x: 80, at: 40 },
    ]),
  ).toBe(-0.5)
})

it('completes past the commit distance or on a flick, and springs back otherwise', () => {
  expect(settle({ travel: COMMIT + 1, velocity: 0 })).toBe(true)
  expect(settle({ travel: COMMIT - 1, velocity: 0.1 })).toBe(false)
  expect(settle({ travel: 30, velocity: FLICK + 0.1 })).toBe(true)
  // A flick too short to be more than a twitch.
  expect(settle({ travel: DECIDE - 1, velocity: FLICK + 1 })).toBe(false)
})

it('springs back when the finger was moving back on release', () => {
  expect(settle({ travel: 200, velocity: -0.3 })).toBe(false)
  expect(settle({ travel: 200, velocity: -0.1 })).toBe(true)
})
