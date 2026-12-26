import { createHash } from 'node:crypto'
import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { formatSkillsForPrompt, loadProjectContextFiles } from '@earendil-works/pi-coding-agent'
import {
  AgentDoc,
  configure,
  defineDoc,
  defineExtension,
  GenerationTask,
  hook,
  section,
} from '@earendil-works/pi-durable'
import type { ConversationId, PromptInput, Tx } from '@earendil-works/pi-durable'
import type { Context } from '@earendil-works/chord/context'
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { projectSkills } from '@ultimate/server/skills.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { skillBlock } from '@ultimate/lib/skills.ts'
import { agentRoots, discoverAgents } from '@ultimate/lib/agents.ts'
import { Profile } from '@ultimate/ext/subagents/api.ts'
import { PersonaApplication } from '@ultimate/shared/persona-application.ts'
import { BuildDetails } from './api.ts'
import type { BuildNote, Landing, SkillList } from './refs.ts'
import { ContextFilesAction, SkillsAction } from './refs.ts'

export const order = -100

/**
 * The build a conversation's last run started on and the clone's commit then (`head`); a fork starts from its parent's.
 * For a selected standalone profile also the hashes of the instruction files it last saw (`files`, path → sha256 prefix).
 */
const SeenBuild = defineDoc<{ id?: string; head?: string; files?: Record<string, string> }>({
  kind: 'prompt.build',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'current',
  initial: () => ({}),
})
export const docs = [SeenBuild]

/**
 * What changed since build `seen`: the changes of every later build in this process, or nothing when it is older, and
 * what landed meanwhile.
 */
export function buildNote(
  build: ReturnType<ExtensionHost['build']>,
  seen: string,
  landed: Landing[] = [],
) {
  const since = build.history.findIndex((entry) => entry.id === seen)
  const changed =
    since < 0 ? [] : [...new Set(build.history.slice(since + 1).flatMap((entry) => entry.changed))]
  return (
    `Build changed: ${seen} → ${build.id} · generation ${build.generation}` +
    (changed.length ? ` · changed: ${changed.join(', ')}` : '') +
    (landed.length
      ? ` · landed: ${landed.map((row) => (row.conversation ? `${row.title} (#${row.conversation})` : `${row.title} (${row.sha.slice(0, 7)})`)).join(', ')}`
      : '')
  )
}

const digest = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16)

/**
 * The Git directory the repository of `cwd` shares with all its checkouts, read from `.git` as Pi's context loader
 * reads it; undefined outside Git.
 */
async function repositoryDir(cwd: string): Promise<string | undefined> {
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    const dotGit = join(dir, '.git')
    const found = await stat(dotGit).catch(
      // No `.git` here: the repository, if any, is further up.
      () => undefined,
    )
    if (found?.isDirectory()) return realpath(dotGit)
    if (found?.isFile()) {
      const line = (await readFile(dotGit, 'utf8')).trim()
      if (!line.startsWith('gitdir: ')) return undefined
      const gitDir = resolve(dir, line.slice('gitdir: '.length).trim())
      // A linked worktree names the repository's own directory; a submodule's Git directory is its own.
      const common = await readFile(join(gitDir, 'commondir'), 'utf8').catch(() => undefined)
      return realpath(common === undefined ? gitDir : resolve(gitDir, common.trim())).catch(
        // A checkout whose Git directory is gone belongs to no repository.
        () => undefined,
      )
    }
    if (dirname(dir) === dir) return undefined
  }
}

/**
 * The instruction files a conversation working in `cwd` reads, each once: the user's, the project's from its root up,
 * then the folder's from `cwd` up. A folder in the project's repository or one of its checkouts reads only its own,
 * as Pi loads them: a checkout's copy of the project's files replaces the project's.
 */
export async function contextFiles(
  host: Pick<ExtensionHost, 'projectRoot' | 'userHome'>,
  cwd: string,
) {
  const agentDir = join(host.userHome, '.ultimate')
  const own = loadProjectContextFiles({ cwd, agentDir })
  if (cwd === host.projectRoot) return own
  const repository = await repositoryDir(cwd)
  if (repository !== undefined && repository === (await repositoryDir(host.projectRoot))) return own
  const project = loadProjectContextFiles({ cwd: host.projectRoot, agentDir })
  const loaded = new Set(project.map((file) => file.path))
  return [...project, ...own.filter((file) => !loaded.has(file.path))]
}

