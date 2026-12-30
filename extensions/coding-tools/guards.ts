/** The guard registry of `coding-tools`: named checks that refuse a `bash`, `process run` or `read` call before it runs. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { GuardCall, GuardCheck, GuardsService } from './api.ts'
import { simpleCommands } from './long-sleep.ts'

/** The registered guards, in a host resource so a reload of `coding-tools` keeps the checks other extensions added. */
export function guardsOf(host: Pick<ExtensionHost, 'resource'>) {
  // Stryker disable next-line StringLiteral: the resource key is private to this extension; any stable key behaves the same.
  return host.resource('coding-tools.guards', () => new Map<string, GuardCheck>())
}

/** The registration point of `ToolGuards`; releasing the harness empties the registry. */
export function guardService(host: Pick<ExtensionHost, 'resource' | 'onRelease'>): GuardsService {
  const guards = guardsOf(host)
  host.onRelease(async () => guards.clear())
  const refusal = (call: GuardCall) => {
    for (const [name, check] of guards) {
      try {
        const message = check(call)
        if (message) return message
      } catch (error) {
        // A broken guard must not stop every command, as an unreadable secret store does not stop redaction.
        console.error(`Tool guard ${name} failed:`, error)
      }
    }
    return undefined
  }
  return {
    register(name, check) {
      if (!name.trim()) throw new Error('Expected a guard name')
      if (guards.has(name)) throw new Error(`Guard ${name} is already registered`)
      guards.set(name, check)
      // Only this registration: after a release emptied the map, the name may belong to a newer registration.
      return () => {
        if (guards.get(name) === check) guards.delete(name)
      }
    },
    refuseBash: (command, ids) =>
      refusal({
        tool: 'bash',
        command,
        commands: simpleCommands(command),
        conversationId: ids.conversationId,
        callId: ids.callId,
      }),
    refuseRead: (path, cwd) => refusal({ tool: 'read', path, cwd }),
  }
}
