import { chmod, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { writeJson } from '@ultimate/lib/json-file.ts'
import { readStore, validateName, validateValue } from '@ultimate/lib/secrets.ts'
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

/** Set or (without `value`) remove a secret under the shared file lock, writing the store atomically with mode 600. */
export async function writeSecret(
  userHome: string,
  name: string,
  value?: string,
): Promise<Written> {
  validateName(name)
  if (value !== undefined) validateValue(value)
  return withStore<Written>(userHome, (store) => {
    const updatedAt = new Date().toISOString()
    if (value === undefined) {
      delete store.secrets[name]
      return { name, set: false }
    }
    // A replaced value keeps the redaction choice; any other stored field counts as redacted.
    store.secrets[name] = {
      value,
      updatedAt,
      ...(store.secrets[name]?.redacted === false ? { redacted: false } : {}),
    }
    return { name, set: true, updatedAt }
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