/**
 * The loaded skills of one folder as the browser shows them: Pi's file paths rather than its `Skill` records, and its
 * diagnostics as plain rows. A skill with `disable-model-invocation` is marked manual, as the system prompt leaves it
 * out of the list an agent may load.
 */
export function skillRows({ skills, diagnostics }: ReturnType<typeof projectSkills>): SkillList {
  return {
    skills: skills.map((skill) => ({
      name: skill.name,
      description: skill.description,
      path: skill.basePath,
      scope: skill.scope,
      ...(skill.extension && { extension: skill.extension }),
      overrides: skill.overrides,
      overlays: skill.overlays,
      ...(skill.disableModelInvocation && { manual: true as const }),
    })),
    skillDiagnostics: diagnostics.map((diagnostic) => ({
      type: diagnostic.type,
      message: diagnostic.message,
      ...(diagnostic.path && { path: diagnostic.path }),
    })),
  }
}

/** The folder the shown conversation works in: its own, else the project root as the prompt's sections fall back. */
async function conversationFolder(host: ExtensionHost, conversationId?: number) {
  const agent =
    conversationId === undefined
      ? undefined
      : await host
          .harness()
          .snapshot(AgentDoc, conversationId as ConversationId, BACKGROUND_CONTEXT)
  return agent?.cwd ?? host.projectRoot
}

/**
 * What the shown conversation loads, for readers that show it rather than prompt with it: the Info panel's Context
 * files and Skills sections and the ⌘K Run a skill picker. Both read the same folder and the same files as the
 * `project_context` and `skills` sections, since the browser cannot read them.
 */
export const actions = {
  contextFiles: implementAction(ContextFilesAction, async (_args, { host, conversationId }) =>
    (await contextFiles(host, await conversationFolder(host, conversationId))).map(
      (file) => file.path,
    ),
  ),
  skills: implementAction(SkillsAction, async (_args, { host, conversationId }) =>
    skillRows(host.skills(await conversationFolder(host, conversationId))),
  ),
}

/** The clone's docs and bundled definitions, including definitions in enabled extensions. */
async function cloneDocs(host: ExtensionHost, files: Record<string, string>) {
  const listed = async (folder: string) =>
    // A missing folder lists nothing.
    (await readdir(folder).catch(() => [] as string[]))
      .filter((name) => name.endsWith('.md'))
      .map((name) => join(folder, name))
  const roots = agentRoots(host).filter(
    (root) => root.source === 'builtin' && !relative(host.ultimateRoot, root.path).startsWith('..'),
  )
  const paths = [
    join(host.ultimateRoot, 'AGENTS.md'),
    ...(await listed(join(host.ultimateRoot, 'docs'))),
    ...(await Promise.all(roots.map((root) => listed(root.path)))).flat(),
  ]
  for (const path of paths) {
    // A doc removed between the listing and the read is simply not there.
    const text = await readFile(path, 'utf8').catch(() => undefined)
    if (text !== undefined) files[path] = digest(text)
  }
}

/**
 * `path` as the agent knows it: relative to the project, or to the clone (`Ultimate/…` when the clone is another
 * folder), else with the home as `~`.
 */
function shown(host: ExtensionHost, path: string) {
  const inProject = relative(host.projectRoot, path)
  if (!inProject.startsWith('..')) return inProject
  const inClone = relative(host.ultimateRoot, path)
  if (!inClone.startsWith('..')) return `Ultimate/${inClone}`
  return path.startsWith(host.userHome) ? `~${path.slice(host.userHome.length)}` : path
}

