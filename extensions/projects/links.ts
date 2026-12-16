/** Where a rail row or a picker entry goes, from the page's own address. Browser-safe. */
import type { RunningProject } from './refs.ts'

/** The parts of `location` the link rule reads. */
export type Page = { protocol: string; hostname: string }

/** Whether the page was opened on a loopback address, where another instance's loopback URL also works. */
export const onLoopback = ({ hostname }: Page) =>
  /^(127\.0\.0\.1|localhost|\[::1\])$|\.localhost$/.test(hostname)

/** The project's `:port`, as a row shows it. */
export const shownPort = (project: RunningProject) => `:${new URL(project.url).port}`

/**
 * The link to `project`'s @ultimate, or none for the project this page shows. From a loopback page it is the project's
 * loopback URL. From any other page, such as one opened through `remoteAccess.origins`, it is the page's own protocol
 * and host on the project's port, since a loopback address names the wrong machine there.
 */
export function target(project: RunningProject, page: Page) {
  if (project.current) return undefined
  if (onLoopback(page)) return `${new URL(project.url).origin}/`
  return `${page.protocol}//${page.hostname}${shownPort(project)}/`
}
