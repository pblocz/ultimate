import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { createProjectAccess } from './project-setup.ts'
import type { ProjectAccess } from './project-setup.ts'
import { compareExtensions } from './discovery.ts'
import { loadSkills, parseFrontmatter } from '@earendil-works/pi-coding-agent'
import type { ResourceDiagnostic, Skill } from '@earendil-works/pi-coding-agent'
import { skillBlock, skillBody } from '../lib/skills.ts'
import type { ExtensionInfo } from '../shared/protocol.ts'

export type SkillScope = 'extension' | 'user' | 'project'

/**
 * A loaded skill with where it came from (`extension` names the owner of an extension skill), the paths of same-named
 * skills it overrides in earlier scopes, the base `SKILL.md` its text came from, the overlay marker files merged into
 * it and the body when the skill loads automatically. With overlays, `filePath` and `baseDir` point into the merged
 * folder under the runtime home; `basePath` stays the shipped file.
 */
export type ScopedSkill = Skill & {
  scope: SkillScope
  extension?: string
  alwaysBody?: string
  overrides: string[]
  basePath: string
  overlays: string[]
}

/** The files an overlay folder holds: prepended text goes after the frontmatter, appended text after the base body. */
const MARKERS = [
  { file: 'SKILL.prepend.md', side: 'prepend' },
  { file: 'SKILL.append.md', side: 'append' },
] as const

type OverlayPart = { path: string; side: 'prepend' | 'append'; text: string; automatic: boolean }

/** A blank line separates the merged parts: prepends, the base body, then appends. */
function mergedParts(body: string, overlays: readonly OverlayPart[]) {
  return [
    ...overlays.filter((part) => part.side === 'prepend').map((part) => part.text),
    body,
    ...overlays.filter((part) => part.side === 'append').map((part) => part.text),
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** The base file's raw frontmatter block and its body, as Pi reads them. A loaded skill always has frontmatter. */
function splitFrontmatter(raw: string) {
  const end = raw.indexOf('\n---', 3)
  return { frontmatter: raw.slice(0, end + 4), body: parseFrontmatter(raw).body }
}

/** The merged `SKILL.md` text: the base frontmatter, prepends, base body and appends, separated by blank lines. */
function mergedText(baseText: string, overlays: readonly OverlayPart[]) {
  const { frontmatter, body } = splitFrontmatter(baseText)
  return `${frontmatter}\n\n${mergedParts(body, overlays)}\n`
}

/** The file's text, or undefined when it is gone or unreadable, as after a source folder changes mid-load. */
function readText(path: string) {
  try {
    return readFileSync(path, 'utf8')
  } catch /* Stryker disable next-line BlockStatement: an empty catch returns undefined too */ {
    // The file changed since it was listed. Treat it as absent.
    return undefined
  }
}
/** The immediate subfolders of a skill layer; a hidden folder or a broken link holds no skill. */
function childFolders(dir: string) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return []
    const path = join(dir, entry.name)
    try {
      return statSync(path).isDirectory() ? [{ name: entry.name, path }] : []
    } catch {
      // A broken link is not a skill folder.
      return []
    }
  })
}

/**
 * Remove merged skill folders whose recorded source file is gone, as when a user deletes an overlay folder. A folder
 * whose sources all exist stays: another working directory can have its own overlay set.
 */
function pruneMerged(root: string) {
  if (!existsSync(root)) return
  for (const name of readdirSync(root)) {
    if (!name.endsWith('.json')) continue
    const manifest = join(root, name)
    const sources = readFileSync(manifest, 'utf8').split('\n')
    if (sources.every((source) => existsSync(source))) continue
    rmSync(manifest)
    rmSync(join(root, name.slice(0, -'.json'.length)), { recursive: true, force: true })
  }
}

/**
 * Write the merged skill folder under `root`: a copy of the base skill folder with the merged `SKILL.md`, under a
 * folder named after the skill. The parent folder is keyed by the source files, so working directories with different
 * overlays keep their own copies, and a manifest beside it records those sources for `pruneMerged`.
 */
