/**
 * The scroll move that reveals a row at the top of the transcript, below what `transcript.top` pins over the rows.
 */

/** The move from the current scroll position that puts `element` directly below the pinned stack of `pinned`. */
export function revealMove(element: Element, scroll: HTMLElement, pinned: HTMLElement | null): number {
  const offset = element.getBoundingClientRect().top - scroll.getBoundingClientRect().top
  let cover = pinned?.offsetHeight ?? 0
  let move = offset - cover
  // At the top of the transcript the full stack cannot clear the row: the start card in the view hides the prompt
  // card, so measure the stack without it.
  if (scroll.scrollTop + move < 0) {
    const prompt = pinned?.querySelector('[data-ui="pinned-prompt"]')
    if (prompt) {
      cover -= prompt.getBoundingClientRect().height
      move = offset - cover
    }
  }
  return move
}
