/**
 * The durable command runner: one folder per fire, `output.log` written by the command itself, and `pid` / `exit`
 * files that let a restart adopt or settle what it left. Nothing pipes output through this server, and `pause` and
 * `delete` stop the whole command, descendants in their own groups included.
 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { identify, realClock, spawnOutputGroup, stopTree } from '@ultimate/lib/process-group.ts'
import type { Clock, StartedGroup } from '@ultimate/lib/process-group.ts'
import { isDisabled, readStore, validateName } from '@ultimate/lib/secrets.ts'
import type { RunPatch } from './types.ts'

/** The reason a run records when its command ended without writing an exit code. */
export const NO_EXIT = 'the command ended without an exit code'

/**
 * What the runner needs from the machine: start a command's wrapper shell, stop a process tree, tell whether a
 * recorded process is still the same one, and the clock that paces the checks of an adopted run. Real process groups
 * and timers by default; a fast test gives fakes.
 */
export type Runner = {
  /** Start the wrapper shell in its own group, its stdout and stderr going straight to `stdout` and `stderr`. */
  launch(input: {
    script: string
    cwd: string
    env: NodeJS.ProcessEnv
    pidFile: string
    stdout: string
    stderr: string
    /** A file the shell holds as fd 3, inherited by its descendants as proof of ownership. */
    marker: string
  }): StartedGroup
  /** Stop process `pid` and every descendant group it leads, when its pid file says it is still ours. Returns whether a group was signalled. */
  stop(
    pid: number,
    options: { pidFile?: string; leader?: StartedGroup; marker?: string },
  ): Promise<boolean>
  /** Who process `pid` is now (its start time), or undefined when it is gone. */
  identify(pid: number): string | undefined
  /** Paces the checks of a run this server adopted. */
  clock: Clock
}

const realRunner: Runner = {
  launch: (input) =>
    spawnOutputGroup('/bin/sh', ['-c', input.script], {
      cwd: input.cwd,
      env: input.env,
      pidFile: input.pidFile,
      output: { stdout: input.stdout, stderr: input.stderr },
      marker: input.marker,
    }),
  stop: (pid, options) => stopTree(pid, options),
  identify,
  clock: realClock,
}

/** The runner of this host: real process operations and timers, unless a test put a fake in its resources. */
export const runnerOf = (host: Pick<ExtensionHost, 'resource'>): Runner =>
  host.resource('automations.runner', () => realRunner)

/** A command this process started or is preparing to start, so pause and delete can stop it. */
type Live = { group?: StartedGroup; pidFile: string; marker: string; stopped: boolean }
/** A run a restart left: watched from its own files, or being stopped by this server. */
type Watch = { stopping: boolean; closed: boolean }
type Runtime = { live: Map<string, Live>; watches: Map<string, Watch> }

/** What is running in this process and what it watches, so pause, delete and close can reach it. */
const runtimeOf = (host: Pick<ExtensionHost, 'resource' | 'onClose'>): Runtime =>
  host.resource('automations.runtime', () => {
    const runtime: Runtime = { live: new Map(), watches: new Map() }
    host.onClose(async () => {
      for (const watch of runtime.watches.values()) watch.closed = true
      runtime.watches.clear()
    })
    return runtime
  })

/** `~/.ultimate/automations/<project>`: one home keeps one set of folders. */
const automationsRoot = (host: Pick<ExtensionHost, 'userHome' | 'home'>) =>
  join(host.userHome, '.ultimate/automations', basename(host.home))
/** The automation's own folder: where its command starts, and where its state and runs live. */
export const automationFolder = (host: Pick<ExtensionHost, 'userHome' | 'home'>, id: string) =>
  join(automationsRoot(host), id)
/** One fire's folder: its output, its exit code and its pid. */
export const runFolder = (
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  id: string,
  runId: string,
) => join(automationFolder(host, id), 'runs', runId)

const key = (automation: string, run: string) => `${automation}:${run}`

/** Keep both bounds even for a single very long output line. */
function trimLog(output: string): string {
  if (!output) return ''
  const lines = output.split('\n')
  const trailing = lines.at(-1) === ''
  if (trailing) lines.pop()
  const kept = lines.slice(-2000).join('\n') + (trailing ? '\n' : '')
  const bytes = Buffer.from(kept)
  return bytes.subarray(Math.max(0, bytes.length - 256 * 1024)).toString('utf8')
}
async function text(path: string) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** The tail of a run's `output.log`, or empty text while the log is missing. */
export async function tailOutput(
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  automationId: string,
  runId: string,
): Promise<string> {
  return trimLog((await text(join(runFolder(host, automationId, runId), 'output.log'))) ?? '')
}

/** The `output` field a settle patch carries: the tail, or nothing when the log has no text. */
async function outputField(
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  automationId: string,
  runId: string,
): Promise<{ output?: string }> {
  const output = await tailOutput(host, automationId, runId)
  return output ? { output } : {}
}

/**
 * What a run's own files say: its exit code and the last lines of its output, or undefined while the process has not
 * written its exit code. The exit file is written by the process itself, so it outlives a crash of this server.
 */
