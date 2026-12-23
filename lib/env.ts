// Load `~/.ultimate/env` and a trusted `<project>/.ultimate/env` into the server process environment at startup.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { readSecret } from './secrets.ts'
import type { Notice } from '../shared/protocol.ts'

/**
 * Names the host or the process interface owns. Extension-owned names such as `ULTIMATE_BASH_TIMEOUT`,
 * `ULTIMATE_CLOUD_*`, `ULTIMATE_PREVIEW_BRANCH` and `ULTIMATE_MODEL` stay settable from env files.
 */
const BLOCKED_KEYS = new Set([
  'PATH',
  'HOME',
  'SHELL',
  'USER',
  'LOGNAME',
  'PWD',
  'OLDPWD',
  'SHLVL',
  'IFS',
  'NODE_ENV',
  'ULTIMATE_HOME',
  'ULTIMATE_USER_HOME',
  'ULTIMATE_PROJECT',
  'ULTIMATE_PORT',
  'ULTIMATE_HOST',
  'ULTIMATE_SUPERVISED',
  'ULTIMATE_GENERATION',
  'ULTIMATE_PREVIOUS_BUILD',
  'ULTIMATE_INSTANCE_OWNER',
  'ULTIMATE_NO_OPEN',
  'ULTIMATE_PREPARE_TIMEOUT_MS',
  'ULTIMATE_PUBLIC_URL',
  'GIT_CONFIG_COUNT',
])
const BLOCKED_PREFIXES = ['GIT_CONFIG_KEY_', 'GIT_CONFIG_VALUE_']
const SECRET_NAME = /^[A-Z][A-Z0-9_]*$/
const REFERENCE = /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g
const PATH_KEYS = new Set(['PATH_PREPEND', 'PATH_APPEND'])

const isBlocked = (key: string) =>
  BLOCKED_KEYS.has(key) || BLOCKED_PREFIXES.some((prefix) => key.startsWith(prefix))

const splitPath = (value: string | undefined) =>
  value === undefined ? [] : value.split(':').filter((entry) => entry.length > 0)

type Report = (notice: Notice) => void
type Lookup = string | Error | undefined
type Resolved = { ok: true; value: string } | { ok: false; name: string; reason?: string }

async function lookup(
  name: string,
  earlier: Map<string, string>,
  base: NodeJS.ProcessEnv,
  userHome: string,
): Promise<Lookup> {
  const fromFile = earlier.get(name)
  if (fromFile !== undefined) return fromFile
  const fromServer = base[name]
  if (fromServer !== undefined) return fromServer
  if (!SECRET_NAME.test(name)) return undefined
  try {
    return await readSecret(userHome, name)
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

async function resolveValue(
  value: string,
  earlier: Map<string, string>,
  base: NodeJS.ProcessEnv,
  userHome: string,
): Promise<Resolved> {
  let result = ''
  let end = 0
  for (const match of value.matchAll(REFERENCE)) {
    const index = match.index
    result += value.slice(end, index)
    const name = match[1]
    const found = await lookup(name, earlier, base, userHome)
    if (found instanceof Error) return { ok: false, name, reason: found.message }
    if (found === undefined) return { ok: false, name }
    result += found
    end = index + match[0].length
  }
  return { ok: true, value: result + value.slice(end) }
}

/** `parseEnv` returns keys sorted, so scan lines for the assignments in file order. */
function assignmentKeys(content: string): string[] {
  const keys = new Set<string>()
  let lineStart = 0
  while (lineStart < content.length) {
    const newline = content.indexOf('\n', lineStart)
    const lineEnd = newline === -1 ? content.length : newline
    let next = newline === -1 ? content.length : newline + 1
    let pos = lineStart
    while (content[pos] === ' ' || content[pos] === '\t') pos++
    if (content[pos] !== '#') {
      if (content.startsWith('export ', pos)) {
        let after = pos + 'export '.length
        while (content[after] === ' ' || content[after] === '\t') after++
        if (content[after] !== '=') pos = after
      }
      const assignment = content.slice(pos, lineEnd)
      const equal = assignment.indexOf('=')
      if (equal !== -1) {
        const key = assignment.slice(0, equal).replace(/[ \t]+$/, '')
        if (key) keys.add(key)
        let valuePos = equal + 1
        while (assignment[valuePos] === ' ' || assignment[valuePos] === '\t') valuePos++
        const quote = assignment[valuePos]
        if (quote === '"' || quote === "'" || quote === '`') {
          const close = content.indexOf(quote, pos + valuePos + 1)
          if (close > lineEnd) {
            const afterClose = content.indexOf('\n', close)
            // Stryker disable next-line ArithmeticOperator: the single character before the newline has no assignment key, so the scan advances the same way
            next = afterClose === -1 ? content.length : afterClose + 1
          }
        }
      }
    }
    lineStart = next
  }
  return [...keys]
}

async function readEnvFile(options: {
  file: string
  base: NodeJS.ProcessEnv
  userHome: string
  report?: Report
}): Promise<Map<string, string>> {
  const { file, base, userHome, report } = options
  let content: string
  try {
    content = await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Map()
    report?.({
      level: 'error',
      message: `Cannot read env file ${file}: ${error instanceof Error ? error.message : String(error)}`,
    })
    return new Map()
  }
  const parsed = parseEnv(content)
  const earlier = new Map<string, string>()
  const resolved = new Map<string, string>()
  for (const key of assignmentKeys(content)) {
    const value = parsed[key]!
    if (isBlocked(key)) {
      report?.({
        level: 'warning',
        message: `Ignored blocked env key ${key} in ${file}`,
      })
      continue
    }
    const entry = await resolveValue(value, earlier, base, userHome)
    if (!entry.ok) {
      const reason = entry.reason === undefined ? '' : `: ${entry.reason}`
      report?.({
        level: 'error',
        message: `Cannot resolve \${${entry.name}} for ${key} in ${file}${reason}; skipping the entry`,
      })
      continue
    }
    earlier.set(key, entry.value)
    resolved.set(key, entry.value)
  }
  return resolved
}

/**
 * Apply the merged user and trusted project env files to `process.env`. A preview inherits the parent
 * environment and does nothing here. A blocked key keeps its inherited value and reports a warning; an
 * unreadable file or an unresolved reference reports an error and leaves the other entries intact.
 */
export async function loadEnvFiles(options: {
  userHome: string
  projectRoot: string
  trusted: boolean
  report?: Report
}): Promise<void> {
  const { userHome, projectRoot, trusted, report } = options
  if (process.env.ULTIMATE_INSTANCE_OWNER) return
  const base = { ...process.env }
  const merged = await readEnvFile({
    file: join(userHome, '.ultimate/env'),
    base,
    userHome,
    report,
  })
  if (trusted) {
    const project = await readEnvFile({
      file: join(projectRoot, '.ultimate/env'),
      base,
      userHome,
      report,
    })
    for (const [key, value] of project) merged.set(key, value)
  }
  const prepend = splitPath(merged.get('PATH_PREPEND'))
  const append = splitPath(merged.get('PATH_APPEND'))
  for (const [key, value] of merged) {
    if (PATH_KEYS.has(key)) continue
    process.env[key] = value
  }
  if (prepend.length > 0 || append.length > 0) {
    const inherited = base.PATH ? [base.PATH] : []
    process.env.PATH = [...prepend, ...inherited, ...append].join(':')
  }
}
