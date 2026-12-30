/** CLI permissions: one `ToolGuards` check that applies the allow, soft and hard rules to `bash` and `process run`. */
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { defineExtension, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ExtensionAction } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { onCommit } from '@ultimate/lib/commits.ts'
import { Allowances, allowanceStore } from './allowances.ts'
import type { Allowance } from './allowances.ts'
import { CliPermissionRules } from './api.ts'
import { permissionCheck } from './check.ts'
import type { Rule } from './matching.ts'
import { extensionRules, rulesService } from './registry.ts'
import { requestPermissionTool } from './request-permission.ts'
import { EndAction, ListAction } from './refs.ts'
import type { ListedRule } from './refs.ts'
import {
  DEFAULT_BANNED_PATTERNS,
  readBannedLayer,
  readBannedPatterns,
  readPermissionLayers,
  readPermissionRules,
} from './settings.ts'

/** Reinstall on a settings change, so a changed `cliPermissions` rule applies without a restart. */
export const reloadOnSettings = true

/** The allowances document is part of the project's documents on conversation 1. */
export const docs = [Allowances]

/** Built-in rules: hard `sudo *` for every user; soft rules live in settings, not here. */
const builtInRules: readonly Rule[] = [
  { pattern: 'sudo *', level: 'hard', source: { kind: 'built-in' } },
]

const listed = (rule: Rule): ListedRule => ({
  pattern: rule.pattern,
  level: rule.level,
  ...(rule.message === undefined ? {} : { message: rule.message }),
})

function isPositiveInteger(value: unknown): value is number {
  // Stryker disable next-line ConditionalExpression: Number.isSafeInteger rejects every non-number too.
  if (typeof value !== 'number') return false
  return Number.isSafeInteger(value) && value > 0
}

function endInput(args: unknown): { conversation: number; value: string } {
  const fields = (args ?? {}) as { conversation?: unknown; value?: unknown }
  if (!isPositiveInteger(fields.conversation))
    throw new Error('Conversation must be a positive integer')
  if (typeof fields.value !== 'string' || !fields.value.trim())
    throw new Error('Value must be a non-empty pattern')
  return { conversation: fields.conversation, value: fields.value }
}

/** `end` removes an allowance at the user's click; agents cannot end an allowance. */
export const userActions = ['end']

export const actions: Record<string, ExtensionAction> = {
  list: implementAction(ListAction, async (_args, { host }) => {
    const trusted = host.projectAccess?.trusted() === true
    const layers = await readPermissionLayers(host, trusted)
    const banned = await readBannedLayer(host)
    return {
      projectPath: layers.projectFile,
      userPath: layers.userFile,
      trusted,
      project: layers.project.map(listed),
      user: layers.user.map(listed),
      extensions: extensionRules(host).map((rule) => ({
        ...listed(rule),
        extension: rule.source.name,
      })),
      builtIn: builtInRules.map(listed),
      banned: { patterns: [...banned.patterns], source: banned.source },
    }
  }),
  end: implementAction(EndAction, async (args, { host }) => {
    const { conversation, value } = endInput(args)
    return { ended: await allowanceStore(host, Date.now).end(conversation, value) }
  }),
}

type CliPermissionsHost = Pick<
  ExtensionHost,
  | 'userHome'
  | 'projectRoot'
  | 'projectSettings'
  | 'projectSetup'
  | 'notice'
  | 'resource'
  | 'onRelease'
  | 'implement'
  | 'need'
  | 'onOpen'
  | 'onClose'
  | 'harness'
>

export default function cliPermissions(host: CliPermissionsHost, now: () => number = Date.now) {
  host.implement(CliPermissionRules, rulesService(host))
  const guards = host.need(ToolGuards)
  const messages = host.need(MessagesApi)
  const allowances = allowanceStore(host, now)
  // Stryker disable next-line ArrayDeclaration: onOpen sets the rules and banned patterns before the tool is called.
  let settingRules: readonly Rule[] = []
  let bannedPatterns: readonly string[] = DEFAULT_BANNED_PATTERNS
  let remove: (() => void) | undefined
  let unsubscribe: (() => void) | undefined
  const rulesNow = () => [...settingRules, ...extensionRules(host), ...builtInRules]
  const bannedNow = () => bannedPatterns
  host.onOpen(async () => {
    settingRules = await readPermissionRules(host)
    bannedPatterns = await readBannedPatterns(host)
    const doc = await host.harness().snapshot(Allowances, ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT)
    allowances.load(doc?.allowances ?? [])
    unsubscribe?.()
    unsubscribe = onCommit(host.harness(), (publication) => {
      for (const change of publication.changes) {
        if (
          change.type === 'document' &&
          change.kind === 'change' &&
          change.record.kind === Allowances.definition.kind &&
          change.conversationId === ROOT_CONVERSATION_ID
        ) {
          const value = change.value as { allowances?: Allowance[] }
          allowances.load(Array.isArray(value.allowances) ? value.allowances : [])
        }
      }
    })
    remove = guards.register(
      'cli-permissions',
      permissionCheck(rulesNow, (conversation, command, display, callId) =>
        allowances.cover(conversation, command, display, callId),
      ),
    )
  })
  host.onClose(async () => {
    unsubscribe?.()
    unsubscribe = undefined
    remove?.()
    remove = undefined
    await allowances.flush()
  })
  return defineExtension({
    name: 'cli-permissions',
    tools: [
      requestPermissionTool({
        host,
        messages,
        rules: rulesNow,
        banned: bannedNow,
        allowances,
        now,
      }),
    ],
  })
}
