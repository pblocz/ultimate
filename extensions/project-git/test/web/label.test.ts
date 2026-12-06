import { expect, it } from 'vitest'
import { chipLabel, counts, repoTally } from '../../label.tsx'
import type { RepoReading } from '../../refs.ts'

const repo = (reading: Partial<RepoReading>): RepoReading => ({
  name: 'src',
  path: '/project/src',
  branch: 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind: 0,
  ...reading,
})

it('sums what is ahead and behind, in every combination', () => {
  expect(counts(0, 0)).toBe('in sync')
  expect(counts(3, 0)).toBe('3 ahead')
  expect(counts(0, 5)).toBe('5 behind')
  expect(counts(3, 5)).toBe('3 ahead · 5 behind')
  expect(repoTally(repo({ ahead: 2, behind: 1 }))).toBe('2 ahead · 1 behind')
  expect(
    repoTally(repo({ ahead: undefined, behind: undefined, note: 'no upstream' })),
  ).toBeUndefined()
})

it('renders nothing when no repository is tracked', () => {
  expect(chipLabel([])).toBeUndefined()
})

it('says "no upstream" when no tracked repository has a count', () => {
  const label = chipLabel([
    repo({ ahead: undefined, behind: undefined, note: 'no upstream' }),
    repo({ ahead: undefined, behind: undefined, note: 'not a Git repository' }),
  ])
  expect(label).toMatchObject({ text: 'no upstream', className: 'text-muted-foreground/70' })
})

it('sums the counted repositories and names how many they are', () => {
  const label = chipLabel([
    repo({ name: 'src', ahead: 2, behind: 1 }),
    repo({ name: 'api', ahead: 1, behind: 2 }),
    repo({ ahead: undefined, behind: undefined, note: 'detached' }),
  ])
  expect(label).toEqual({
    text: '3 ahead · 3 behind',
    title: 'Git: 3 ahead · 3 behind · 2 repositories',
    className: 'text-brand',
  })
})

it('keeps the muted tone while nothing is behind, and names one repository in the title', () => {
  expect(chipLabel([repo({ ahead: 4 })])).toEqual({
    text: '4 ahead',
    title: 'Git: 4 ahead',
    className: 'text-muted-foreground/70',
  })
  expect(chipLabel([repo({ behind: 2 })])?.className).toBe('text-brand')
})

it('shows a remembered failure with the warning tone, over the brand tone', () => {
  const label = chipLabel([repo({ behind: 2, error: 'could not read from remote' })])
  expect(label).toMatchObject({ text: '2 behind', className: 'text-warning' })
})
