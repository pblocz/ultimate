/** Where a rail row or a picker entry goes, and how its address reads. Browser-safe. */
import type { RunningProject } from './refs.ts'

/** The parts of `location` the link rule reads. */
export type Page = { protocol: string; hostname: string }

/** Whether the page was opened on a loopback address, where another instance's loopback URL also works. */
const onLoopback = ({ hostname }: Page) =>
  /^(127\.0\.0\.1|localhost|\[::1\])$|\.localhost$/.test(hostname)

/** A local project's `:port`, as a row shows it. */
const shownPort = (project: RunningProject) => `:${new URL(project.url).port}`

/**
 * The address a row shows: a local project's `:port`, or a remote project's `host[:port]` with `offline · ` before an
 * offline remote.
 */
export const shownAddress = (project: RunningProject) => {
  const url = new URL(project.url)
  if (!project.remote) return `:${url.port}`
  return `${project.offline ? 'offline · ' : ''}${url.host}`
}

/**
 * The link to `project`'s @ultimate, or none for the project this page shows. A remote project links to its configured
 * URL origin from every page. For a local project, a loopback page links to its loopback URL. From any other page,
 * such as one opened through `remoteAccess.origins`, it links to the page's own protocol and host on the project's
 * port, since a loopback address names the wrong machine there.
 */
export function target(project: RunningProject, page: Page) {
  if (project.current) return undefined
  if (project.remote) return `${new URL(project.url).origin}/`
  if (onLoopback(page)) return `${new URL(project.url).origin}/`
  return `${page.protocol}//${page.hostname}${shownPort(project)}/`
}
