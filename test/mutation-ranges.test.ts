import { expect, it } from 'vitest'
import { changedRanges, mutationRanges } from '../scripts/mutation-ranges.ts'

const diff = [
  'diff --git a/lib/a.ts b/lib/a.ts',
  '--- a/lib/a.ts',
  '+++ b/lib/a.ts',
  '@@ -3,2 +3,4 @@ context',
  '+x',
  '+// @@ -1 +90,9 @@ the text of an added line, not a hunk',
  '+// the text diff --git a/y.ts b/y.ts in an added line',
  '@@ -20 +22,0 @@',
  '-removed only',
  '@@ -30,0 +31 @@',
  '+one line',
  '@@ -40 +41,12 @@',
  '+twelve lines',
  'diff --git a/web/b.tsx b/web/b.tsx',
  '--- a/web/b.tsx',
  '+++ b/web/b.tsx',
  '@@ -1 +1,3 @@',
  '+y',
  'diff --git a/lib/gone.ts b/lib/gone.ts',
  'deleted file mode 100644',
  '--- a/lib/gone.ts',
  '+++ /dev/null',
  '@@ -1,5 +0,0 @@',
  '-old',
  'diff --git a/test/a.test.ts b/test/a.test.ts',
  '--- a/test/a.test.ts',
  '+++ b/test/a.test.ts',
  '@@ -1 +1,2 @@',
  '+t',
  'diff --git a/extensions/x/test/b.test.ts b/extensions/x/test/b.test.ts',
  '--- a/extensions/x/test/b.test.ts',
  '+++ b/extensions/x/test/b.test.ts',
  '@@ -4 +4,2 @@',
  '+t',
  'diff --git a/lib/c.tsx.json b/lib/c.tsx.json',
  '--- a/lib/c.tsx.json',
  '+++ b/lib/c.tsx.json',
  '@@ -1 +1,2 @@',
  '+json',
  'diff --git a/README.md b/README.md',
  '--- a/README.md',
  '+++ b/README.md',
  '@@ -1 +1,2 @@',
  '+doc',
].join('\n')

/** A git that answers like the real one for `diff -U0 <base> <tip> -- <pathspecs>`: only the files that match a pathspec. */
function fakeGit() {
  const calls: string[][] = []
  const run = async (...args: string[]) => {
    calls.push(args)
    const [command, option, base, tip, separator, ...pathspecs] = args
    if (command !== 'diff' || option !== '-U0' || separator !== '--' || !base || !tip) return ''
    const blocks = diff.split(/^(?=diff --git )/m)
    return blocks
      .filter((block) => {
        const path = /^diff --git a\/(\S+)/.exec(block)?.[1] ?? ''
        return pathspecs.some((spec) => spec.startsWith('*') && path.endsWith(spec.slice(1)))
      })
      .join('')
  }
  return { calls, run }
}

it('turns the added lines of a diff into ranges, with none for a deleted line or a deleted file', () => {
  expect(changedRanges(diff)).toEqual([
    'lib/a.ts:3-6',
    'lib/a.ts:31-31',
    'lib/a.ts:41-52',
    'web/b.tsx:1-3',
    'test/a.test.ts:1-2',
    'extensions/x/test/b.test.ts:4-5',
    'lib/c.tsx.json:1-2',
    'README.md:1-2',
  ])
})

it('prints comma-separated ranges of the .ts and .tsx source files outside test folders', async () => {
  const git = fakeGit()
  expect(await mutationRanges('base1', 'tip1', git.run)).toBe(
    'lib/a.ts:3-6,lib/a.ts:31-31,lib/a.ts:41-52,web/b.tsx:1-3',
  )
  expect(git.calls).toHaveLength(1)
  expect(git.calls[0]).toContain('base1')
  expect(git.calls[0]).toContain('tip1')
})

it('uses HEAD as the tip when none is given', async () => {
  const git = fakeGit()
  expect(await mutationRanges('base1', undefined, git.run)).toBe(
    'lib/a.ts:3-6,lib/a.ts:31-31,lib/a.ts:41-52,web/b.tsx:1-3',
  )
  expect(git.calls[0]).toContain('HEAD')
  expect(git.calls[0]).toContain('base1')
})
