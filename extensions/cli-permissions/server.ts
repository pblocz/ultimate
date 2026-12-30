/** CLI permissions: one `ToolGuards` check that applies the allow, soft and hard rules to `bash` and `process run`. */
import { defineExtension } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import { CliPermissionRules } from './api.ts'
import { permissionCheck } from './check.ts'
import type { Rule } from './matching.ts'
import { extensionRules, rulesService } from './registry.ts'
import { readPermissionRules } from './settings.ts'

/** Reinstall on a settings change, so a changed `cliPermissions` rule applies without a restart. */
export const reloadOnSettings = true

/** Built-in rules: none yet; ULT-208.3 adds the default sudo rules. */
const builtInRules: readonly Rule[] = []

type CliPermissionsHost = Pick<
  ExtensionHost,
  | 'userHome'
  | 'projectRoot'
  | 'projectSettings'
  | 'notice'
  | 'resource'
  | 'onRelease'
  | 'implement'
  | 'need'
  | 'onOpen'
  | 'onClose'
>

export default function cliPermissions(host: CliPermissionsHost) {
  host.implement(CliPermissionRules, rulesService(host))
  const guards = host.need(ToolGuards)
  // Stryker disable next-line ArrayDeclaration: onOpen sets the rules before it registers the check.
  let settingRules: readonly Rule[] = []
  let remove: (() => void) | undefined
  const rulesNow = () => [...settingRules, ...extensionRules(host), ...builtInRules]
  host.onOpen(async () => {
    settingRules = await readPermissionRules(host)
    remove = guards.register('cli-permissions', permissionCheck(rulesNow))
  })
  host.onClose(async () => {
    remove?.()
    remove = undefined
  })
  return defineExtension({ name: 'cli-permissions' })
}
