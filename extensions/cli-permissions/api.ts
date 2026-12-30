/** CLI permissions: command rules with the levels allow, soft and hard, and the kind registry that optional extensions add rules to. */
import { defineApi } from '@ultimate/shared/extension-api.ts'

/** A level of a CLI permission rule: allow runs the command, soft needs the user's request, hard needs the user's permission. */
export type CliPermissionLevel = 'allow' | 'soft' | 'hard'

/** A rule from settings or built-in defaults: a command pattern, its level and an optional message for the refusal. */
export type CliPermissionRule = {
  /** The command pattern: `*` matches any characters. */
  pattern: string
  /** The level that applies when this pattern wins. */
  level: CliPermissionLevel
  /** A message added to the refusal, such as what to use instead. */
  message?: string
}

/** A rule that an optional extension registers: soft or hard only, so no extension can allow a command. */
export type ExtensionCliPermissionRule = {
  /** The command pattern: `*` matches any characters. */
  pattern: string
  /** `soft` refuses with guidance; `hard` refuses and tells the agent to ask the user. */
  level: 'soft' | 'hard'
  /** A message added to the refusal, such as what to use instead. */
  message?: string
}

/** The kind registry of command rules that optional extensions add to CLI permissions. */
export type CliPermissionRulesService = {
  /**
   * Register the `rules` of extension `name`, which a refusal names as its source. Call it in `host.onOpen` and call
   * the returned remover in `host.onClose`. A blank or duplicate `name` throws, and a rule whose level is not `soft`
   * or `hard` throws.
   */
  register(name: string, rules: readonly ExtensionCliPermissionRule[]): () => void
}

/** The rules registry that optional extensions contribute to; `need` it to add soft or hard rules. */
export const CliPermissionRules = defineApi<CliPermissionRulesService>()('cli-permissions.rules')

export const tier = 'core'
