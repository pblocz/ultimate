import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { envAssignments, isBlockedEnvKey } from '@ultimate/lib/env.ts'
import { writeTextAtomically } from '@ultimate/lib/json-file.ts'
import type { EnvLayer, EnvVariable } from './refs.ts'

/** The form's key rule and message; `set` and `delete` enforce the same rule on their input. */
export const KEY_RULE = /^[A-Za-z_][A-Za-z0-9_]*$/
export const KEY_MESSAGE = 'Start with a letter or _; use only A–Z, a–z, 0–9 and _'

/** The layer's file: `~/.ultimate/env` or `<project>/.ultimate/env`. */
export function envFile(userHome: string, projectRoot: string, layer: EnvLayer) {
  return layer === 'user'
    ? join(userHome, '.ultimate/env')
    : join(projectRoot, '.ultimate/env')
}

/** Validate the layer argument of `set` or `delete`. */
export function checkLayer(layer: unknown): EnvLayer {
  if (layer === 'user' || layer === 'project') return layer
  throw new Error('Layer must be user or project')
}

/** Validate a key against the form rule. */
export function checkKey(key: unknown): string {
  if (typeof key === 'string' && KEY_RULE.test(key)) return key
  throw new Error(KEY_MESSAGE)
}

/** Refuse a key the loader's blocklist drops. */
function checkWritableKey(key: string) {
  if (!isBlockedEnvKey(key)) return
  if (key === 'PATH') throw new Error('PATH is blocked; use PATH_PREPEND or PATH_APPEND')
  throw new Error(`${key} is blocked; the loader ignores it`)
}

const NEEDS_QUOTE = /[\s#'"`\\]/

/**
 * Write `value` so `parseEnv` reads back the same string: plain when it needs no quoting, else the first quote
 * style that holds it. A value that no quote style holds is refused before any file is written.
 */
export function quoteEnvValue(value: string): string {
  if (!NEEDS_QUOTE.test(value)) return value
  for (const quote of ["'", '"', '`']) {
    const quoted = `${quote}${value}${quote}`
    if (parseEnv(`VALUE=${quoted}`).VALUE === value) return quoted
  }
  throw new Error('This value cannot be written to a .env file')
}

async function readContent(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return ''
    throw new Error(
      `Cannot read env file ${path}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    )
  }
}

/** A layer's rows in file order, one per key at its last assignment, with the parsed value before expansion. */
export async function listVariables(path: string): Promise<EnvVariable[]> {
  const content = await readContent(path)
  const parsed = parseEnv(content)
  const assignments = envAssignments(content)
  const last = new Map<string, number>()
  for (let index = 0; index < assignments.length; index++) last.set(assignments[index].key, index)
  const rows: EnvVariable[] = []
  for (let index = 0; index < assignments.length; index++) {
    const key = assignments[index].key
    if (last.get(key) !== index) continue
    rows.push({ key, value: parsed[key]! })
  }
  return rows
}

/** Set `key` in `path`: rewrite its last assignment, or append one when the file has none. */
export async function setVariable(
  path: string,
  key: string,
  value: string,
): Promise<EnvVariable> {
  checkWritableKey(key)
  const quoted = quoteEnvValue(value)
  const content = await readContent(path)
  const existing = envAssignments(content)
    .filter((assignment) => assignment.key === key)
    .at(-1)
  let next: string
  if (existing) {
    next = `${content.slice(0, existing.keyStart)}${key}=${quoted}${content.slice(existing.valueEnd)}`
  } else {
    const line = `${key}=${quoted}`
    next =
      content === ''
        ? `${line}\n`
        : content.endsWith('\n')
          ? `${content}${line}\n`
          : `${content}\n${line}\n`
  }
  await writeTextAtomically(path, next, { mode: 0o600 })
  return { key, value }
}

/** Remove every assignment of `key` from `path`; leave the file untouched when none matches or it is missing. */
export async function deleteVariable(path: string, key: string): Promise<{ key: string }> {
  const content = await readContent(path)
  const matches = envAssignments(content).filter((assignment) => assignment.key === key)
  if (matches.length === 0) return { key }
  let next = ''
  let cursor = 0
  for (const assignment of matches) {
    next += content.slice(cursor, assignment.lineStart)
    cursor = assignment.lineStop
  }
  next += content.slice(cursor)
  await writeTextAtomically(path, next, { mode: 0o600 })
  return { key }
}
