import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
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
 * skills it overrides in earlier scopes, and `always` when its own frontmatter loads its body into every prompt.
 */
export type ScopedSkill = Skill & {
  scope: SkillScope
  extension?: string
  always?: { tokens: number }
  overrides: string[]
}

/**
 * `always: true` in the skill's own frontmatter: its body loads into every prompt that lists it, with the body's
 * estimated weight (characters ÷ 4, as a landing's token weight). Pi's `Skill` keeps no unknown frontmatter, so the file
 * is read again. `disable-model-invocation` promises the model never sees the skill: it wins, and a warning names the
 * contradiction. A missing or false mark leaves the skill on demand.
 */
function alwaysOf(skill: Skill, diagnostics: ResourceDiagnostic[]) {
  let parsed
  try {
    parsed = parseFrontmatter(readFileSync(skill.filePath, 'utf8'))
  } catch {
    // Pi reports an unreadable or unparsable file already.
    return {}
  }
  if (parsed.frontmatter.always !== true) return {}
  if (skill.disableModelInvocation) {
    diagnostics.push({
      type: 'warning',
      message: 'always is ignored with disable-model-invocation',
      path: skill.filePath,
    })
    return {}
  }
  return { always: { tokens: Math.ceil(parsed.body.length / 4) } }
}

/** An extension whose `skills/` folder can supply skills; only an enabled one does. */
export type SkillOwner = Pick<ExtensionInfo, 'name' | 'path' | 'enabled' | 'source'>

/**
 * Skills from the enabled `extensions`' `skills/` folders in discovery order, the working directory's `.pi/skills`,
 * `~/.ultimate/skills` and, once the project is trusted, `<project>/.ultimate/skills`. A later scope overrides an
 * earlier skill of the same name (Pi keeps the first; Ultimate lets the project override the user and the user an
 * extension), so a disabled extension leaves no skill behind. Diagnostics are Pi's, per file. The working directory's
 * `.pi/skills` loads without trust, since it only lists and answers `/skill:`; a body it marks `always` waits for the
 * project's trust, because that text enters the system prompt.
 */
export function projectSkills(
  host: { projectRoot: string; userHome: string; projectAccess?: ProjectAccess },
  cwd: string,
  extensions: readonly SkillOwner[],
) {
  // A project's `.agents/skills` (the Agent Skills folder other tools share) loads with its `.ultimate/skills`, once the
  // project is trusted. The personal `~/.agents/skills` does not: personal skills for Ultimate live in
  // `~/.ultimate/skills`.
  const trusted = (
    host.projectAccess ?? createProjectAccess(host.projectRoot, host.userHome)
  ).trusted()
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
  const byName = new Map<string, ScopedSkill>()
  const diagnostics = []
  // Most folders don't exist; Pi warns about each missing one, which says nothing here.
  for (const layer of layers.filter((entry) => existsSync(entry.path))) {
    const { path, scope, extension } = layer
    const loaded = loadSkills({ cwd, agentDir, skillPaths: [path], includeDefaults: false })
    diagnostics.push(...loaded.diagnostics)
    // A body that lands in the system prompt is the project's text: it waits for trust, as its own skill folders do.
    const automatic = !layer.bodyNeedsTrust || trusted
    for (const skill of loaded.skills) {
      const earlier = byName.get(skill.name)
      // Map order is first insertion: delete so the winner lists where its own scope puts it.
      byName.delete(skill.name)
      byName.set(skill.name, {
        ...skill,
        scope,
        ...(extension && { extension }),
        ...(automatic ? alwaysOf(skill, diagnostics) : {}),
        overrides: earlier ? [...earlier.overrides, earlier.filePath] : [],
      })
    }
  }
  return { skills: [...byName.values()], diagnostics }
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
