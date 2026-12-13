/** The command action: runs a shell command to completion on each fire, in its own folder. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { validateName } from '@ultimate/lib/secrets.ts'
import { outcomeOf, startCommand, stopCommand, stopRecorded } from '../runner.ts'
import type { ActionProvider, KindArgs, RunPatch } from '../types.ts'
import { text as textOf } from '../types.ts'

/** A run a restart found unfinished: stopped, and recorded as failed with this reason. */
export const RESTART_REASON = 'stopped when the server restarted'

export function commandAction(host: ExtensionHost): ActionProvider {
  return {
    label: 'Run a command',
    help: "Runs in the automation's own folder and waits for the exit code. Output and exit code are kept for the last 50 runs.",
    fields: [
      {
        name: 'command',
        label: 'Command',
        control: 'textarea',
        required: true,
        placeholder: 'gh pr checks 812 --repo example/app',
        help: 'Pass the repository or path explicitly: the folder is the automation’s own.',
      },
      {
        name: 'secrets',
        label: 'Secrets',
        control: 'list',
        placeholder: 'GH_TOKEN',
        help: 'optional: the Secrets these names give the command, and nothing else',
      },
    ],
    check(args) {
      if (typeof args.command !== 'string' || !args.command.trim())
        throw new Error('A command is required')
      const secrets = Array.isArray(args.secrets)
        ? args.secrets.map((name) => textOf(name).trim())
        : []
      secrets.forEach(validateName)
      const stored: KindArgs = { command: args.command.trim() }
      if (secrets.length) stored.secrets = secrets
      return stored
    },
    describe: () => 'runs a command',
    async fire({ automation, run, after, settle }) {
      // The outside work runs after the fire commits, so it holds plain values, never the record.
      const id = automation.id
      const runId = run.id
      const command = textOf(automation.action.command)
      const secrets = Array.isArray(automation.action.secrets)
        ? automation.action.secrets.map((name) => textOf(name))
        : undefined
      after(() =>
        startCommand(host, { automation: { id }, run: { id: runId }, command, secrets }, (patch) =>
          settle(patch),
        ),
      )
      return { outcome: 'running' }
    },
    async stop({ automation, run }) {
      await stopCommand(host, automation.id, run.id)
    },
    /**
     * A restart settles what it finds: a command that wrote its exit code keeps it, one still running is stopped and
     * recorded as failed, and nothing of it is left.
     */
    async recover({ automation, run }): Promise<RunPatch | undefined> {
      const finished = await outcomeOf(host, automation.id, run.id)
      if (finished) return finished
      await stopRecorded(host, automation.id, run.id).catch(() => {
        // A group this process may not signal is reported by its pid file; the record still says it failed.
      })
      return { outcome: 'failed', reason: RESTART_REASON }
    },
  }
}
