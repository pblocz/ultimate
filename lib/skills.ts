import { readFileSync } from 'node:fs'
import { stripFrontmatter } from '@earendil-works/pi-coding-agent'

/** What a skill's body needs to name itself: its name, its file and its folder, which references resolve from. */
export type SkillBody = { name: string; filePath: string; baseDir: string }

/** The skill's instructions, without the frontmatter that marks it. */
export function skillBody(skill: SkillBody) {
  return stripFrontmatter(readFileSync(skill.filePath, 'utf8')).trim()
}

/**
 * The skill's body in Pi's `<skill>` block: `/skill:name` sends it as the request, and a skill with `always: true`
 * carries it in the system prompt. A later scope's skill of the same name replaces it, so read the body from the skill
 * that won.
 */
// Pi upstream: @earendil-works/pi-coding-agent@1.10.0 src/core/agent-session.ts _expandSkillCommand — copied block format. Drop when Pi exports the expansion.
export function skillBlock(skill: SkillBody, body: string) {
  return `<skill name="${skill.name}" location="${skill.filePath}">\nReferences are relative to ${skill.baseDir}.\n\n${body.trim()}\n</skill>`
}
