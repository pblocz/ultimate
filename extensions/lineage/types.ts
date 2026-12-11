/** One thing that happened in a root, newest first from the `recent` action, as its sidebar row lists it. */
export type RootEvent = {
  /** The root's entry it happened at. */
  entry: number
  at?: number
} & (
  | {
      type: 'landed'
      /** The full landed sha. */
      sha: string
      /** The target's tip it moved from, recorded since landings carry it. */
      base?: string
      /** How many commits it brought, merges included. */
      commits: number
      feature?: string
      title?: string
      from?: number
      /** The lander conversation that landed it, recorded since landings carry it. */
      lander?: number
      /** The repository it landed in when that is not the project's: its folder and GitHub name. */
      repository?: { folder: string; github: string | null }
      /** `https://diffshub.com/<owner>/<repo>/compare/<base>...<sha>`, when its repository is on GitHub. */
      compare?: string
    }
  | { type: 'note'; from?: number; text: string }
  | { type: 'branched'; branch: number; intent: string }
  | { type: 'compacted' }
  | { type: 'started' }
)
