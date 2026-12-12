import { expect, it } from 'vitest'
import { apiSummary } from '../lib/api-files.ts'

it('summarises an api.ts by the first sentence of its opening doc comment, as the lint rule requires', () => {
  expect(apiSummary('/**\n * Beta: pings,\n * across lines. More.\n */\nexport {}')).toBe(
    'Beta: pings, across lines.',
  )
  expect(apiSummary('/** No sentence end */')).toBe('')
  expect(apiSummary('export {}\n/** Too late. */')).toBe('')
  expect(apiSummary('// Not a doc comment.\nexport {}')).toBe('')
})
