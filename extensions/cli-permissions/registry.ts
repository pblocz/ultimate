/** The kind registry `cli-permissions.rules`: soft and hard rules that optional extensions register. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { CliPermissionRulesService, ExtensionCliPermissionRule } from './api.ts'
import type { Rule } from './matching.ts'

/** The registered rules by extension name, in a host resource so a reinstall of cli-permissions keeps them. */
export function rulesOf(host: Pick<ExtensionHost, 'resource'>) {
  return host.resource(
    // Stryker disable next-line StringLiteral: the resource key is private to this extension; any stable key behaves the same.
    'cli-permissions.rules',
    () => new Map<string, ExtensionCliPermissionRule[]>(),
  )
}

/** Validate and copy one registered rule; an allow level or an empty pattern throws. */
function checkedRule(rule: ExtensionCliPermissionRule): ExtensionCliPermissionRule {
  const level: string = rule.level
  if (level === 'allow') throw new Error('An extension cannot register an allow rule')
  if (level !== 'soft' && level !== 'hard')
    throw new Error(`A CLI permission rule must have level soft or hard, not ${level}`)
  if (typeof rule.pattern !== 'string' || !rule.pattern.trim())
    throw new Error('A CLI permission rule needs a pattern')
  if (rule.message !== undefined && typeof rule.message !== 'string')
    throw new Error('A CLI permission rule message must be a string')
  return {
    pattern: rule.pattern,
    level,
    message: rule.message,
  }
}

/** The registration point of `CliPermissionRules`; releasing the harness empties the registry. */
export function rulesService(
  host: Pick<ExtensionHost, 'resource' | 'onRelease'>,
): CliPermissionRulesService {
  const entries = rulesOf(host)
  host.onRelease(async () => entries.clear())
  return {
    register(name, rules) {
      if (!name.trim()) throw new Error('Expected an extension name')
      if (entries.has(name))
        throw new Error(`CLI permission rules for ${name} are already registered`)
      const copy = rules.map(checkedRule)
      entries.set(name, copy)
      // Only this registration: after a release emptied the map, the name may belong to a newer registration.
      return () => {
        if (entries.get(name) === copy) entries.delete(name)
      }
    },
  }
}

/** An extension's rule with its extension name as its source. */
export type ExtensionRule = Rule & { source: { kind: 'extension'; name: string } }

/** The rules of every registered extension, in registration order, with the extension name as their source. */
export function extensionRules(host: Pick<ExtensionHost, 'resource'>): ExtensionRule[] {
  return [...rulesOf(host)].flatMap(([name, rules]) =>
    rules.map((rule) => ({
      pattern: rule.pattern,
      level: rule.level,
      ...(rule.message === undefined ? {} : { message: rule.message }),
      source: { kind: 'extension' as const, name },
    })),
  )
}