/** Refresh a selected standalone profile's instruction body. Children and workflow branches keep their snapshots. */
async function instructionChanges(
  host: ExtensionHost,
  tx: Tx,
  conversationId: ConversationId,
  seen: { files?: Record<string, string> },
) {
  const conversation = await tx.conversation(conversationId)
  if (conversation?.owner || conversation?.parent) return { instructions: [], docs: [] }
  const name = (await tx.doc(Profile, conversationId)).definition
  const metadata = await tx.doc(host.metadata, conversationId)
  if (!name || (metadata.label !== 'chat' && metadata.label !== 'agent'))
    return { instructions: [], docs: [] }
  const { definitions } = await discoverAgents(host, host.modelRuntime)
  const definition = definitions.find((candidate) => candidate.name === name)
  if (!definition) {
    host.notice(`Agent definition ${name} is unavailable; keeping the selected configuration`)
    return { instructions: [], docs: [] }
  }
  // A typed input refreshes only instructions, not the profile's model or configured tools.
  const text =
    (await host
      .want(PersonaApplication)
      ?.refreshInstructions?.(tx, conversationId, definition.instructions)) ??
    definition.instructions
  const agent = await tx.doc(AgentDoc, conversationId)
  // The folder it works in, read before the configuration below writes.
  const cwd = agent.cwd ?? host.projectRoot
  const reapplied = agent.instructions !== text
  if (reapplied) await configure(tx, conversationId, { instructions: text })
  // Keyed by absolute path, so the project's and the clone's AGENTS.md stay apart (and are one file when the clone is
  // the project).
  const files: Record<string, string> = {}
  await cloneDocs(host, files)
  // The files its prompt reads, from the folder it works in.
  for (const file of await contextFiles(host, cwd)) files[file.path] = digest(file.content)
  // The file was just parsed; one removed since then hashes as empty and counts as changed.
  const own = [definition.path, ...(definition.overlays ?? [])]
  for (const path of own) files[path] = digest(await readFile(path, 'utf8').catch(() => ''))
  const previous = seen.files
  seen.files = files
  // The first run records what it saw; afterwards every added, changed or removed file counts.
  const changed = previous
    ? [...new Set([...Object.keys(previous), ...Object.keys(files)])]
        .filter((path) => previous[path] !== files[path])
        .toSorted()
    : []
  // The definition's files (its own and any overlays) are named as instructions when they changed; a text re-applied
  // here with no file changed since the last run (a Messages delivery applied it already) names the definition's own
  // file. An overlay removed since the last run is found by its file name.
  const ownFile = `/agents/${name}.md`
  const touched = changed.filter((path) => own.includes(path) || path.endsWith(ownFile))
  const instructions = (touched.length || !reapplied ? touched : own.slice(0, 1)).map((path) =>
    path in files ? shown(host, path) : `${shown(host, path)} (removed)`,
  )
  const named = changed
    .filter((path) => !touched.includes(path))
    .map((path) => (path in files ? shown(host, path) : `${shown(host, path)} (removed)`))
  return { instructions, docs: named }
}

/** The note's text: what changed, so the agent knows its instructions or Ultimate's docs moved. */
export function instructionNote(changes: { instructions: string[]; docs: string[] }) {
  return [
    changes.instructions.length > 0 &&
      `Instructions changed: ${changes.instructions.join(', ')}. Your system prompt now carries the new text; drop habits from the old one.`,
    changes.docs.length > 0 &&
      `Docs changed: ${changes.docs.join(', ')}. Re-read them before relying on what you read earlier.`,
  ]
    .filter(Boolean)
    .join('\n')
}

async function definitionSkills(host: ExtensionHost, input: PromptInput, context: Context) {
  const profile = await input.read.snapshot(Profile, input.conversationId, context)
  if (profile?.adhoc || !profile?.definition) return undefined
  const { definitions } = await discoverAgents(host, host.modelRuntime)
  return definitions.find((definition) => definition.name === profile.definition)?.skills
}

