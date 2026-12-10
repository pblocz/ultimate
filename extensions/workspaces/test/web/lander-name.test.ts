import { expect, it } from 'vitest'
import { landerName } from '../../lander-name.ts'

// Two landers of one project: the project's own repository and its `lib` folder.
const index = { landerConversations: { '/repo': 7, '/repo/src': 9 } }

it('names a lander by its conversation title without the @, folder included', () => {
  expect(landerName(index, { id: 7, title: '@lander' })).toBe('lander')
  expect(landerName(index, { id: 9, title: '@lander /repo/src' })).toBe('lander /repo/src')
})

it('names no other conversation as a lander', () => {
  expect(landerName(index, { id: 12, title: '@lander' })).toBeUndefined()
  expect(landerName(index, { id: 12, title: 'Plan a trip' })).toBeUndefined()
  expect(landerName(index, undefined)).toBeUndefined()
})

it('keeps the plain name while a lander title has not loaded', () => {
  expect(landerName(index, { id: 9 })).toBe('lander')
})
