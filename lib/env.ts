// Load `~/.ultimate/env` and a trusted `<project>/.ultimate/env` into the server process environment at startup,
// and reload them live when the env files, a referenced secret or project trust changes.
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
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

/** Whether the env loader drops `key`, wherever an env file sets it. */
export const isBlockedEnvKey = (key: string) =>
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

/** One assignment in an env file, with the offsets an editor changes and the lines it occupies. */
export type EnvAssignment = {
  key: string
  /** Offset of the key's first character, after indentation and any `export ` prefix. */
  keyStart: number
  /** Offset just past the value: after a closing quote or the trimmed unquoted value. */
  valueEnd: number
  /** Offset of the assignment's first line. */
  lineStart: number
  /** Offset just past the assignment's last line and its newline when it has one. */
  lineStop: number
}

/**
 * `parseEnv` returns keys sorted, so scan lines for the assignments in file order. A quoted value may span lines:
 * the closing quote on a later line ends that assignment, and an unquoted value ends at `#` or the line end.
 */
export function envAssignments(content: string): EnvAssignment[] {
  const assignments: EnvAssignment[] = []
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
        let valuePos = equal + 1
        while (assignment[valuePos] === ' ' || assignment[valuePos] === '\t') valuePos++
        const valueStart = pos + valuePos
        const quote = assignment[valuePos]
        let valueEnd = lineEnd
        if (quote === '"' || quote === "'" || quote === '`') {
          const close = content.indexOf(quote, valueStart + 1)
          if (close > lineEnd) {
            const afterClose = content.indexOf('\n', close)
            // Stryker disable next-line ArithmeticOperator: the single character before the newline has no assignment key, so the scan advances the same way
            next = afterClose === -1 ? content.length : afterClose + 1
            valueEnd = close + 1
          } else if (close !== -1) {
            valueEnd = close + 1
          }
        } else {
          const hash = assignment.indexOf('#', valuePos)
          valueEnd = hash === -1 ? lineEnd : pos + hash
          while (
            valueEnd > valueStart &&
            (content[valueEnd - 1] === ' ' || content[valueEnd - 1] === '\t')
          )
            valueEnd--
        }
        if (key) assignments.push({ key, keyStart: pos, valueEnd, lineStart, lineStop: next })
      }
    }
    lineStart = next
  }
  return assignments
}