function materialize(
  root: string,
  skill: Pick<ScopedSkill, 'name' | 'basePath' | 'baseDir'>,
  baseText: string,
  overlays: readonly OverlayPart[],
) {
  const sources = [skill.basePath, ...overlays.map((part) => part.path)]
  const key = createHash('sha256').update(JSON.stringify(sources)).digest('hex').slice(0, 12)
  const dir = join(root, key, skill.name)
  rmSync(dir, { recursive: true, force: true })
  // Resolve a linked base folder so the copy is a real folder and the write cannot reach the linked source.
  cpSync(realpathSync(skill.baseDir), dir, { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), mergedText(baseText, overlays))
  writeFileSync(join(root, `${key}.json`), sources.join('\n'))
  return join(dir, 'SKILL.md')
}

/**
 * Pi's Skill omits unknown frontmatter. Read the mark and body from the same copy of the base file; the body keeps
 * overlay text only from layers trusted for bodies.
 */
function alwaysBodyOf(
  skill: ScopedSkill,
  baseText: string,
  overlays: readonly OverlayPart[],
  diagnostics: ResourceDiagnostic[],
): string | undefined {
  let parsed
  try {
    parsed = parseFrontmatter(baseText)
  } catch {
    // The file changed since Pi discovered it. Do not apply its body.
    return undefined
  }
  if (parsed.frontmatter.always !== true) return undefined
  if (skill.disableModelInvocation || parsed.frontmatter['disable-model-invocation'] === true) {
    diagnostics.push({
      type: 'warning',
      message: 'always is ignored with disable-model-invocation',
      path: skill.basePath,
    })
    return undefined
  }
  return mergedParts(
    parsed.body,
    overlays.filter((part) => part.automatic),
  )
}

/** An extension whose `skills/` folder can supply skills; only an enabled one does. */
export type SkillOwner = Pick<ExtensionInfo, 'name' | 'path' | 'enabled' | 'source'>

/**
 * Skills from the enabled `extensions`' `skills/` folders in discovery order, the working directory's `.pi/skills`,
 * `~/.ultimate/skills` and, once the project is trusted, `<project>/.ultimate/skills`. A later scope overrides an
 * earlier skill of the same name (Pi keeps the first; Ultimate lets the project override the user and the user an
 * extension), so a disabled extension leaves no skill behind. A folder in a later scope with the skill's name and
 * `SKILL.append.md` or `SKILL.prepend.md` instead extends the earlier skill: its merged copy is written under the
 * runtime home's `skills/` folder and the skill's path points to it. Diagnostics are Pi's, per file, plus the overlay
 * warnings. The working directory's `.pi/skills` loads without trust, since it only lists and answers `/skill:`; a body
 * it marks `always` waits for the project's trust, because that text enters the system prompt.
 */
