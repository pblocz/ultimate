/** The guard check of `cli-permissions`: the strictest level of a call and the refusal texts. */
import type { GuardCheck } from '@ultimate/ext/coding-tools/api.ts'
import { parseCommand, resolveCommand, sourceText } from './matching.ts'
import type { Rule } from './matching.ts'

type RefusalLevel = 'soft' | 'hard'

/** The refusal of a command that its rule refuses. */
export function refusalText(command: string, rule: Rule, level: RefusalLevel): string {
  const head = `\`${command}\` needs the user's ${level === 'soft' ? 'request' : 'permission'} (rule \`${rule.pattern}\`, ${level}, ${sourceText(rule.source)}).`
  const body =
    level === 'soft'
      ? `If the user asked for this command, run it again as \`USER_APPROVED=1 ${command}\`. If not, ask the user first.`
      : 'Call `request_permission` with the command, a pattern that covers it, and the reason. In a subagent, report to your parent instead.'
  return rule.message ? `${head} ${body} ${rule.message}` : `${head} ${body}`
}

/** Whether an allowance of `conversationId` covers the command for `callId`. */
export type AllowanceCover = (
  conversationId: number,
  command: string,
  display: string,
  callId: string,
) => boolean

const levelRank: Record<RefusalLevel, number> = { soft: 1, hard: 2 }

/** The check that refuses a Bash call by the strictest rule that applies to any of its simple commands. */
export function permissionCheck(
  rulesNow: () => readonly Rule[],
  cover: AllowanceCover,
): GuardCheck {
  return (call) => {
    if (call.tool !== 'bash') return undefined
    const rules = rulesNow()
    let chosen: { rule: Rule; command: string; level: RefusalLevel } | undefined
    for (const words of call.commands) {
      const parsed = parseCommand(words)
      if (!parsed.words.length) continue
      const command = parsed.words.join(' ')
      const rule = resolveCommand(command, rules)
      if (!rule || rule.level === 'allow') continue
      if (rule.level === 'soft' && parsed.approved) continue
      if (cover(call.conversationId, command, parsed.display, call.callId)) continue
      if (!chosen || levelRank[rule.level] > levelRank[chosen.level])
        chosen = { rule, command: parsed.display, level: rule.level }
    }
    return chosen ? refusalText(chosen.command, chosen.rule, chosen.level) : undefined
  }
}
