/**
 * The scroll move that reveals a row at the top of the transcript, below what `transcript.top` pins over the rows.
 */

/**
 * The move from the current scroll position that puts `element` directly below the pinned stack of `pinned`.
 * Lands half a pixel inside the line so scroll rounding never leaves the row above it.
 */
export function revealMove(
  element: Element,
  scroll: HTMLElement,
  pinned: HTMLElement | null,
): number {
  const offset = element.getBoundingClientRect().top - scroll.getBoundingClientRect().top
  let cover = pinned?.offsetHeight ?? 0
  const place = (height: number) => offset - height - 0.5
  let move = place(cover)
  // At the top of the transcript the full stack cannot clear the row: the start card in the view hides the prompt
  // card, so measure the stack without it.
  if (scroll.scrollTop + move < 0) {
    const prompt = pinned?.querySelector('[data-ui="pinned-prompt"]')
    if (prompt) {
      cover -= prompt.getBoundingClientRect().height
      move = place(cover)
    }
  }
  return move
}