export function projectSkills(
  host: { projectRoot: string; userHome: string; home: string; projectAccess?: ProjectAccess },
  cwd: string,
  extensions: readonly SkillOwner[],
) {
  // A project's `.agents/skills` (the Agent Skills folder other tools share) loads with its `.ultimate/skills`, once the
  // project is trusted. The personal `~/.agents/skills` does not: personal skills for Ultimate live in
  // `~/.ultimate/skills`.
  const access = host.projectAccess ?? createProjectAccess(host.projectRoot, host.userHome)
  const trusted = access.trusted()
  const layers: {
    path: string
    scope: SkillScope
    extension?: string
    bodyNeedsTrust?: boolean
  }[] = [
    ...extensions
      .filter((extension) => extension.enabled)
      .toSorted(compareExtensions)
      .map((extension) => ({
        path: join(extension.path, 'skills'),
        scope: 'extension' as const,
        extension: extension.name,
      })),
    // The working directory can be a checkout the project supplies, so its skills load and list as before, while
    // their bodies wait for the trust decision that reads the project's own skill folders.
    { path: join(cwd, '.pi/skills'), scope: 'project', bodyNeedsTrust: true },
    { path: join(host.userHome, '.ultimate/skills'), scope: 'user' },
    ...(trusted
      ? [
          { path: join(host.projectRoot, '.agents/skills'), scope: 'project' as const },
          { path: join(host.projectRoot, '.ultimate/skills'), scope: 'project' as const },
        ]
      : []),
  ]
  const agentDir = join(host.userHome, '.ultimate')
  const byName = new Map<
    string,
    { skill: Omit<ScopedSkill, 'overlays'>; automatic: boolean; overlays: OverlayPart[] }
  >()
  const diagnostics: ResourceDiagnostic[] = []
  // Most folders don't exist; Pi warns about each missing one, which says nothing here.
  for (const layer of layers.filter((entry) => existsSync(entry.path))) {
    const { path, scope, extension } = layer
    const loaded = loadSkills({ cwd, agentDir, skillPaths: [path], includeDefaults: false })
    diagnostics.push(...loaded.diagnostics)
    const automatic = !layer.bodyNeedsTrust || access.trustedWorkingDirectory(cwd)
    for (const skill of loaded.skills) {
      // Marker files beside a full `SKILL.md` are ignored, and the warning names each marker file.
      if (basename(skill.filePath) === 'SKILL.md') {
        for (const { file } of MARKERS) {
          const marker = join(dirname(skill.filePath), file)
          if (existsSync(marker))
            diagnostics.push({
              type: 'warning',
              message: `${file} is ignored: the folder has SKILL.md`,
              path: marker,
            })
        }
      }
      const earlier = byName.get(skill.name)?.skill
      // Map order is first insertion: delete so the winner lists where its own scope puts it.
      byName.delete(skill.name)
      byName.set(skill.name, {
        automatic,
        overlays: [],
        skill: {
          ...skill,
          scope,
          ...(extension && { extension }),
          basePath: skill.filePath,
          overrides: earlier ? [...earlier.overrides, earlier.basePath] : [],
        },
      })
    }
    for (const folder of childFolders(path)) {
      // A folder with `SKILL.md` is a full skill of its own, which Pi loaded above.
      if (existsSync(join(folder.path, 'SKILL.md'))) continue
      const parts = MARKERS.flatMap(({ file, side }): OverlayPart[] => {
        const marker = join(folder.path, file)
        const text = readText(marker)?.trim()
        return text === undefined ? [] : [{ path: marker, side, text, automatic }]
      })
      if (parts.length === 0) continue
      const entry = byName.get(folder.name)
      // Only a `SKILL.md` folder skill has a folder of its own to copy and merge into.
      if (!entry || basename(entry.skill.basePath) !== 'SKILL.md') {
        diagnostics.push({
          type: 'warning',
          message: `An overlay needs an earlier skill named ${folder.name}`,
          path: folder.path,
        })
        continue
      }
      entry.overlays.push(...parts)
    }
  }
  const root = join(host.home, 'skills')
  pruneMerged(root)
  const skills = [...byName.values()].map(({ skill, automatic, overlays }) => {
    const baseText = readText(skill.basePath)
    let merged: ScopedSkill = { ...skill, overlays: overlays.map((part) => part.path) }
    // Stryker disable next-line ConditionalExpression: baseText is absent only when the base file vanished mid-load
    if (baseText === undefined) return merged
    if (overlays.length > 0) {
      const filePath = materialize(root, skill, baseText, overlays)
      merged = { ...merged, filePath, baseDir: dirname(filePath) }
    }
    const alwaysBody = automatic ? alwaysBodyOf(merged, baseText, overlays, diagnostics) : undefined
    return alwaysBody === undefined ? merged : { ...merged, alwaysBody }
  })
  return { skills, diagnostics }
}

/**
 * `/skill:name args` as Pi's AgentSession expands it: the skill's body in a `<skill>` block, then the arguments as the
 * request. Any other text, or an unknown skill, comes back as it was.
 */
export function expandSkillCommand(text: string, skills: readonly Skill[]) {
  const match = /^\/skill:(\S+)(?:\s+([\s\S]*))?$/.exec(text.trim())
  const skill = match && skills.find((candidate) => candidate.name === match[1])
  if (!match || !skill) return text
  const args = match[2]?.trim()
  const block = skillBlock(skill, skillBody(skill))
  return args ? `${block}\n\n${args}` : block
}
