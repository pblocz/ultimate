/** The chip's label and tone, and one repository's counts: pure, so a test reads every case. */
import type { RepoReading } from './refs.ts'

/** The muted tone of a line that has nothing wrong; `behind` and a failure stand out from it. */
export const muted = 'text-muted-foreground/70'

/** The home folder as `~`, so a long path fits a row; the home folder itself stays whole. */
export const short = (path: string) => path.replace(/^\/(?:home|Users)\/[^/]+(?=\/)/, '~')

/** `in sync`, `N ahead`, `N behind` or `N ahead · M behind`. */
export function counts(ahead: number, behind: number) {
  if (ahead > 0 && behind > 0) return `${ahead} ahead · ${behind} behind`
  if (ahead > 0) return `${ahead} ahead`
  if (behind > 0) return `${behind} behind`
  return 'in sync'
}

/** One repository's own count, or undefined when it has none. */
export function repoTally(repo: Pick<RepoReading, 'ahead' | 'behind'>) {
  if (repo.ahead === undefined || repo.behind === undefined) return undefined
  return counts(repo.ahead, repo.behind)
}

/** What the chip shows: its label, the mouse-over summary and the tone's class. */
export type ChipLabel = { text: string; title: string; className: string }

const total = (repos: readonly RepoReading[], field: 'ahead' | 'behind') =>
  repos.reduce((sum, repo) => sum + (repo[field] ?? 0), 0)

/**
 * The sum of the counted repositories: `in sync`, `N ahead`, `N behind` or `N ahead · M behind`, and `no upstream`
 * when nothing is countable. Nothing tracked renders nothing. A remembered failure wins over the brand tone of a
 * repository that is behind.
 */
export function chipLabel(repos: readonly RepoReading[]): ChipLabel | undefined {
  if (!repos.length) return undefined
  const counted = repos.filter((repo) => repo.ahead !== undefined && repo.behind !== undefined)
  const text = counted.length
    ? counts(total(counted, 'ahead'), total(counted, 'behind'))
    : 'no upstream'
  const className = repos.some((repo) => repo.error)
    ? 'text-warning'
    : counted.some((repo) => (repo.behind ?? 0) > 0)
      ? 'text-brand'
      : muted
  const title =
    counted.length > 1 ? `Git: ${text} · ${counted.length} repositories` : `Git: ${text}`
  return { text, title, className }
}
