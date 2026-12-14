/**
 * The durable command runner: one folder per fire, `output.log` and `exit` written by the process itself, and a pid
 * file a restart reads to stop what it left. Nothing polls a live process, and nothing of it is left orphaned.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { join } from 'node:path'
import { basename } from 'node:path'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { groupAlive, spawnGroup, stopGroup } from '@ultimate/lib/process-group.ts'
import type { Group } from '@ultimate/lib/process-group.ts'
import { readStore, validateName } from '@ultimate/lib/secrets.ts'
import type { RunPatch } from './types.ts'

type Live = { automation: string; run: string; group: Group; pidFile: string; stopped: boolean }
/** What is running in this process, so pause and delete can stop it and a close can end it. */
export const liveOf = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource('automations.processes', () => new Map<string, Live>())

/** `~/.ultimate/automations/<project>`: one home keeps one set of folders. */
export const automationsRoot = (host: Pick<ExtensionHost, 'userHome' | 'home'>) =>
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
export function trimLog(output: string): string {
  const lines = output.split('\n').slice(-2001).join('\n')
  const bytes = Buffer.from(lines)
  return bytes.length > 256 * 1024 ? bytes.subarray(-256 * 1024).toString('utf8') : lines
}
async function text(path: string) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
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
  const output = await text(join(folder, 'output.log'))
  const code = Number(exit.trim())
  return {
    outcome: 'done',
    exitCode: Number.isFinite(code) ? code : null,
    ...(output ? { output: trimLog(output) } : {}),
  }
}

/** The pid a run's pid file names, or undefined when there is none. */
export async function pidOf(
  host: Pick<ExtensionHost, 'userHome' | 'home'>,
  automationId: string,
  runId: string,
) {
  const value = await text(join(runFolder(host, automationId, runId), 'pid'))
  const pid = Number(value?.trim())
  return Number.isSafeInteger(pid) && pid > 1 ? pid : undefined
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
    ...Object.fromEntries(names.map((name) => [name, store.secrets[name]?.value ?? ''])),
  }
}

/**
 * Start `command` for one fire in the automation's own folder, in its own process group, and settle the run when it
 * exits. The wrapper writes the exit code to the run's `exit` file, so the outcome survives a crash of this server.
 */
export async function startCommand(
  host: ExtensionHost,
  input: { automation: { id: string }; run: { id: string }; command: string; secrets?: string[] },
  settle: (patch: RunPatch) => Promise<void>,
) {
  const { automation, run } = input
  const folder = automationFolder(host, automation.id)
  const dir = runFolder(host, automation.id, run.id)
  await mkdir(dir, { recursive: true })
  await mkdir(join(folder, 'state'), { recursive: true })
  await rm(join(dir, 'exit'), { force: true })
  const log = join(dir, 'output.log')
  await writeFile(log, '')
  const pidFile = join(dir, 'pid')
  // The shell writes the exit code itself: a server that dies mid-command still leaves it.
  const script = `${input.command}\ncode=$?\nprintf '%s' "$code" > ${JSON.stringify(join(dir, 'exit'))}\n`
  const group = spawnGroup('/bin/sh', ['-c', script], {
    cwd: folder,
    env: await environment(host, automation, input),
    pidFile,
  })
  const output = createWriteStream(log, { flags: 'a' })
  group.child.stdout.pipe(output)
  group.child.stderr.pipe(output)
  const id = key(automation.id, run.id)
  const live = liveOf(host)
  const entry: Live = { automation: automation.id, run: run.id, group, pidFile, stopped: false }
  if (group.child.pid !== undefined) live.set(id, entry)
  const finish = async (code: number | null, signal: NodeJS.Signals | null = null) => {
    live.delete(id)
    output.end()
    // A stopped command ends because we stopped it, whatever its shell wrote.
    if (entry.stopped) {
      await settle({ outcome: 'failed', reason: 'stopped' })
      return
    }
    // The wrapper wrote the command's own code to the exit file. The shell's own code only stands in when the command
    // ended the shell before the wrapper wrote the file, and a signal that ends the shell is recorded as 128.
    const written = await text(join(dir, 'exit'))
    const shellCode = code ?? (signal ? 128 : null)
    if ((signal !== null || written === undefined) && shellCode !== null) {
      await writeFile(join(dir, 'exit'), String(shellCode))
    }
    const patch = (await outcomeOf(host, automation.id, run.id)) ?? { outcome: 'failed' as const }
    await settle({
      ...patch,
      ...(patch.outcome === 'done' ? {} : { reason: 'the command ended without an exit code' }),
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

/** Stop a run this process still holds; a run it does not hold has nothing to stop. */
export async function stopCommand(host: ExtensionHost, automationId: string, runId: string) {
  const id = key(automationId, runId)
  const live = liveOf(host).get(id)
  if (!live) return
  live.stopped = true
  liveOf(host).delete(id)
  const pid = live.group.child.pid
  if (pid !== undefined) await stopGroup(pid, { leader: live.group, pidFile: live.pidFile })
}

/** Stop a run whose process a previous server started, from its pid file; nothing happens when it is gone. */
export async function stopRecorded(host: ExtensionHost, automationId: string, runId: string) {
  const pid = await pidOf(host, automationId, runId)
  if (pid === undefined) return
  await stopGroup(pid, { pidFile: join(runFolder(host, automationId, runId), 'pid') })
}

/** Whether this process still holds the run: its leader has not been reaped. */
export async function running(host: ExtensionHost, automationId: string, runId: string) {
  const live = liveOf(host).get(key(automationId, runId))
  if (live) return true
  // A process of a previous server: its pid file names a group that is still alive.
  const pid = await pidOf(host, automationId, runId)
  return pid !== undefined && groupAlive(pid)
}
