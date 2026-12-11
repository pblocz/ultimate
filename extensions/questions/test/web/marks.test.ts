import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { InlineMarks, inlineMarks } from '../../marks.tsx'

it('draws an option code span as a code element, and strong text as strong', () => {
  const markup = renderToStaticMarkup(
    createElement(InlineMarks, { text: 'Run `pnpm check` **now**, then `submit`' }),
  )
  expect(markup).toContain('<code')
  expect(markup).toContain('pnpm check')
  expect(markup).toContain('<strong')
  expect(markup).toContain('now')
  // No mark of the Markdown survives into the option's words.
  expect(markup).not.toContain('`')
  expect(markup).not.toContain('**')
})

it('shows a link in an option as its text, because a click there picks the option', () => {
  expect(inlineMarks('See [the guide](https://example.test/guide) or run `pnpm check`')).toEqual([
    { text: 'See the guide or run ' },
    { text: 'pnpm check', code: true },
  ])
})

it('leaves a label without marks as one plain piece', () => {
  expect(inlineMarks('Start with a small group')).toEqual([{ text: 'Start with a small group' }])
})
