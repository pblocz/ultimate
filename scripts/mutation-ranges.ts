// The changed line ranges of a branch, for the mutation check: prints the added and changed lines of the `.ts` and
// `.tsx` source files outside `test/` folders, as comma-separated `file:start-end` ranges.
// Usage: pnpm test:mutation:ranges <base> [tip] (the tip defaults to HEAD).
import { git } from '../extensions/project-git/support/run.ts'

/** A git runner: the arguments of one git command in, its output out. */
export type Git = (...args: string[]) => Promise<string>

/** The `file:start-end` ranges of the lines that a `git diff -U0` output adds or changes on its tip side. */
export function changedRanges(diff: string): string[] {
  const ranges: string[] = []
  for (const block of diff.split(/^(?=diff --git )/m)) {
    // A deleted file has `+++ /dev/null` and no tip side, so it gives no file and no range.
    const file = /^\+\+\+ \S\/(.+)$/m.exec(block)?.[1]
    if (!file) continue
    for (const hunk of block.matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(hunk[1])
      const count = hunk[2] === undefined ? 1 : Number(hunk[2])
      if (count > 0) ranges.push(`${file}:${start}-${start + count - 1}`)
    }
  }
  return ranges
}

const isSource = (range: string) => !/(^|\/)test\//.test(range)

/** The ranges of the source files that `<base>` to `<tip>` changes, joined with commas; `tip` defaults to `HEAD`. */
export async function mutationRanges(base: string, tip: string = 'HEAD', run: Git) {
  const diff = await run('diff', '-U0', base, tip, '--', '*.ts', '*.tsx')
  return changedRanges(diff).filter(isSource).join(',')
}

// The command line entry point: a fast test does not reach it.
// Stryker disable all
if (import.meta.main) {
  const [base, tip] = process.argv.slice(2)
  if (!base) {
    console.error('Usage: pnpm test:mutation:ranges <base> [tip]')
    process.exitCode = 1
  } else {
    const cwd = process.cwd()
    console.log(
      await mutationRanges(base, tip, (...args) =>
        git({ cwd, maxBuffer: 64 * 1024 * 1024 }, ...args),
      ),
    )
  }
}
// Stryker restore all
