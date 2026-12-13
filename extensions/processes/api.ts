/**
 * The launcher `processes` takes: a program in its own process group. The default is a real group, and a provider
 * lets a test run the extension with no process. Browser-safe.
 */
import { defineApi } from '@ultimate/shared/extension-api.ts'

/** A program that runs by itself, in its own process group. */
export type Running = {
  /** The leader's pid, when the program started. */
  pid?: number
  /** Resolves with the program's own exit code once nothing of its group is left; `null` when no code reached us. */
  ended: Promise<number | null>
  /** Stop the group: TERM, then KILL after a grace. Rejects when a member survives. */
  stop(): Promise<void>
}

/** What one program needs to start. */
export type Launch = {
  /** The command line. A shell runs it in `cwd`. */
  command: string
  cwd: string
  env: NodeJS.ProcessEnv
  /** The group's pid is recorded here before the command runs, so a restart can stop it. */
  pidFile: string
  /** The shell writes the command's own exit code here, so it outlives a crash of this server. */
  exitFile: string
  /** The output, as it comes. */
  onOutput(text: string): void
}

/** Starts and stops process groups. */
export type Launcher = {
  /** Start `options.command` in its own process group. Call it once per process; stop the group through `Running`. */
  start(options: Launch): Running
  /** Stop group `pid`, named by `pidFile`: one this process did not start. Nothing happens when it is gone. */
  stop(options: { pid: number; pidFile: string }): Promise<void>
  /** Whether group `pid` still exists. */
  alive(pid: number): boolean
}

/** A provider runs `processes` without a process; without one, it starts real process groups. */
export const ProcessLaunchers = defineApi<Launcher>()('processes.launchers')
