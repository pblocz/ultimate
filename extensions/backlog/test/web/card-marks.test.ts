import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { TaskMarks } from '../../marks.tsx'
import type { TaskRelations } from '../../refs.ts'

/** What a person reads on the card, including the text a screen reader speaks. */
const textOf = (relations?: TaskRelations) =>
  renderToStaticMarkup(createElement(TaskMarks, { relations })).replace(/<[^>]*>/g, '')

it('counts the subtasks a task groups', () => {
  expect(textOf({ subtasks: 13, dependencies: 0, dependenciesDone: 0 })).toBe('13 subtasks')
})

it('reads dependencies as the ones Done over all of them', () => {
  expect(textOf({ subtasks: 0, dependencies: 2, dependenciesDone: 1 })).toBe(
    '1/2 dependencies complete',
  )
})

it('shows neither mark for a task with no subtasks and no dependencies', () => {
  expect(textOf({ subtasks: 0, dependencies: 0, dependenciesDone: 0 })).toBe('')
  expect(textOf()).toBe('')
})
