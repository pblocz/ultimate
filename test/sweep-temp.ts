import { mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TestProject } from 'vitest/node'
import { alive } from '../server/lock.ts'

declare module 'vitest' {
  interface ProvidedContext {
    sharedSourceDirectory: string
  }
}

/** Each test file's temporary directory, named after the worker that owns it so a later run can tell it is stale. */
export const testTempPrefix = 'ultimate-test-temp-'

/**
 * Remove the temporary directories of test workers that are gone: a run that was interrupted (Ctrl-C, a killed
 * lander check, a teardown timeout) never reaches its `afterAll`, and the leftovers filled the machine's `/tmp`.
 */
export default function sweep(project: TestProject) {
  for (const name of readdirSync(tmpdir())) {
    const pid = Number(/^ultimate-test-temp-(\d+)-/.exec(name)?.[1])
    if (!pid || alive(pid)) continue
    try {
      rmSync(join(tmpdir(), name), {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 100,
      })
    } catch {
      // A child that outlived its worker (a spawned server, a slow CLI script) can still be writing into the
      // directory while it is removed, which fails with ENOTEMPTY. Sweeping is housekeeping: a directory that
      // cannot go yet is swept by the next run, and must not fail this one.
    }
  }
  // Tests that need immutable Ultimate sources populate this directory on first use across all workers.
  // macOS's TMPDIR is a symlink (/var -> /private/var), and Vite reports the resolved path: a plugin that compares it
  // with the source root (test/extension-styles.test.ts) never matched the unresolved one.
  const directory = realpathSync(mkdtempSync(join(tmpdir(), `${testTempPrefix}${process.pid}-`)))
  project.provide('sharedSourceDirectory', directory)
  return () => rmSync(directory, { recursive: true, force: true })
}
