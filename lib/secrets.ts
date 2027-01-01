// Read-only access to the user's secret store, `~/.ultimate/secrets.json`, and the matcher of its stored values; the
// secrets extension owns writes.
import { open } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join } from 'node:path'

export type Store = {
  secrets: Record<
    string,
    // `disabled` is written only as `true`, but a hand edit can leave any value; `isDisabled` reads it.
    { value: string; updatedAt: string; redacted?: boolean; disabled?: unknown }
  >
}

/**
 * Whether a stored secret is disabled: every consumer reads it as missing. A missing field or `false` means enabled;
 * any other value disables it, so a bad hand edit fails safe.
 */
export const isDisabled = (item: Store['secrets'][string]) =>
  item.disabled !== undefined && item.disabled !== false
/** Host parts a secret matcher helper uses: the user home, host resource state and notices. */
export type SecretHost = {
  userHome: string
  resource<T>(key: string, create: () => T): T
  notice(
    message: string,
    options?: { untilSecretSet?: string; record?: boolean; level?: 'info' | 'warning' | 'error' },
  ): void
}

/** Replaces stored secret values and their encoded forms with `[secret NAME]` in text and in JSON. */
export type SecretMatcher = {
  /** `text` with every match replaced; `text` itself when nothing matches. */
  text(text: string): string
  /** `value` with every match in its strings and object keys replaced; `value` itself when nothing matches. */
  json<T>(value: T): T
}

export function validateName(name: unknown): asserts name is string {
  if (typeof name !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(name))
    throw new Error('Secret name must match ^[A-Z][A-Z0-9_]*$')
}
export function validateValue(value: unknown): asserts value is string {
  if (
    typeof value !== 'string' ||
    !value.length ||
    Buffer.byteLength(value) > 16384 ||
    /[\0\r\n]/.test(value)
  )
    throw new Error('Secret value must be non-empty, at most 16 KiB, with no NUL or newline')
}
export async function readStore(userHome: string): Promise<Store> {
  const path = join(userHome, '.ultimate/secrets.json')
  let file
  try {
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { secrets: {} }
    throw new Error('Cannot open secret store', { cause: error })
  }
  try {
    if ((await file.stat()).mode & 0o077)
      throw new Error('Secret store permissions are unsafe. Run chmod 600 ~/.ultimate/secrets.json')
    let data: Store
    try {
      data = JSON.parse(await file.readFile('utf8'))
      if (!data || !data.secrets || typeof data.secrets !== 'object' || Array.isArray(data.secrets))
        throw new Error()
      for (const [name, item] of Object.entries(data.secrets)) {
        validateName(name)
        validateValue(item.value)
        if (typeof item.updatedAt !== 'string') throw new Error()
      }
    } catch {
      throw new Error('Invalid secret store; repair ~/.ultimate/secrets.json or remove it')
    }
    return data
  } finally {
    await file.close()
  }
}
export async function readSecret(userHome: string, name: string): Promise<string | undefined> {
  validateName(name)
  const item = (await readStore(userHome)).secrets[name]
  return item && !isDisabled(item) ? item.value : undefined
}
type MatcherCache = { source?: string; matcher?: SecretMatcher }

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function redactJson<T>(value: T, replace: (text: string) => string): T {
  if (typeof value === 'string') return replace(value) as T
  if (Array.isArray(value)) {
    let changed = false
    const items = value.map((item) => {
      const next = redactJson(item, replace)
      if (next !== item) changed = true
      return next
    })
    return (changed ? items : value) as T
  }
  if (value && typeof value === 'object') {
    let changed = false
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) {
      const nextKey = replace(key)
      const nextItem = redactJson(item, replace)
      if (nextKey !== key || nextItem !== item) changed = true
      out[nextKey] = nextItem
    }
    return (changed ? out : value) as T
  }
  return value
}

function buildMatcher(secrets: Store['secrets']): SecretMatcher {
  const replacementByNeedle = new Map<string, string>()
  for (const [name, item] of Object.entries(secrets).toSorted(([a], [b]) => a.localeCompare(b))) {
    // Only an explicit `false` turns the redaction off; a missing field or any other value fails safe as redacted.
    if (item.redacted === false) continue
    const value = item.value
    let urlEncoded = value
    try {
      urlEncoded = encodeURIComponent(value)
    } catch {
      // A lone surrogate cannot be URL-encoded; the raw and base64 forms still cover the value.
    }
    const replacement = `[secret ${name}]`
    for (const form of [
      value,
      Buffer.from(value).toString('base64'),
      Buffer.from(value).toString('base64url'),
      urlEncoded,
    ]) {
      if (!form || replacementByNeedle.has(form)) continue
      replacementByNeedle.set(form, replacement)
    }
  }
  if (!replacementByNeedle.size) return { text: (text) => text, json: (value) => value }
  const needles = [...replacementByNeedle.keys()].toSorted(
    (a, b) => b.length - a.length || a.localeCompare(b),
  )
  const pattern = new RegExp(needles.map(escapeRegExp).join('|'), 'g')
  const replace = (text: string) =>
    text.replace(pattern, (match) => replacementByNeedle.get(match) ?? match)
  return { text: replace, json: (value) => redactJson(value, replace) }
}

/**
 * The matcher of the values stored in `~/.ultimate/secrets.json`, cached in the host resource until the store's
 * values change. It re-reads the store at each call, so a new or replaced secret applies at once. When the store
 * cannot be read, it reports one notice for the problem and returns `undefined`, leaving callers to pass text on.
 */
export async function secretMatcher(host: SecretHost): Promise<SecretMatcher | undefined> {
  const cache = host.resource('secrets.matcher', (): MatcherCache => ({}))
  const reported = host.resource('secrets.reported', () => new Set<string>())
  let store: Store
  try {
    store = await readStore(host.userHome)
  } catch (error) {
    cache.source = undefined
    cache.matcher = undefined
    const reason = error instanceof Error ? error.message : String(error)
    const message = `Secret redaction is off: ${reason}`
    if (!reported.has(message)) {
      reported.add(message)
      host.notice(message)
    }
    return undefined
  }
  const source = JSON.stringify(
    Object.entries(store.secrets).map(([name, item]) => [
      name,
      item.value,
      item.redacted === false,
    ]),
  )
  if (cache.source === source && cache.matcher) return cache.matcher
  const matcher = buildMatcher(store.secrets)
  cache.source = source
  cache.matcher = matcher
  return matcher
}

/** Every stored secret without its value, disabled ones included, for the Secrets section. */
export async function storedSecrets(userHome: string) {
  return Object.entries((await readStore(userHome)).secrets).map(([name, item]) => ({
    name,
    set: true,
    updatedAt: item.updatedAt,
    redacted: item.redacted !== false,
    disabled: isDisabled(item),
  }))
}

/** The stored secrets that consumers can read, without values: a disabled secret is left out. */
export async function secretMetadata(userHome: string) {
  return (await storedSecrets(userHome)).filter((item) => !item.disabled)
}