/** The keys of `envAssignments`, each once, in the order its first assignment appears. */
function assignmentKeys(content: string): string[] {
  return [...new Set(envAssignments(content).map((assignment) => assignment.key))]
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
    if (isBlockedEnvKey(key)) {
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

/** How long watcher events coalesce before one reload. */
export const ENV_RELOAD_DEBOUNCE_MS = 100

/** Events the server watcher emits for files: created, changed and removed. */
export type EnvWatcherEvent = 'add' | 'change' | 'unlink'

export interface EnvWatcher {
  add(paths: string[]): unknown
  on(event: 'all', listener: (event: string, path: string) => void): unknown
  off(event: 'all', listener: (event: string, path: string) => void): unknown
}

/** The server's watch seam: `attach` connects to the current watcher and returns its cleanup. */
export type EnvWatch = (attach: (watcher: EnvWatcher) => () => void) => () => void

interface Layer {
  /** Effective values the env files set, without the PATH composition keys. */
  keys: Map<string, string>
  /** Composed PATH when PATH_PREPEND or PATH_APPEND has an entry. */
  path?: string
}

async function loadLayer(options: {
  base: NodeJS.ProcessEnv
  userHome: string
  projectRoot: string
  trusted: () => boolean | Promise<boolean>
  report?: Report
}): Promise<Layer> {
  const { base, userHome, projectRoot, trusted, report } = options
  const merged = await readEnvFile({
    file: join(userHome, '.ultimate/env'),
    base,
    userHome,
    report,
  })
  if (await trusted()) {
    const project = await readEnvFile({
      file: join(projectRoot, '.ultimate/env'),
      base,
      userHome,
      report,
    })
    for (const [key, value] of project) merged.set(key, value)
  }
  const keys = new Map<string, string>()
  for (const [key, value] of merged) if (!PATH_KEYS.has(key)) keys.set(key, value)
  const prepend = splitPath(merged.get('PATH_PREPEND'))
  const append = splitPath(merged.get('PATH_APPEND'))
  let path: string | undefined
  if (prepend.length > 0 || append.length > 0) {
    const inherited = base.PATH ? [base.PATH] : []
    path = [...prepend, ...inherited, ...append].join(':')
  }
  return { keys, path }
}

function sameLayer(a: Layer, b: Layer): boolean {
  if (a.path !== b.path || a.keys.size !== b.keys.size) return false
  for (const [key, value] of a.keys) if (b.keys.get(key) !== value) return false
  return true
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
  const layer = await loadLayer({
    base,
    userHome,
    projectRoot,
    trusted: () => trusted,
    report,
  })
  for (const [key, value] of layer.keys) process.env[key] = value
  if (layer.path !== undefined) process.env.PATH = layer.path
}

export interface EnvControllerOptions {
  userHome: string
  projectRoot: string
  /** Reads project trust for each load; callers skip it when the project has no env file. */
  trusted: () => boolean | Promise<boolean>
  report?: Report
}

export interface EnvController {
  /** Re-read the env files, secrets and trust, and apply their diff to `process.env`. */
  reload(): Promise<void>
  /** Attach the env watcher through the server watch seam. Returns the cleanup function. */
  watch(watch: EnvWatch): () => void
  /** Whether the effective PATH or the keys the env layer sets differ from their boot values. */
  changed(): boolean
  /** Stop watching and cancel pending reload work. */
  close(): Promise<void>
  /** Reloads applied since boot. */
  readonly reloads: number
  /** Call `listener` after a reload changes the effective layer. Returns the unsubscribe function. */
  onChange(listener: () => void): () => void
}

/**
 * Load the env files and watch them, the secret store and the project trust store for live reload.
 * Each reload rebuilds the layer from the fixed base environment and applies only the keys the layer owns,
 * restoring a removed, skipped or blocked key to its base value. A reload whose effective values change
 * reports one info notice; identical warnings and errors from consecutive reloads report once.
 */
export async function createEnvController(options: EnvControllerOptions): Promise<EnvController> {
  const { userHome, projectRoot, trusted, report } = options
  const base = { ...process.env }
  const preview = Boolean(process.env.ULTIMATE_INSTANCE_OWNER)
  let applied: Layer = { keys: new Map(), path: undefined }
  let boot: Layer = applied
  let previousNotices = new Set<string>()
  let closed = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: boolean | undefined
  let running: Promise<void> | undefined
  let stopWatch: (() => void) | undefined
  let reloadCount = 0
  const listeners = new Set<() => void>()

  const noticeKey = (notice: Notice) => `${notice.level}\0${notice.message}`
  const effectivePath = (layer: Layer) => layer.path ?? base.PATH

  const applyLayer = (layer: Layer) => {
    for (const key of new Set([...applied.keys.keys(), ...layer.keys.keys()])) {
      const next = layer.keys.get(key)
      if (next !== undefined) {
        process.env[key] = next
        continue
      }
      const inherited = base[key]
      if (inherited !== undefined) process.env[key] = inherited
      else delete process.env[key]
    }
    if (layer.path !== undefined) process.env.PATH = layer.path
    else if (applied.path !== undefined) {
      if (base.PATH !== undefined) process.env.PATH = base.PATH
      else delete process.env.PATH
    }
    applied = layer
  }

  const loadOnce = async (initial: boolean) => {
    const current = new Set<string>()
    const layer = await loadLayer({
      base,
      userHome,
      projectRoot,
      trusted,
      report: (notice) => {
        const key = noticeKey(notice)
        current.add(key)
        if (initial || (!closed && !previousNotices.has(key))) report?.(notice)
      },
    })
    if (closed) return
    if (initial) {
      applyLayer(layer)
      boot = layer
      previousNotices = current
      return
    }
    const valuesChanged = !sameLayer(layer, applied)
    applyLayer(layer)
    previousNotices = current
    reloadCount++
    if (valuesChanged) {
      report?.({ level: 'info', message: 'Environment variables reloaded from the env files' })
      for (const listener of listeners) listener()
    }
  }

  const runLoop = async () => {
    let again = true
    while (again) {
      pending = false
      await loadOnce(false)
      again = pending && !closed
    }
  }

  const launch = (): Promise<void> => {
    let done: Promise<void>
    done = runLoop().finally(() => {
      running = undefined
    })
    running = done
    return done
  }

  const start = (): Promise<void> => {
    if (running) {
      pending = true
      return running
    }
    return launch()
  }

  const schedule = () => {
    if (running) {
      pending = true
      return
    }
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      running = launch()
    }, ENV_RELOAD_DEBOUNCE_MS)
  }

  if (!preview) await loadOnce(true)

  return {
    get reloads() {
      return reloadCount
    },
    onChange(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    reload() {
      if (preview || closed) return Promise.resolve()
      clearTimeout(timer)
      timer = undefined
      return start()
    },
    changed() {
      if (effectivePath(applied) !== effectivePath(boot)) return true
      for (const key of new Set([...boot.keys.keys(), ...applied.keys.keys()]))
        if (boot.keys.get(key) !== applied.keys.get(key)) return true
      return false
    },
    watch(watchSeam) {
      if (preview || closed || stopWatch) return stopWatch ?? (() => {})
      const targets = new Set(
        [
          join(userHome, '.ultimate/env'),
          join(projectRoot, '.ultimate/env'),
          join(userHome, '.ultimate/secrets.json'),
          join(userHome, '.ultimate/trust.json'),
        ].map((path) => resolve(path)),
      )
      const onPath = (_event: string, path: string) => {
        if (targets.has(resolve(path))) schedule()
      }
      const stop = watchSeam((watcher) => {
        watcher.add([...targets])
        watcher.on('all', onPath)
        return () => watcher.off('all', onPath)
      })
      stopWatch = () => {
        stopWatch = undefined
        stop()
      }
      return stopWatch
    },
    async close() {
      closed = true
      clearTimeout(timer)
      timer = undefined
      stopWatch?.()
      await running
    },
  }
}
