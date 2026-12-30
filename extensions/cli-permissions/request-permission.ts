/** The `request_permission` tool: the card for a hard command, the answers, the allowances and the permanent rules. */
import { join } from 'node:path'
import type { JsonValue } from '@earendil-works/chord/json'
import { defineTool } from '@earendil-works/pi-durable'
import type { JsonObject, ToolExecutionResult, ToolPark } from '@earendil-works/pi-durable'
import { arr, obj, str } from '@earendil-works/pi-schema'
import type { Answer, MessagesService, ParkRequest, Question } from '@ultimate/ext/messages/api.ts'
import { updateSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ALLOWANCE_DURATION_MS } from './allowances.ts'
import { isObject } from './settings.ts'
import type { Allowance, AllowanceStore } from './allowances.ts'
import {
  commandWords,
  isBannedPattern,
  matchesPattern,
  parseCommand,
  resolveCommand,
  savedRuleApplies,
  sourceText,
} from './matching.ts'
import type { Rule, SettingSource } from './matching.ts'

/** The host services the permission tool uses. */
export type PermissionHost = Pick<ExtensionHost, 'userHome' | 'projectRoot' | 'projectSetup'>

/** What `request_permission` reads and writes, wired by the extension. */
export type PermissionDeps = {
  host: PermissionHost
  messages: MessagesService
  rules: () => readonly Rule[]
  banned: () => readonly string[]
  allowances: AllowanceStore
  now: () => number
}

type Entry = { command: string; pattern: string }

type Option = { key: string; label: string }

const labels = {
  once: 'Allow once',
  hour: 'Allow the pattern for 1 hour',
  allow: 'Always allow the pattern',
  soft: 'Add the pattern as a soft rule',
  no: 'No',
} as const

type Plan = {
  entry: Entry
  normalized: string
  display: string
  rule: Rule
  banned: boolean
  permanentApplies: boolean
  options: Option[]
}

function optionsFor(banned: boolean, permanentApplies: boolean): Option[] {
  const options: Option[] = [{ key: 'a', label: labels.once }]
  if (!banned) {
    options.push({ key: 'b', label: labels.hour })
    if (permanentApplies) {
      options.push({ key: 'c', label: labels.allow })
      options.push({ key: 'd', label: labels.soft })
    }
  }
  options.push({ key: 'e', label: labels.no })
  return options
}

/** Validate the entries and compute the answers each entry offers. Throws before any card goes out. */
function planEntries(
  entries: readonly Entry[],
  rules: readonly Rule[],
  bannedPatterns: readonly string[],
  source: SettingSource,
): Plan[] {
  return entries.map((entry, index) => {
    const parsed = parseCommand(commandWords(entry.command))
    if (!parsed.words.length)
      throw new Error(
        `Pattern entry ${index + 1} has no command: give the hard command the pattern covers`,
      )
    const normalized = parsed.words.join(' ')
    const rule = resolveCommand(normalized, rules)
    if (!rule || rule.level !== 'hard')
      throw new Error(
        `\`${entry.command}\` is not a hard command, so request_permission cannot ask for it`,
      )
    if (!matchesPattern(entry.pattern, normalized))
      throw new Error(
        `Pattern \`${entry.pattern}\` does not cover the command \`${entry.command}\`; propose a pattern that matches it`,
      )
    const banned = isBannedPattern(entry.pattern, bannedPatterns)
    const permanentApplies =
      !banned && savedRuleApplies(normalized, entry.pattern, 'allow', source, rules)
    return {
      entry,
      normalized,
      display: parsed.display,
      rule,
      banned,
      permanentApplies,
      options: optionsFor(banned, permanentApplies),
    }
  })
}

function questionFor(plan: Plan, index: number): Question {
  return {
    ref: String(index + 1),
    kind: 'choice',
    text: `Entry ${index + 1}: allow \`${plan.entry.command}\` with pattern \`${plan.entry.pattern}\`?`,
    options: plan.options,
  }
}

function cardText(command: string, reason: string, plans: readonly Plan[]): string {
  const lines = [
    'The agent asks for permission to run a hard command.',
    '',
    `Command: \`${command}\``,
    '',
    `Reason: ${reason}`,
    '',
    'Entries:',
    ...plans.map((plan, index) => {
      const message = plan.rule.message ? ` ${plan.rule.message}` : ''
      return `- ${index + 1}. \`${plan.entry.command}\` with pattern \`${plan.entry.pattern}\` (hard rule \`${plan.rule.pattern}\`, ${sourceText(plan.rule.source)}).${message}`
    }),
    '',
    'Choose an answer for each entry. Use the note to ask for another pattern or say what to do instead.',
  ]
  return lines.join('\n')
}

/** Add a permanent rule to the project file when the project is trusted, otherwise to the user file. */
async function savePermanentRule(
  host: PermissionHost,
  trusted: boolean,
  level: 'allow' | 'soft',
  pattern: string,
): Promise<'project settings' | 'user settings'> {
  const path = trusted
    ? join(host.projectRoot, '.ultimate/settings.json')
    : userSettingsPath(host.userHome)
  await updateSettings(path, (settings) => {
    const configured = settings.cliPermissions
    const cli: JsonObject = isObject(configured) ? { ...configured } : {}
    const current = cli[level]
    const list: JsonValue[] = Array.isArray(current) ? [...current] : []
    const present = list.some((entry) =>
      typeof entry === 'string' ? entry === pattern : isObject(entry) && entry.pattern === pattern,
    )
    if (!present) list.push(pattern)
    cli[level] = list
    settings.cliPermissions = cli
  })
  return trusted ? 'project settings' : 'user settings'
}

