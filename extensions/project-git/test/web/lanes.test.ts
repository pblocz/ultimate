import { expect, it } from 'vitest'
import { layoutLanes } from '../../lanes.tsx'

/** Commits of one page, newest first: the sha, then its parents. */
const page = (...rows: [string, ...string[]][]) =>
  rows.map(([sha, ...parents]) => ({ sha, parents }))

/** The plain row of a commit that is alone in its lane. */
const solo = (lane: number, up: boolean, down: boolean) => ({
  lane,
  up,
  down,
  through: [],
  joins: [],
  opens: [],
})

it('gives a linear history one lane, from the newest commit to the oldest', () => {
  const graph = layoutLanes(page(['c', 'b'], ['b', 'a'], ['a']))

  expect(graph.width).toBe(1)
  expect(graph.rows).toEqual([solo(0, false, true), solo(0, true, true), solo(0, true, false)])
})

it('opens the lane of a second parent and closes it where it joins', () => {
  // m merges a and b; both come from x, so the lane of b joins the lane of a at x.
  const graph = layoutLanes(page(['m', 'a', 'b'], ['a', 'x'], ['b', 'x'], ['x']))

  expect(graph.width).toBe(2)
  expect(graph.rows).toEqual([
    { lane: 0, up: false, down: true, through: [], joins: [], opens: [1] },
    { lane: 0, up: true, down: true, through: [1], joins: [], opens: [] },
    { lane: 1, up: true, down: true, through: [0], joins: [], opens: [] },
    { lane: 0, up: true, down: false, through: [], joins: [1], opens: [] },
  ])
})

it('keeps the lane of a parent that lies below the page open', () => {
  // m merges a and b, and both of their own parents are older than the page: the two lanes run off the bottom.
  const graph = layoutLanes(page(['m', 'a', 'b'], ['a', 'old-a'], ['b', 'old-b']))

  expect(graph.width).toBe(2)
  expect(graph.rows).toEqual([
    { lane: 0, up: false, down: true, through: [], joins: [], opens: [1] },
    { lane: 0, up: true, down: true, through: [1], joins: [], opens: [] },
    { lane: 1, up: true, down: true, through: [0], joins: [], opens: [] },
  ])
})

it('draws two merges in one page, with both of their branches meeting at one commit', () => {
  const graph = layoutLanes(
    page(['m1', 'a', 'm2'], ['a', 'b'], ['m2', 'c', 'x'], ['b', 'x'], ['c', 'x'], ['x']),
  )

  expect(graph.width).toBe(3)
  expect(graph.rows).toEqual([
    { lane: 0, up: false, down: true, through: [], joins: [], opens: [1] },
    { lane: 0, up: true, down: true, through: [1], joins: [], opens: [] },
    { lane: 1, up: true, down: true, through: [0], joins: [], opens: [2] },
    { lane: 0, up: true, down: true, through: [1, 2], joins: [], opens: [] },
    { lane: 1, up: true, down: true, through: [0, 2], joins: [], opens: [] },
    { lane: 0, up: true, down: false, through: [], joins: [1, 2], opens: [] },
  ])
})

it('reuses a lane that a commit closed', () => {
  // Both lanes close at x, so the next commit takes the free first lane instead of adding a third.
  const graph = layoutLanes(page(['m', 'a', 'b'], ['a', 'x'], ['b', 'x'], ['x'], ['later']))

  expect(graph.rows.map((row) => row.lane)).toEqual([0, 0, 1, 0, 0])
  expect(graph.rows[4]?.up).toBe(false)
  expect(graph.width).toBe(2)
})

it('draws nothing for an empty page', () => {
  expect(layoutLanes([])).toEqual({ rows: [], width: 1 })
})
