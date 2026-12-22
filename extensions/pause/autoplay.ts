import type { PauseDocState } from './refs.ts'

/** Minutes after a rate-limit pause began that Ultimate presses Play by itself when no setting is stored. */
export const defaultAutoPlayMinutes = 30

/** The effective setting: the saved number, 30 minutes when unset, or `undefined` when the user turned it off. */
export const autoPlayMinutes = (doc: Pick<PauseDocState, 'autoPlay'>) =>
  doc.autoPlay === false ? undefined : (doc.autoPlay ?? defaultAutoPlayMinutes)
