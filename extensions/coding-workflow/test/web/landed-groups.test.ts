import { expect, it } from 'vitest'
import { groupLandings, groupRange, landedKeys, landingsOf } from '../../landings.ts'
import type { Landing } from '../../landings.ts'

const landing = (
  sha: string,
  base: string,
  feature?: string,
  title?: string,
  lander?: number,
): Landing => ({
  type: 'landed',
  entry: Number.parseInt(sha, 16),
  root: 1,
  sha,
  base,
  commits: 1,
  ...(feature && { feature }),
  ...(title && { title }),
  ...(lander === undefined ? {} : { lander }),
})

it('folds every landing of a feature into one row, at its newest landing', () => {
  const groups = groupLandings([
    landing('d', 'c', 'Sidebar'),
    landing('c', 'b', 'Pi Upgrade'),
    landing('b', 'a', 'Sidebar'),
    landing('a', '0', undefined, 'Fix the build'),
  ])
  expect(groups.map((group) => [group.label, group.landings.map((l) => l.sha)])).toEqual([
    ['Sidebar', ['d', 'b']],
    ['Pi Upgrade', ['c']],
    ['Fix the build', ['a']],
  ])
})

it('reviews a group as one range only while its landings follow each other', () => {
  expect(groupRange([landing('c', 'b'), landing('b', 'a')])).toBe('a...c')
  // Another feature landed in between: a range would bring in its commits too.
  expect(groupRange([landing('d', 'c'), landing('b', 'a')])).toBeUndefined()
  expect(groupRange([{ ...landing('b', 'a'), base: undefined }])).toBeUndefined()
})

it("keeps each lander's own landings, in the order they were read", () => {
  const all = [
    landing('d', 'c', 'Sidebar', undefined, 7),
    landing('c', 'b', 'Pi Upgrade', undefined, 9),
    landing('b', 'a', 'Sidebar', undefined, 7),
    landing('a', '0', undefined, 'Fix the build', 9),
  ]
  expect(landingsOf(all, 7).map((one) => one.sha)).toEqual(['d', 'b'])
  expect(landingsOf(all, 9).map((one) => one.sha)).toEqual(['c', 'a'])
})

it('gives a landing that recorded no lander to no list, so a lander without landings has none', () => {
  const all = [landing('c', 'b', 'Sidebar', undefined, 7), landing('b', 'a', 'Unrecorded')]
  expect(landingsOf(all, 7).map((one) => one.sha)).toEqual(['c'])
  expect(landingsOf(all, 9)).toEqual([])
  // A lander with no landings draws no list and no toggle: the section is empty before grouping.
  expect(groupLandings(landingsOf(all, 9))).toEqual([])
})

it('keys the fold and the +N more state by the lander, so two landers fold apart', () => {
  expect(landedKeys(7)).toEqual({ closed: 'landed:7', all: '7' })
  expect(landedKeys(9)).not.toEqual(landedKeys(7))
})
