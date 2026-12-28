/** The guard check that refuses commands and reads against the user's secret store. */
import { isAbsolute, join, resolve } from 'node:path'
import type { GuardCheck } from '@ultimate/ext/coding-tools/api.ts'

/** Why a call against the secret store is refused, and the correct way to use a secret. */
export const storeRefusal =
  'Refused: this call reads the secret store `~/.ultimate/secrets.json`. The user manages secrets in the Secrets section of the Settings page (⌘K → Secrets…). To use a secret in a command, reference it as `${NAME}` in an env file; tool results show stored values as `[secret NAME]`. `chmod`, `ls` and `stat` on the file still work.'

/** `path` as the read tool normalizes it: Unicode spaces become spaces and one leading `@` is dropped. */
function normalizePath(path: string) {
  const normalized = path.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
  return normalized.startsWith('@') ? normalized.slice(1) : normalized
}

/** `path` as an absolute path: `~/` against `home`, an absolute path as written, any other against `cwd`. */
function absolutePath(path: string, cwd: string, home: string) {
  const normalized = normalizePath(path)
  if (normalized.startsWith('~/')) return join(home, normalized.slice(2))
  return isAbsolute(normalized) ? resolve(normalized) : resolve(cwd, normalized)
}

/** The guard of the secret store for the user home `userHome`: refuses a command or read that names the store. */
export function storeCheck(userHome: string): GuardCheck {
  const storePath = '.ultimate/secrets.json'
  const allowedCommands = new Set(['chmod', 'ls', 'stat'])
  const assignment = /^[A-Za-z_][A-Za-z0-9_]*=/
  const store = resolve(join(userHome, storePath))
  return (call) => {
    if (call.tool === 'read')
      return absolutePath(call.path, call.cwd, userHome) === store ? storeRefusal : undefined
    for (const words of call.commands) {
      if (!words.some((word) => word.includes(storePath))) continue
      const first = words.find((word) => !assignment.test(word))
      if (!first || !allowedCommands.has(first)) return storeRefusal
    }
    return undefined
  }
}
