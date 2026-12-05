/**
 * The rules of the drawer swipe on a touch screen: a sideways swipe anywhere on the conversation opens the sidebar
 * (rightwards) or the panel (leftwards), and a swipe towards its edge closes it again.
 */

/** Travel before a touch counts as a swipe or a scroll. */
export const DECIDE = 12
/** A touch that rests longer than this before it moves is a long press: text selection, a link's menu. */
export const LONG_PRESS = 350
/** Travel past which a released drag opens or closes the drawer. */
export const COMMIT = 64
/** Speed, in px/ms, at which a shorter flick still opens or closes it. */
export const FLICK = 0.5
/** Speed back towards where the drag started, in px/ms, at which a release springs back however far it went. */
const BACK = 0.2
/** The span of the newest samples the release speed is measured over. */
const WINDOW = 100

/**
 * What a touch that moved `dx`, `dy` in `ms` is: a sideways `swipe` (at least twice as far sideways as up or down), a
 * `scroll`, a long press to `abandon`, or not yet clear.
 */
export function decide({
  dx,
  dy,
  ms,
}: {
  dx: number
  dy: number
  ms: number
}): 'swipe' | 'scroll' | 'abandon' | undefined {
  if (ms > LONG_PRESS) return 'abandon'
  if (Math.hypot(dx, dy) < DECIDE) return undefined
  return Math.abs(dx) >= 2 * Math.abs(dy) ? 'swipe' : 'scroll'
}

export interface Sample {
  x: number
  at: number
}

/** The finger's speed in px/ms over the newest samples, positive rightwards. */
export function speed(samples: readonly Sample[]): number {
  const last = samples.at(-1)
  if (!last) return 0
  const first = samples.find((sample) => last.at - sample.at <= WINDOW) ?? last
  return last.at > first.at ? (last.x - first.x) / (last.at - first.at) : 0
}

/**
 * Whether a released drag completes: past `COMMIT`, or a flick, unless the finger was moving back. `travel` and
 * `velocity` count towards completing.
 */
export function settle({ travel, velocity }: { travel: number; velocity: number }): boolean {
  if (velocity < -BACK) return false
  return travel > COMMIT || (velocity > FLICK && travel > DECIDE)
}

/** Elements a swipe never starts on: typing, a handle, the composer. */
const owned =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="separator"], [role="slider"], [data-ui="composer"]'

/**
 * Whether a touch on `target` belongs to something else than the drawer: an input or the composer, an element from it
 * up to `root` (not included) that scrolls sideways (a code block, a diff, a table), a text selection, or an open menu or popover.
 */
export function blocked(target: Element, root: Element): boolean {
  if (target.closest(owned)) return true
  if (getSelection()?.isCollapsed === false) return true
  if (document.querySelector('[data-radix-popper-content-wrapper]')) return true
  for (
    let element: Element | null = target;
    element && element !== root;
    element = element.parentElement
  ) {
    if (element.scrollWidth > element.clientWidth) {
      const overflow = getComputedStyle(element).overflowX
      if (overflow === 'auto' || overflow === 'scroll') return true
    }
  }
  return false
}