/** The card's note text: the `Note:` field, a typed reply, or a dismissal text. */
function cardNote(answer: Answer): string | undefined {
  const text = answer.text.trim()
  if (answer.outcome === 'dismissed') return text || undefined
  const lines = answer.text.split('\n')
  const at = lines.findIndex((line) => /^Note:\s/.test(line))
  if (at >= 0) {
    const note = [lines[at].slice('Note:'.length), ...lines.slice(at + 1)].join('\n').trim()
    if (note) return note
  }
  if (text && answer.answers.every((given) => given.status === 'unanswered')) return text
  return undefined
}

function render(
  header: string,
  plans: readonly Plan[],
  outcomes: readonly string[],
  notes: readonly string[],
): string {
  const lines = [
    header,
    ...plans.map((plan, index) => {
      const hint = plan.banned
        ? ` The pattern \`${plan.entry.pattern}\` is banned as a permanent rule; propose a narrower pattern to save.`
        : !plan.permanentApplies
          ? ` The pattern \`${plan.entry.pattern}\` cannot be saved as a permanent rule because the command would still get another level; propose a narrower pattern to save.`
          : ''
      return `- \`${plan.entry.command}\` (\`${plan.entry.pattern}\`): ${outcomes[index]}${hint}`
    }),
    ...notes.map((note) => `The user's note: ${note}`),
  ]
  return lines.join('\n')
}

/** The `request_permission` tool: asks the user about a hard command and stores the answer that allows it. */
export function requestPermissionTool(deps: PermissionDeps) {
  const { host, messages, rules, banned, allowances, now } = deps
  const text = (value: string): ToolExecutionResult => ({
    output: [{ type: 'text' as const, text: value }],
  })
  return defineTool({
    name: 'request_permission',
    description: [
      'Ask the user for permission to run a hard command that a CLI permission rule refused.',
      'Give the command, one entry for each hard command of it with the pattern you propose to remember, and the reason.',
      'The user answers a permission card: allow once, allow the pattern for 1 hour in this conversation, always allow the pattern, add the pattern as a soft rule, or no, with a note that comes back to you.',
      'The call waits for the answer. In a Codemode script it is refused. In a subagent, report to your parent instead.',
    ].join('\n'),
    parameters: obj({
      command: str({
        minLength: 1,
        description: 'The command the agent wants to run.',
      }),
      patterns: arr(
        obj({
          command: str({
            minLength: 1,
            description: 'One hard command of the call, as the refusal showed it.',
          }),
          pattern: str({
            minLength: 1,
            description:
              'The proposed pattern to remember for that command; `*` matches any characters.',
          }),
        }),
        { minItems: 1, description: 'One entry for each hard command of the call.' },
      ),
      reason: str({
        minLength: 1,
        description: 'Why the command is needed, shown on the permission card.',
      }),
    }),
    // A rerun resumes the same park; an allowance add replaces its match and a permanent rule is added once.
    replay: 'safe',
    async execute(input, api, ctx): Promise<ToolExecutionResult | ToolPark> {
      const trusted = (await host.projectSetup()).decision === true
      const source: SettingSource = trusted ? { kind: 'project' } : { kind: 'user' }
      const plans = planEntries(input.patterns, rules(), banned(), source)
      const questions = plans.map(questionFor)
      const request: ParkRequest = {
        tool: 'request_permission',
        scriptHint: 'Call request_permission from the conversation, outside the script.',
        text: cardText(input.command, input.reason, plans),
        questions,
      }
      const outcome = await messages.park(request, api, ctx)
      if (outcome.status === 'waiting') return outcome.park
      if (outcome.status === 'timedOut') {
        // The card still waits; close it so a late click cannot look effective. A race with an answer can close it
        // first, and the timeout still stands.
        await messages.dismiss(outcome.message, ctx).catch(() => {
          // The card was already answered, dismissed or gone; the timeout still keeps the command refused.
        })
        return text(
          render(
            `No answer came to message ${outcome.message}; the permission request timed out and the command stays refused.`,
            plans,
            plans.map(() => 'refused'),
            [],
          ),
        )
      }
      const answer = outcome.answer
      const notes: string[] = []
      const baseNote = cardNote(answer)
      if (baseNote) notes.push(baseNote)
      const outcomes: string[] = []
      const added: Allowance[] = []
      for (const [index, plan] of plans.entries()) {
        const given = answer.answers[index]
        const label =
          given?.status === 'answered' && given.answer !== undefined ? given.answer.trim() : ''
        const chosen = plan.options.some((o) => o.label === label)
        if (label && !chosen) notes.push(label)
        if (chosen && label === labels.once) {
          added.push({
            conversation: api.conversationId,
            kind: 'once',
            value: plan.display,
            endsAt: now() + ALLOWANCE_DURATION_MS,
          })
          outcomes.push('allowed once')
        } else if (chosen && label === labels.hour) {
          added.push({
            conversation: api.conversationId,
            kind: 'pattern',
            value: plan.entry.pattern,
            endsAt: now() + ALLOWANCE_DURATION_MS,
          })
          outcomes.push('allowed for 1 hour in this conversation')
        } else if (chosen && label === labels.allow) {
          const where = await savePermanentRule(host, trusted, 'allow', plan.entry.pattern)
          outcomes.push(`added as an allow rule in ${where}`)
        } else if (chosen && label === labels.soft) {
          const where = await savePermanentRule(host, trusted, 'soft', plan.entry.pattern)
          outcomes.push(`added as a soft rule in ${where}`)
        } else {
          outcomes.push('refused')
        }
      }
      if (added.length) await allowances.add(added)
      return text(render(`The user answered message ${outcome.message}.`, plans, outcomes, notes))
    },
  })
}
