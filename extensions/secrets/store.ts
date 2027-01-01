import { chmod, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { writeJson } from '@ultimate/lib/json-file.ts'
import { isDisabled, readStore, validateName, validateValue } from '@ultimate/lib/secrets.ts'
import type { Store } from '@ultimate/lib/secrets.ts'
import type { Written } from './refs.ts'
// oxlint-disable-next-line no-restricted-imports -- secret writes use the shared cross-process file lock
import { acquireLock } from '@ultimate/server/lock.ts'

/** Read and rewrite the store under the shared file lock, writing it atomically with mode 600. */
async function withStore<T>(userHome: string, update: (store: Store) => T): Promise<T> {
  const directory = join(userHome, '.ultimate')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await chmod(directory, 0o700)
  const path = join(directory, 'secrets.json')
  const lock = await acquireLock(path + '.lock', { pid: process.pid }, 120000)
  try {
    const store = await readStore(userHome)
    const result = update(store)
    await writeJson(path, store, { mode: 0o600 })
    return result
  } finally {
    await lock.close()
  }
}

/**
 * Set or (without `value`) remove a secret under the shared file lock, writing the store atomically with mode 600.
 * With `refuseDisabled` a disabled secret is not replaced: another extension's write must not overwrite a value the
 * user turned off, as push would replace its VAPID key when it reads the disabled key as missing.
 */
export async function writeSecret(
  userHome: string,
  name: string,
  value?: string,
  options: { refuseDisabled?: boolean } = {},
): Promise<Written> {
  validateName(name)
  if (value !== undefined) validateValue(value)
  return withStore<Written>(userHome, (store) => {
    const updatedAt = new Date().toISOString()
    if (value === undefined) {
      delete store.secrets[name]
      return { name, set: false }
    }
    const previous = store.secrets[name]
    const disabled = previous !== undefined && isDisabled(previous)
    if (disabled && options.refuseDisabled)
      throw new Error(`Secret ${name} is disabled; enable it in the Secrets section first`)
    // A replaced value keeps the redaction and disabled choices.
    store.secrets[name] = {
      value,
      updatedAt,
      ...(previous?.redacted === false ? { redacted: false } : {}),
      ...(disabled ? { disabled: true } : {}),
    }
    return { name, set: true, updatedAt }
  })
}

/** Disable a stored secret (`disabled: true`) or enable it (field removed); an unknown name fails. */
export async function disableSecret(
  userHome: string,
  name: string,
  disabled: boolean,
): Promise<Written> {
  validateName(name)
  return withStore<Written>(userHome, (store) => {
    const item = store.secrets[name]
    if (!item) throw new Error(`No stored secret named ${name}`)
    if (disabled) item.disabled = true
    else delete item.disabled
    return { name, set: true, updatedAt: item.updatedAt }
  })
}

/** Turn the redaction of a stored secret off (`redacted: false`) or on (field removed); an unknown name fails. */
export async function redactSecret(
  userHome: string,
  name: string,
  redacted: boolean,
): Promise<Written> {
  validateName(name)
  return withStore<Written>(userHome, (store) => {
    const item = store.secrets[name]
    if (!item) throw new Error(`No stored secret named ${name}`)
    if (redacted) delete item.redacted
    else item.redacted = false
    return { name, set: true, updatedAt: item.updatedAt }
  })
}
