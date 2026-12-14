/**
 * Whether a code span in Markdown names a file, so that it looks clickable: it holds no space, a `/`, and its last
 * segment has a `.`. A span that starts with `/` or `~/` names a path whatever its last segment holds. Everything else
 * keeps its code: `application/json`, `pnpm test` and `ULT-19` never look clickable.
 */
export function isFilePath(code: string) {
  if (/\s/.test(code) || !code.includes('/')) return false
  return (
    code.startsWith('/') || code.startsWith('~/') || (code.split('/').at(-1) ?? '').includes('.')
  )
}
