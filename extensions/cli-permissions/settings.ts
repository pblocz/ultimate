/** The `cliPermissions` key of both settings files: parsed into rules, with one notice for each invalid entry. */
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { readLayeredSetting, readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { CliPermissionLevel } from './api.ts'
import type { Rule, RuleSource } from './matching.ts'

type SettingsHost = Pick<
  ExtensionHost,
  'userHome' | 'projectRoot' | 'projectSettings' | 'notice' | 'resource'
>

const levels: readonly CliPermissionLevel[] = ['allow', 'soft', 'hard']

/** The patterns banned from a permanent rule when `cliPermissions.banned` is unset. */
export const DEFAULT_BANNED_PATTERNS: readonly string[] = [
  'sudo *',
  'sudo bash *',
  'sudo bash -c *',
  'sudo sh *',
  'sudo sh -c *',
  'sudo rm *',
  'sudo rm -rf *',
  'sudo su *',
]

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseEntry(entry: unknown): { pattern: string; message?: string } | undefined {
  if (typeof entry === 'string') return entry.trim() ? { pattern: entry } : undefined
  if (!isObject(entry)) return undefined
  const { pattern, message } = entry
  if (typeof pattern !== 'string' || !pattern.trim()) return undefined
  if (message !== undefined && typeof message !== 'string') return undefined
  return { pattern, message }
}

/** The rules of one settings object for `source`, reporting each invalid entry with the file that holds it. */
export function layerRules(
  settings: JsonObject,
  source: RuleSource,
  file: string,
  report: (message: string) => void,
): Rule[] {
  const configured = settings.cliPermissions
  if (configured === undefined) return []
  if (!isObject(configured)) {
    report(
      `Invalid cliPermissions ${JSON.stringify(configured)} in ${file}: expected an object with allow, soft and hard lists; ignoring it`,
    )
    return []
  }
  const rules: Rule[] = []
  for (const level of levels) {
    const entries = configured[level]
    if (entries === undefined) continue
    if (!Array.isArray(entries)) {
      report(
        `Invalid cliPermissions.${level} ${JSON.stringify(entries)} in ${file}: expected a list of patterns; ignoring it`,
      )
      continue
    }
    for (const entry of entries) {
      const parsed = parseEntry(entry)
      if (!parsed) {
        report(
          `Invalid cliPermissions.${level} entry ${JSON.stringify(entry)} in ${file}: expected a pattern string or { "pattern": string, "message"?: string } with a non-empty pattern; ignoring it`,
        )
        continue
      }
      rules.push({
        pattern: parsed.pattern,
        level,
        ...(parsed.message === undefined ? {} : { message: parsed.message }),
        source,
      })
    }
  }
  return rules
}

/** The active banned patterns and the layer they come from. */
export type BannedPatterns = {
  patterns: readonly string[]
  source: 'defaults' | 'user' | 'project'
}

/**
 * The banned patterns of `cliPermissions.banned`: a project value replaces the user value, and a user value replaces
 * the defaults. A value that is not a list of non-empty pattern strings is rejected in its layer with one notice.
 */
export async function readBannedLayer(host: SettingsHost): Promise<BannedPatterns> {
  const setting = await readLayeredSetting<readonly string[]>(host, 'cliPermissions.banned', {
    read: (settings) => {
      const configured = settings.cliPermissions
      if (!isObject(configured)) return undefined
      return configured.banned
    },
    parse: (raw) => {
      if (!Array.isArray(raw) || raw.some((entry) => typeof entry !== 'string' || !entry.trim()))
        return { ok: false, reason: 'expected a list of non-empty pattern strings' }
      return { ok: true, value: raw as string[] }
    },
  })
  if (setting.value === undefined) return { patterns: DEFAULT_BANNED_PATTERNS, source: 'defaults' }
  return { patterns: setting.value, source: setting.source }
}

export async function readBannedPatterns(host: SettingsHost): Promise<readonly string[]> {
  return (await readBannedLayer(host)).patterns
}

/** The rules of the two settings files, with their file paths and trust, read again on each call. */
export type PermissionRuleLayers = {
  trusted: boolean
  projectFile: string
  userFile: string
  project: Rule[]
  user: Rule[]
}

/** Read both settings files, reporting each invalid entry once while the server runs. */
export async function readPermissionLayers(
  host: SettingsHost,
  trusted: boolean,
): Promise<PermissionRuleLayers> {
  // Stryker disable next-line StringLiteral: the resource key is private to this extension; any stable key behaves the same.
  const reported = host.resource('cli-permissions.reported', () => new Set<string>())
  const report = (message: string) => {
    if (reported.has(message)) return
    reported.add(message)
    host.notice(message)
  }
  const projectFile = join(host.projectRoot, '.ultimate/settings.json')
  const userFile = userSettingsPath(host.userHome)
  const project = trusted ? await host.projectSettings() : {}
  // As readLayeredSetting: a missing or invalid settings file counts as unset and must not stop the extension.
  const user = await readSettings(userFile).catch((): JsonObject => ({}))
  return {
    trusted,
    projectFile,
    userFile,
    project: layerRules(project, { kind: 'project' }, projectFile, report),
    user: layerRules(user, { kind: 'user' }, userFile, report),
  }
}

/** The rules of the trusted project settings and the user settings, read when the extension opens. */
export async function readPermissionRules(host: SettingsHost): Promise<Rule[]> {
  const layers = await readPermissionLayers(host, true)
  return [...layers.project, ...layers.user]
}
