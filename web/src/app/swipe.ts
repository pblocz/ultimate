/**
 * The rules of the touch gestures on a screen: a sideways swipe anywhere on the conversation opens the sidebar
 * (rightwards) or the panel (leftwards), and a swipe towards its edge closes it again. The phone bottom row opens
 * Views upwards, and content with no left drawer opens Views rightwards.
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

/** The finger's speed in px/ms over the newest samples, positive along the direction measured. */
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

/**
 * What a vertical touch that moved `dx`, `dy` in `ms` is: an upward `swipe` (at least twice as far up as sideways),
 * a `scroll` (any other clear movement, including downwards), a long press to `abandon`, or not yet clear.
 */
export function decideUp({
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
  return dy <= -2 * Math.abs(dx) ? 'swipe' : 'scroll'
}

/** The direction a Views swipe opens in: rightwards on content with no left drawer, or upwards from the bottom row. */
export type ViewsDirection = 'right' | 'up'

/** Where a touch starts a Views swipe and what blocks it. */
export interface ViewsPlace {
  /** What the touch started on: the phone bottom row, the surface content, or neither. */
  on?: 'row' | 'content'
  /** The layout has a left drawer, which owns the rightward swipe. */
  leftDrawer: boolean
  /** An input, a text selection, a sideways scroller, an open menu or popover blocks the touch. */
  blocked: boolean
  /** A drawer is open. */
  drawer: boolean
}

/** One point of a touch: where the finger is and when. */
export interface TouchPoint {
  x: number
  y: number
  at: number
}

/** Which direction a touch in `place` may open Views in, or undefined when it may not. */
export function viewsStart(place: ViewsPlace): ViewsDirection | undefined {
  if (place.blocked || place.drawer) return undefined
  if (place.on === 'row') return 'up'
  return place.on === 'content' && !place.leftDrawer ? 'right' : undefined
}

/** The position along `direction` that grows as the swipe opens: x rightwards, -y upwards. */
const along = (direction: ViewsDirection, point: { x: number; y: number }) =>
  direction === 'right' ? point.x : -point.y

/**
 * Whether a touch that starts in `place` at `start`, moves through `points` in order, and releases at `end` opens
 * the Views menu. A touch that starts where Views cannot open, does not move, or moves off the opening direction
 * opens nothing.
 */
export function opensViews({
  place,
  start,
  points,
  end = points.at(-1) ?? start,
}: {
  place: ViewsPlace
  start: TouchPoint
  points: readonly TouchPoint[]
  end?: TouchPoint
}): boolean {
  const direction = viewsStart(place)
  if (!direction) return false
  let decided = -1
  for (let index = 0; index < points.length; index++) {
    const point = points[index]
    const dx = point.x - start.x
    const dy = point.y - start.y
    const moved =
      direction === 'right'
        ? decide({ dx, dy, ms: point.at - start.at })
        : decideUp({ dx, dy, ms: point.at - start.at })
    if (moved === undefined) continue
    if (moved !== 'swipe') return false
    if (direction === 'right' && Math.sign(point.x - start.x) !== 1) return false
    decided = index
    break
  }
  if (decided === -1) return false
  const from = along(direction, points[decided])
  const samples = points.slice(decided).map((point) => ({
    x: along(direction, point),
    at: point.at,
  }))
  return settle({ travel: along(direction, end) - from, velocity: speed(samples) })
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