export default function prompt(host: ExtensionHost) {
  return defineExtension({
    name: 'prompt',
    hooks: [
      // Pi upstream: @earendil-works/pi-durable@1.10.0 — patched transactional beforeInput hook.
      // The build is a note on the input that starts a run, not a system-prompt section: every hot reload changed that
      // section, and a changed system prompt rewrites the whole prompt cache. A conversation's first run records it.
      hook(GenerationTask, {
        beforeInput: async (_input, { tx, conversationId }) => {
          const build = host.build()
          const seen = await tx.doc(SeenBuild, conversationId)
          const changes = await instructionChanges(host, tx, conversationId, seen)
          const previous = seen.id
          seen.id = build.id
          const built = previous !== undefined && previous !== build.id
          const details =
            seen.head === undefined || built
              ? await host.want(BuildDetails)?.read(seen.head, built)
              : undefined
          if (details?.head) seen.head = details.head
          const landed = details?.landed ?? []
          const text = [built && buildNote(build, previous, landed), instructionNote(changes)]
            .filter(Boolean)
            .join('\n')
          if (!text) return undefined
          const data: BuildNote = {
            ...(built && { from: previous, to: build.id }),
            ...(landed.length > 0 && { landed }),
            ...(changes.instructions.length > 0 && { instructions: changes.instructions }),
            ...(changes.docs.length > 0 && { docs: changes.docs }),
          }
          return {
            entries: [
              {
                kind: 'prompt.build',
                data: { ...data },
                model: [{ role: 'user' as const, content: text, timestamp: Date.now() }],
              },
            ],
          }
        },
      }),
    ],
    sections: [
      section(
        'identity',
        () =>
          'You are an assistant running in a durable agent runtime. Your selected agent definition supplies your role and instructions.',
      ),
      section('self_awareness', (input) => {
        const tools = input.agent.tools ?? []
        const has = (name: string) => tools.some((tool) => tool.name === name)
        return [
          'You are an agent: a model in a loop that calls tools inside a durable harness. Know your own mechanics:',
          '- This is one long-running conversation, not a fresh session per task. Compaction keeps it going; earlier work is part of your history.',
          '- Your context window is finite. When it fills up, older turns are summarized by compaction and you see a summary instead; the full history stays in storage.' +
            (has('codemode') ? ' Search it with `ultimate.search()` in codemode.' : ''),
          '- Messages can arrive while you work: a steering message joins your current run after the current tool round; a follow-up starts your next run. Take them into account immediately. Inputs still queued in `pi.inbox` are not delivered yet: do not act on them early, or they arrive again after you handled them.',
          '- Every step you take is a durable task. If the process restarts or crashes, your run resumes from its last checkpoint. A tool that reports "interrupted" may or may not have finished: check before retrying.',
          ...(has('subagent')
            ? [
                '- Subagents are separate conversations with their own context. Give them self-contained tasks.',
              ]
            : []),
          '- When a "Build changed" note arrives with your input, you were hot-swapped: your tools, prompt, or UI may be different now. Find out what changed (the changed list' +
            (has('codemode') ? ' and `ultimate.extensions()`' : '') +
            ') and test new behaviour before relying on it. An "Instructions changed" or "Docs changed" line means those files changed: your system prompt already carries changed instructions; re-read changed docs before relying on them.',
        ].join('\n')
      }),
      // Pi upstream: @earendil-works/pi-coding-agent@1.10.0 src/core/system-prompt.ts and src/core/tools/*.ts — copied tool guidance adapted from unexported prompt contributions. Drop when Pi exports buildSystemPromptSections and the per-tool system prompt contributions.
      section('tools', (input) => {
        const guidance: Record<string, string> = {
          read: '- read: inspect files, with offset/limit for large files.',
          bash: '- bash: run commands, tests, builds, git, and searches (rg, find, ls). Long output is truncated; the full output is saved to a file you can read. To wait for a condition (CI, a deploy, a server or a file appearing), poll it in one call with a short sleep, such as until <check>; do sleep 2; done, with interruptible: true and a timeout, so it ends when the condition holds or a steering message arrives. Never wait in the same call as a command that changes things.',
          process:
            '- process: a command that runs on after the call (a dev server, a build, a test suite, a deploy). Start it with run, then wait on it in one call: wait returns its state, its exit code and the tail of its output, where a bash sleep and a status poll cost a round each. A wait ends at 600 s by default, or at timeout, and the process keeps running, so wait again. status reads it, output reads more lines, kill stops its group; the conversation is also told when a watched process ends.',
          edit: '- edit: change existing files with precise replacements. Each edits[].oldText must match the file exactly and be unique; keep it small. Put several changes to one file into one call; edits are matched against the original file, so never overlap them. After "Could not find", read the region again before retrying; after "Found N occurrences", widen oldText with surrounding lines.',
          write: '- write: create new files or rewrite one completely.',
        }
        const names = new Set((input.agent.tools ?? []).map((tool) => tool.name))
        return [
          ...[...names].flatMap((name) => (guidance[name] ? [guidance[name]] : [])),
          ...(names.has('bash') && names.has('read') && names.has('edit') && names.has('write')
            ? [
                '- IMPORTANT: never use bash to read or change files when a dedicated tool does it. Read with read, not cat, head, tail or sed -n. Change files with edit, not sed -i, perl, awk or a python or node script. Create files with write, not a heredoc, echo or printf redirect. The person reviews your work through these tools: edit and write show each change as a diff, a script in bash hides it, and edit refuses text that does not match exactly once where a script silently changes nothing. A rename across a few files is one edit call per file. Only output a program generates (formatters, codegen, package managers) or a mechanical change across many files goes through bash.',
              ]
            : []),
          "- Give the result first. Use short paragraphs and lists when helpful. If the format matters, follow the user's requested format.",
        ].join('\n')
      }),
      section('project_context', async (input) =>
        (await contextFiles(host, input.env?.cwd ?? input.agent.cwd ?? host.projectRoot))
          .map(
            (file) =>
              `<project_instructions path="${file.path}">\n${file.content}\n</project_instructions>`,
          )
          .join('\n\n'),
      ),
      section('skills', async (input, context) => {
        const skills = host.skills(input.env?.cwd ?? input.agent.cwd ?? host.projectRoot).skills
        const allowed = await definitionSkills(host, input, context)
        // The persona's Skills field narrows the list and the bodies alike: an agent that is not shown a skill gets none
        // of its text.
        const visible = allowed ? skills.filter((skill) => allowed.includes(skill.name)) : skills
        // A skill with `always: true` sends its body here, where compaction cannot drop it. No file reader is needed for
        // text that is already present, so it loads for an agent without one too.
        const always = visible.flatMap((skill) =>
          skill.alwaysBody === undefined ? [] : [skillBlock(skill, skill.alwaysBody)],
        )
        const bodies =
          always.length > 0
            ? `These skills are always active: their full text follows. You do not need to read their files to load them.\n\n${always.join('\n\n')}`
            : undefined
        // As Pi's buildSystemPromptSections: name the tool the agent can load a skill with, and list none without one.
        // The list holds the on-demand skills only: an always skill is not listed for a read as well.
        const names = new Set((input.agent.tools ?? []).map((tool) => tool.name))
        const reader = (['read', 'bash'] as const).find((name) => names.has(name))
        const onDemand = visible.filter((skill) => skill.alwaysBody === undefined)
        const listed =
          reader && onDemand.length > 0 ? formatSkillsForPrompt(onDemand, reader).trim() : ''
        const parts = [
          listed &&
            `${listed}\nWhen a task matches a listed skill, read it before you start; it carries the steps the project expects.`,
          bodies,
        ].filter(Boolean)
        return parts.length > 0 ? parts.join('\n\n') : undefined
      }),
      // Empty, not undefined, when nothing is off: the slot keeps its place, so coming back patches only this section
      // (Pi re-sends every section when one would land out of order, #573861).
      section('building_blocks', (input) => {
        if (!host.extensions().some((extension) => !extension.enabled)) return ''
        const names = new Set((input.agent.tools ?? []).map((tool) => tool.name))
        if (!names.has('read') && !names.has('bash')) return ''
        return `For questions about available extensions or how to enable or configure them, read ${join(host.ultimateRoot, 'docs/settings.md')} and ${join(host.ultimateRoot, 'extensions/README.md')}. Check the running host's user and shared workspace settings, not a worktree copy.`
      }),
      section('environment', (input) => {
        const cwd = input.env?.cwd ?? input.agent.cwd ?? host.projectRoot
        const os = process.platform === 'darwin' ? 'macOS' : process.platform
        // Without a web channel there is no UI to name.
        const ui = host.system().process.url
        return `OS: ${os} ${process.arch}\nEffective working directory: ${cwd}\nShared workspace: ${host.projectRoot}\nInstalled application: ${host.ultimateRoot}\n${ui ? `UI: ${ui} (shared host)\n` : ''}Commands and paths use the server process environment, including when the server runs in a container. Use the effective working directory for task files. Workspace configuration and installed extensions remain loaded from the shared workspace and installed application; edits in another directory do not hot-reload the running host.\nEnvironment files: put values for skills, tools, commands and extensions in ${join(host.userHome, '.ultimate/env')} (every project) or ${join(host.projectRoot, '.ultimate/env')} (only when the project is trusted). For a secret, add it in the Secrets section of the Settings page (⌘K → Secrets…) and reference it as \${SECRET_NAME} in a value. Direct PATH is blocked; use PATH_PREPEND or PATH_APPEND. Full reference: ${join(host.ultimateRoot, 'docs/settings.md')}#environment-files.`
      }),
      section('cwd', (input) => input.env?.cwd ?? input.agent.cwd ?? host.projectRoot),
    ],
  })
}