export async function outcomeOf(
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  automationId: string,
  runId: string,
): Promise<RunPatch | undefined> {
  const folder = runFolder(host, automationId, runId)
  const exit = await text(join(folder, 'exit'))
  if (exit === undefined) return undefined
  // An empty or unreadable exit file is not an exit code: the wrapper may still be writing it.
  const written = exit.trim()
  if (written === '') return undefined
  const code = Number(written)
  if (!Number.isInteger(code)) return undefined
  const output = await text(join(folder, 'output.log'))
  return {
    outcome: 'done',
    exitCode: code,
    ...(output ? { output: trimLog(output) } : {}),
  }
}

/** The pid a run's pid file names, or undefined when there is none. */
async function pidOf(
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  automationId: string,
  runId: string,
) {
  const value = await text(join(runFolder(host, automationId, runId), 'pid'))
  const pid = Number(value?.trim())
  return Number.isSafeInteger(pid) && pid > 1 ? pid : undefined
}

/** Whether the run's recorded pid still names the process that led its command. */
async function leaderAlive(
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  automationId: string,
  runId: string,
  runner: Runner,
) {
  const pid = await pidOf(host, automationId, runId)
  if (pid === undefined) return false
  // Only the recorded process itself counts: a pid without its recorded start time is not verified.
  const start = (await text(join(runFolder(host, automationId, runId), 'pid.start')))?.trim()
  return start !== undefined && runner.identify(pid) === start
}

/** The environment a command starts with: its automation, its state folder, and only the secrets it names. */
async function environment(
  host: ExtensionHost,
  automation: { id: string },
  command: { secrets?: string[] },
) {
  const names = command.secrets ?? []
  names.forEach(validateName)
  const store = names.length ? await readStore(host.userHome) : { secrets: {} }
  return {
    ...process.env,
    AUTOMATION_ID: automation.id,
    AUTOMATION_STATE: join(automationFolder(host, automation.id), 'state'),
    ...Object.fromEntries(
      names.map((name) => {
        const item = store.secrets[name]
        // A disabled secret reads as missing, as it does for every consumer.
        return [name, item && !isDisabled(item) ? item.value : '']
      }),
    ),
  }
}

/**
 * Start `command` for one fire in the automation's own folder, in its own process group, and settle the run when it
 * exits. The command's stdout and stderr go straight to the run's `output.log`, and its shell writes the exit code to
 * the run's `exit` file, so both outlive a crash of this server.
 */
export async function startCommand(
  host: ExtensionHost,
  input: { automation: { id: string }; run: { id: string }; command: string; secrets?: string[] },
  settle: (patch: RunPatch) => Promise<void>,
  runner: Runner = runnerOf(host),
) {
  const { automation, run } = input
  const folder = automationFolder(host, automation.id)
  const dir = runFolder(host, automation.id, run.id)
  const id = key(automation.id, run.id)
  const runtime = runtimeOf(host)
  const pidFile = join(dir, 'pid')
  const marker = join(dir, 'owner')
  // Registered before any file work: a pause or delete that comes now must see the run and stop it from starting.
  const entry: Live = { pidFile, marker, stopped: false }
  runtime.live.set(id, entry)
  await mkdir(dir, { recursive: true })
  await mkdir(join(folder, 'state'), { recursive: true })
  const exitFile = join(dir, 'exit')
  await rm(exitFile, { force: true })
  const log = join(dir, 'output.log')
  await writeFile(log, '')
  // The command runs in a subshell so that its own `exit` still lets the wrapper write its code to `exit`, and a
  // server that dies mid-command leaves the code behind. The code goes to a temporary file and is renamed, so a
  // reader never sees an empty exit file as exit code 0.
  const pending = `${exitFile}.tmp`
  const script = `(\n${input.command}\n)\ncode=$?\nprintf '%s' "$code" > ${JSON.stringify(pending)} && /bin/mv ${JSON.stringify(pending)} ${JSON.stringify(exitFile)}\n`
  const env = await environment(host, automation, input)
  if (entry.stopped) return
  const group = runner.launch({
    script,
    cwd: folder,
    env,
    pidFile,
    stdout: log,
    stderr: log,
    marker,
  })
  entry.group = group
  const finish = async (code: number | null, signal: NodeJS.Signals | null = null) => {
    runtime.live.delete(id)
    // A stopped command ends because we stopped it, whatever its shell wrote.
    if (entry.stopped) {
      await settle({
        outcome: 'failed',
        reason: 'stopped',
        ...(await outputField(host, automation.id, run.id)),
      })
      return
    }
    // The wrapper wrote the command's own code to the exit file. The shell's own code only stands in when the command
    // ended the shell before the wrapper wrote the file, and a signal that ends the shell is recorded as 128.
    const written = await text(exitFile)
    const shellCode = code ?? (signal ? 128 : null)
    if ((signal !== null || written === undefined) && shellCode !== null) {
      await writeFile(pending, String(shellCode))
      await rename(pending, exitFile)
    }
    const patch = (await outcomeOf(host, automation.id, run.id)) ?? { outcome: 'failed' as const }
    await settle({
      ...patch,
      ...(patch.outcome === 'done'
        ? {}
        : { reason: NO_EXIT, ...(await outputField(host, automation.id, run.id)) }),
    })
  }
  group.child.once('error', () => void finish(null))
  group.child.once(
    'exit',
    (code, signal) =>
      void finish(code, signal).catch(() => {
        // A settle that fails leaves the run's own files: the next open reads them.
      }),
  )
}

