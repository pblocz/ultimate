/** A URL start: a scheme before `://`, such as `https://` or `ftp://`. */
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i

/** A host name start: two or more labels of letters, digits or hyphens joined by dots, with an optional numeric port. */
const HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?$/i

/**
 * Whether a code span in Markdown names a file, so that it looks clickable: it holds no space, a `/`, and its last
 * segment has a `.`. A span that starts with `/` or `~/` names a path whatever its last segment holds. Everything else
 * keeps its code: `application/json`, `pnpm test` and `ULT-19` never look clickable.
 *
 * A span that starts with a URL is not a file: a scheme before `://`, or a host name before the first `/`. A URL
 * does not open in the browser, and the preview cannot read a URL as a path.
 */
export function isFilePath(code: string) {
  if (/\s/.test(code) || !code.includes('/')) return false
  if (SCHEME.test(code) || HOST.test(code.slice(0, code.indexOf('/')))) return false
  return (
    code.startsWith('/') || code.startsWith('~/') || (code.split('/').at(-1) ?? '').includes('.')
  )
}
