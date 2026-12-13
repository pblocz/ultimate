/** The real process groups: one per command, `lib/process-group.ts` doing the signalling. */
import { constants as osConstants } from 'node:os'
import { closeOutput, groupAlive, spawnGroup, stopGroup } from '@ultimate/lib/process-group.ts'
import type { Launch, Launcher, Running } from './api.ts'

/** The shell a command runs in: it writes the exit code itself, so a server that dies mid-command still leaves it. */
const wrapper = ({ command, exitFile }: Pick<Launch, 'command' | 'exitFile'>) =>
  `unset NODE_ENV\n${command}\ncode=$?\nprintf '%s' "$code" > ${JSON.stringify(exitFile)}\n`

export const groups: Launcher = {
  start(options): Running {
    const group = spawnGroup('/bin/sh', ['-c', wrapper(options)], {
      cwd: options.cwd,
      env: options.env,
      pidFile: options.pidFile,
    })
    for (const stream of [group.child.stdout, group.child.stderr]) {
      stream.setEncoding('utf8')
      stream.on('data', (text: string) => options.onOutput(text))
    }
    const ended = new Promise<number | null>((resolve) => {
      group.child.once('error', () => resolve(null))
      group.child.once('exit', (code, signal) =>
        resolve(code ?? (signal ? 128 + (osConstants.signals[signal] ?? 0) : null)),
      )
    }).then(async (code) => {
      // The leader's exit drains the rest of its group; the pipes close once nothing of it is left.
      // A member this process may not signal survives; the output pipes still close from this end.
      await group.ended.catch(() => false)
      await closeOutput(group)
      return code
    })
    return {
      ...(group.child.pid === undefined ? {} : { pid: group.child.pid }),
      ended,
      stop: async () => {
        const { pid } = group.child
        if (pid !== undefined)
          await stopGroup(pid, { leader: group, pidFile: options.pidFile })
      },
    }
  },
  async stop({ pid, pidFile }) {
    await stopGroup(pid, { pidFile })
  },
  alive: (pid) => groupAlive(pid),
}