/** How long an adopted run waits between checks of its exit file and its process. */
const WATCH_POLL_MS = 200

/** Watch a run a previous server started: settle it from its own files once its command ends. */
async function watchAdopted(
  host: ExtensionHost,
  automationId: string,
  runId: string,
  settle: (patch: RunPatch) => Promise<void>,
  runner: Runner,
) {
  const runtime = runtimeOf(host)
  const id = key(automationId, runId)
  if (runtime.watches.has(id)) return
  const watch: Watch = { stopping: false, closed: false }
  runtime.watches.set(id, watch)
  try {
    while (!watch.closed) {
      const finished = await outcomeOf(host, automationId, runId)
      const alive = finished ? true : await leaderAlive(host, automationId, runId, runner)
      // A stop in flight decides the run's end; the watcher does not settle until the stop has finished.
      if (watch.stopping) {
        await runner.clock.sleep(WATCH_POLL_MS)
        continue
      }
      if (finished) {
        await settle(finished)
        return
      }
      if (!alive) {
        // The command may have written its exit file between the read and the liveness check.
        const late = await outcomeOf(host, automationId, runId)
        await settle(
          late ?? {
            outcome: 'failed',
            reason: NO_EXIT,
            ...(await outputField(host, automationId, runId)),
          },
        )
        return
      }
      await runner.clock.sleep(WATCH_POLL_MS)
    }
  } finally {
    runtime.watches.delete(id)
  }
}

/**
 * Handle a run that a restart found still marked running. A command that wrote its exit code keeps its code and
 * output; a command still running is adopted and settles from its own files when it ends; a command that is gone
 * settles failed, and nothing is signalled.
 */
export async function recoverCommand(
  host: ExtensionHost,
  automationId: string,
  runId: string,
  settle: (patch: RunPatch) => Promise<void>,
  runner: Runner = runnerOf(host),
): Promise<RunPatch | undefined> {
  const finished = await outcomeOf(host, automationId, runId)
  if (finished) return finished
  if (await leaderAlive(host, automationId, runId, runner)) {
    void watchAdopted(host, automationId, runId, settle, runner).catch(() => {
      // A settle that fails leaves the run's own files: the next open reads them.
    })
    return undefined
  }
  // The command may have written its exit file after the first read and ended before the liveness check.
  return (
    (await outcomeOf(host, automationId, runId)) ?? {
      outcome: 'failed',
      reason: NO_EXIT,
      ...(await outputField(host, automationId, runId)),
    }
  )
}

/**
 * Stop a run still going, whether this server started its command or adopted it, and settle the run `failed` with the
 * reason `stopped`. An adopted run whose command ended on its own keeps the exit code its command wrote.
 */
export async function stopCommand(
  host: ExtensionHost,
  automationId: string,
  runId: string,
  settle: (patch: RunPatch) => Promise<void>,
  runner: Runner = runnerOf(host),
) {
  const id = key(automationId, runId)
  const runtime = runtimeOf(host)
  const live = runtime.live.get(id)
  if (live) {
    live.stopped = true
    runtime.live.delete(id)
    const pid = live.group?.child.pid
    if (live.group && pid !== undefined)
      await runner.stop(pid, {
        leader: live.group,
        pidFile: live.pidFile,
        marker: live.marker,
      })
    await settle({
      outcome: 'failed',
      reason: 'stopped',
      ...(await outputField(host, automationId, runId)),
    })
    return
  }
  // A run this server adopted: stop the recorded tree, and record why the run ended when the stop took effect.
  const pid = await pidOf(host, automationId, runId)
  const watch = runtime.watches.get(id)
  if (watch) watch.stopping = true
  let signalled = false
  try {
    if (pid !== undefined)
      signalled = await runner.stop(pid, {
        pidFile: join(runFolder(host, automationId, runId), 'pid'),
        marker: join(runFolder(host, automationId, runId), 'owner'),
      })
  } catch (error) {
    if (watch) watch.stopping = false
    throw error
  }
  try {
    if (signalled) {
      await settle({
        outcome: 'failed',
        reason: 'stopped',
        ...(await outputField(host, automationId, runId)),
      })
      return
    }
    // The command had already ended on its own: its own exit code and output stand.
    const finished = await outcomeOf(host, automationId, runId)
    await settle(
      finished ?? {
        outcome: 'failed',
        reason: 'stopped',
        ...(await outputField(host, automationId, runId)),
      },
    )
  } finally {
    if (watch) watch.stopping = false
  }
}
