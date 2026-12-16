/** Prompt in the browser: the note on an input that says what changed since the conversation's last run, and the
 * instruction files and skills the shown conversation loads. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** A landing a build brought: the branch `conversation` (absent for a commit made outside Ultimate) and its title. */
export type Landing = {
  conversation?: number
  title: string
  sha: string
}

/** A `prompt.build` entry's data: a build change, and the instruction files that changed for the primary agent. */
export interface BuildNote {
  from?: string
  to?: string
  /** What landed in the clone between the two builds, newest first: one row per branch, its title and newest commit. */
  landed?: Landing[]
  /** Agent definitions whose instructions were re-applied. */
  instructions?: string[]
  /** Project context files and Ultimate's docs that changed. */
  docs?: string[]
}

/**
 * A loaded skill as the Info panel lists it and the ⌘K Run a skill picker offers it: `scope` is where the winner came
 * from (`extension` with the owner's name), `overrides` the paths of same-named skills in earlier scopes, `overlays`
 * the marker files merged into it and `manual` a skill with `disable-model-invocation` that the system prompt does not
 * expose. `path` is always the base `SKILL.md`, not the merged copy.
 */
export interface SkillRow {
  name: string
  description: string
  path: string
  scope: 'extension' | 'user' | 'project'
  /** The extension that supplies an `extension` skill. */
  extension?: string
  overrides: string[]
  overlays: string[]
  manual?: true
}

/** The skills one folder loads, with Pi's warnings and errors from reading them: malformed files, missing descriptions. */
export interface SkillList {
  skills: SkillRow[]
  skillDiagnostics: { type: 'warning' | 'error' | 'collision'; message: string; path?: string }[]
}

/**
 * The instruction files the shown conversation reads, by absolute path, in the order its prompt carries them: the
 * user's, the project's, then the folder it works in.
 */
export const ContextFilesAction = actionRef<null, string[]>('prompt', 'contextFiles')

/** The skills the shown conversation's folder loads, with Pi's warnings, as the Info panel lists them. */
export const SkillsAction = actionRef<null, SkillList>('prompt', 'skills')
