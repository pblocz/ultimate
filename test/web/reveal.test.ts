import { expect, it } from 'vitest'
import { revealMove } from '../../web/src/app/reveal.ts'

const box = (top: number, height = 0) => ({ top, height })
const element = (top: number) =>
  ({ getBoundingClientRect: () => box(top) }) as unknown as Element
const scroll = (top: number, scrollTop: number) =>
  ({
    scrollTop,
    getBoundingClientRect: () => box(top),
  }) as unknown as HTMLElement
const pinned = (offsetHeight: number, promptHeight?: number) =>
  ({
    offsetHeight,
    querySelector: (selector: string) =>
      selector === '[data-ui="pinned-prompt"]' && promptHeight !== undefined
        ? { getBoundingClientRect: () => box(0, promptHeight) }
        : null,
  }) as unknown as HTMLElement

it('moves the row directly below the full pinned stack, half a pixel inside the line', () => {
  expect(revealMove(element(300), scroll(100, 1000), pinned(82, 46))).toBe(117.5)
})

it('drops the prompt card from the stack when the top of the transcript cannot clear it', () => {
  // At the top the row cannot reach below the full stack; the start card in the view hides the prompt card, so the
  // strip alone covers it.
  expect(revealMove(element(86), scroll(76, 60), pinned(82, 46))).toBe(-26.5)
  // Reaching the top exactly does not hide the prompt card.
  expect(revealMove(element(82), scroll(76, 76.5), pinned(82, 46))).toBe(-76.5)
  // Without a prompt card the full stack stands, even when the move clamps at the top.
  expect(revealMove(element(86), scroll(76, 60), pinned(82))).toBe(-72.5)
  expect(revealMove(element(86), scroll(76, 60), null)).toBe(9.5)
  expect(revealMove(element(70), scroll(76, 0), null)).toBe(-6.5)
})
