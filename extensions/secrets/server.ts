import { defineExtension, hook, section, ToolTask } from '@earendil-works/pi-durable'
import type { ToolExecutionResult } from '@earendil-works/pi-durable'
import type { ExtensionAction } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { secretMatcher, storedSecrets, validateName, validateValue } from '@ultimate/lib/secrets.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import { disableSecret, redactSecret, writeSecret } from './store.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { SecretsApi } from './api.ts'
import { storeCheck } from './guard.ts'
import { DeleteAction, DisableAction, ListAction, RedactAction, SetAction } from './refs.ts'

async function redactResult(
  host: ExtensionHost,
  result: ToolExecutionResult,
): Promise<ToolExecutionResult> {
  const matcher = await secretMatcher(host)
  if (!matcher) return result
  const output = result.output?.map((part) => {
    if (part.type !== 'text') return part
    const text = matcher.text(part.text)
    return text === part.text ? part : { ...part, text }
  })
  const structuredOutput = matcher.json(result.structuredOutput)
  const details = matcher.json(result.details)
  const diagnostics = result.diagnostics?.map((item) => {
    const message = matcher.text(item.message)
    return message === item.message ? item : { ...item, message }
  })
  const outputChanged = output?.some((part, index) => part !== result.output![index]) ?? false
  const diagnosticsChanged =
    diagnostics?.some((item, index) => item !== result.diagnostics![index]) ?? false
  if (
    !outputChanged &&
    structuredOutput === result.structuredOutput &&
    details === result.details &&
    !diagnosticsChanged
  )
    return result
  return {
    ...result,
    ...(outputChanged ? { output } : {}),
    ...(structuredOutput !== result.structuredOutput ? { structuredOutput } : {}),
    ...(details !== result.details ? { details } : {}),
    ...(diagnosticsChanged ? { diagnostics } : {}),
  }
}

export default function secrets(host: ExtensionHost) {
  host.implement(SecretsApi, {
    set: (name, value) => writeSecret(host.userHome, name, value, { refuseDisabled: true }),
  })
  const guards = host.need(ToolGuards)
  let remove: (() => void) | undefined
  host.onOpen(async () => {
    remove = guards.register('secrets.store', storeCheck(host.userHome))
  })
  host.onClose(async () => {
    remove?.()
    remove = undefined
  })
  return defineExtension({
    name: 'secrets',
    sections: [
      section(
        'secrets',
        () =>
          'Secrets are managed by the user in the Secrets section of the Settings page (⌘K → Secrets…). Never read, print, or copy ~/.ultimate/secrets.json. Tool results show a stored secret value as `[secret NAME]`. When a tool reports a missing secret, tell the user its name and where to add it.',
      ),
    ],
    hooks: [
      hook(ToolTask, {
        afterTool: async (_call, result) => redactResult(host, result),
      }),
    ],
  })
}
export const userActions = ['set', 'delete', 'redact', 'disable']

export const actions: Record<string, ExtensionAction> = {
  list: implementAction(ListAction, async (_args, { host }) => {
    const items = new Map<
      string,
      {
        name: string
        description?: string
        url?: string
        provider?: string
        declaredBy: string[]
        via?: string
        set: boolean
        updatedAt?: string
        redacted?: boolean
        disabled?: boolean
      }
    >()
    for (const extension of host.extensions()) {
      if (!extension.enabled || !extension.server || extension.server.error) continue
      for (const declaration of extension.server.secrets ?? []) {
        const item = items.get(declaration.name) ?? { ...declaration, declaredBy: [], set: false }
        item.declaredBy.push(extension.name)
        items.set(declaration.name, item)
      }
    }
    for (const metadata of await storedSecrets(host.userHome)) {
      items.set(metadata.name, {
        ...items.get(metadata.name),
        ...metadata,
        declaredBy: items.get(metadata.name)?.declaredBy ?? [],
      })
    }
    for (const item of items.values()) {
      if (item.provider && host.modelRuntime.getProviderAuthStatus(item.provider).configured)
        item.via = item.provider
      delete item.provider
    }
    return [...items.values()].toSorted((a, b) => a.name.localeCompare(b.name))
  }),
  set: implementAction(SetAction, async (args, { host }) => {
    const input = args as { name?: unknown; value?: unknown } | null
    validateName(input?.name)
    validateValue(input?.value)
    return writeSecret(host.userHome, input.name, input.value)
  }),
  delete: implementAction(DeleteAction, async (args, { host }) => {
    const input = args as { name?: unknown } | null
    validateName(input?.name)
    return writeSecret(host.userHome, input.name)
  }),
  redact: implementAction(RedactAction, async (args, { host }) => {
    const input = (args ?? {}) as { name?: unknown; redacted?: unknown }
    validateName(input.name)
    if (typeof input.redacted !== 'boolean') throw new Error('Redacted must be true or false')
    return redactSecret(host.userHome, input.name, input.redacted)
  }),
  disable: implementAction(DisableAction, async (args, { host }) => {
    const input = (args ?? {}) as { name?: unknown; disabled?: unknown }
    validateName(input.name)
    if (typeof input.disabled !== 'boolean') throw new Error('Disabled must be true or false')
    return disableSecret(host.userHome, input.name, input.disabled)
  }),
}
