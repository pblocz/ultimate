/**
 * CLI permissions in the Settings page: the active 1-hour allowances with End, the rules by source, the banned
 * patterns and their source. The list reads again when the rules can change; the allowances follow their document.
 */
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  api,
  cn,
  defineWebExtension,
  errorMessage,
  provide,
  useAction,
  useConversationSummary,
  useDocOf,
  useNow,
  useSystem,
  useUltimate,
} from '@/sdk'
import type { SystemInfo } from '@/sdk'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { SettingsSection } from '@ultimate/ext/settings/ui.tsx'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { AllowancesRef, EndAction, ListAction } from './refs.ts'
import type {
  Allowance,
  AllowancesDoc,
  BannedSource,
  CliPermissionsList,
  ListedRule,
} from './refs.ts'

/** The active 1-hour allowances: `pattern` allowances whose end time is still ahead. */
export function activeAllowances(doc: AllowancesDoc | null | undefined, now: number): Allowance[] {
  if (doc?.allowances === undefined) return []
  return doc.allowances.filter(
    (allowance) => allowance.kind === 'pattern' && now < allowance.endsAt,
  )
}

/** The closed row's summary: the rule count and the active 1-hour allowance count. */
export function permissionsSummary(rules: number, active: number): string {
  return `${rules} rules · ${active === 1 ? '1 active allowance' : `${active} active allowances`}`
}

/** The minutes an allowance has left, rounded up, at most the one hour it can last. */
export function minutesLeft(endsAt: number, now: number): number {
  return Math.min(60, Math.ceil((endsAt - now) / 60_000))
}

export type RuleGroup = { title: string; path?: string; rules: ListedRule[] }

/** The rule groups in the approved order, with empty groups and the untrusted project left out. */
export function ruleGroups(data: CliPermissionsList): RuleGroup[] {
  const groups: RuleGroup[] = [
    { title: 'Project', path: data.projectPath, rules: data.trusted ? data.project : [] },
    { title: 'User', path: data.userPath, rules: data.user },
    { title: 'Extensions', rules: data.extensions },
    { title: 'Built-in', rules: data.builtIn },
  ]
  return groups.filter((group) => group.rules.length > 0)
}

function ruleCount(data: CliPermissionsList): number {
  return ruleGroups(data).reduce((total, group) => total + group.rules.length, 0)
}

/** The stable key of a rule row. */
export function ruleKey(rule: ListedRule): string {
  return `${rule.pattern}:${rule.level}:${rule.extension ?? ''}:${rule.message ?? ''}`
}

/** The stable key of an allowance row. */
export function allowanceKey(allowance: Allowance): string {
  return `${allowance.conversation}:${allowance.value}`
}

function listSignal(system: SystemInfo | undefined) {
  return [
    system?.project.decision,
    system?.extensions.map((extension) => [extension.name, extension.enabled]),
    system?.extensions.find((extension) => extension.name === 'cli-permissions')?.server?.loadedAt,
  ]
}

/**
 * The list, read on mount and again when `cli-permissions` reloads its settings, the project decision changes or an
 * extension is enabled or disabled; and the allowances document, read live on conversation 1.
 */
function useCliPermissions() {
  const system = useSystem()
  const list = useAction(ListAction, null, {
    onError: () => {},
    on: listSignal(system),
  })
  const allowances = useDocOf(1, AllowancesRef)
  const now = useNow(60_000)
  return { list, allowances, now }
}

const levelTone: Record<ListedRule['level'], string> = {
  allow: 'text-success',
  soft: 'text-warning',
  hard: 'text-error',
}

function LevelTag({ level }: { level: ListedRule['level'] }) {
  return (
    <span
      className={cn(
        'inline-block min-w-[42px] shrink-0 rounded-full border border-current px-1.5 text-center text-[10.5px] leading-[17px]',
        levelTone[level],
      )}
    >
      {level}
    </span>
  )
}

function RuleRow({ rule }: { rule: ListedRule }) {
  return (
    <li className="px-3 py-1.5">
      <div className="flex items-center gap-2">
        <LevelTag level={rule.level} />
        <span className="min-w-0 flex-1 font-mono text-[12.5px]">{rule.pattern}</span>
        {rule.extension !== undefined && (
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
            {rule.extension}
          </span>
        )}
      </div>
      {rule.message !== undefined && (
        <div className="pl-[50px] text-[12px] text-muted-foreground">{rule.message}</div>
      )}
    </li>
  )
}

function RuleGroup({ group }: { group: RuleGroup }) {
  return (
    <section aria-label={group.title}>
      <div className="flex items-center gap-2 px-3 pt-2 pb-1">
        <span className="text-[12px] text-foreground/90">{group.title}</span>
        {group.path !== undefined && (
          <span className="font-mono text-[11px] text-muted-foreground/75">{group.path}</span>
        )}
      </div>
      <ul>
        {group.rules.map((rule) => (
          <RuleRow key={ruleKey(rule)} rule={rule} />
        ))}
      </ul>
    </section>
  )
}

function AllowanceRow({
  allowance,
  now,
  onOpen,
  onEnd,
}: {
  allowance: Allowance
  now: number
  onOpen: (conversation: number) => void
  onEnd: (allowance: Allowance) => void
}) {
  const title = useConversationSummary(allowance.conversation)?.title
  return (
    <li className="px-3 py-2">
      <div className="flex items-center gap-2">
        <button
          aria-label={`Open conversation #${allowance.conversation}`}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left text-[12.5px] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
          onClick={() => onOpen(allowance.conversation)}
          type="button"
        >
          <ConversationRef id={allowance.conversation} title={title} />
        </button>
        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
          {minutesLeft(allowance.endsAt, now)} min left
        </span>
        <Button
          aria-label={`End ${allowance.value} for #${allowance.conversation}`}
          className="bg-transparent text-[11px] text-muted-foreground shadow-none dark:bg-transparent"
          onClick={() => onEnd(allowance)}
          size="xs"
          type="button"
          variant="outline"
        >
          End
        </Button>
      </div>
      <div className="mt-0.5 flex items-center gap-2">
        <span className="font-mono text-[12px]">{allowance.value}</span>
      </div>
    </li>
  )
}

function AllowancesList({
  allowances,
  now,
  onOpen,
  onEnd,
}: {
  allowances: readonly Allowance[]
  now: number
  onOpen: (conversation: number) => void
  onEnd: (allowance: Allowance) => void
}) {
  return (
    <>
      <div className="px-3 pb-1 font-mono text-[11px] text-muted-foreground">
        Active allowances{' '}
        <span className="text-muted-foreground/60">
          · 1 hour, only in the conversation that asked
        </span>
      </div>
      {allowances.length === 0 ? (
        <p className="px-3 pb-3 text-[12px] text-muted-foreground">No active allowances.</p>
      ) : (
        <ul className="pb-3">
          {allowances.map((allowance) => (
            <AllowanceRow
              key={allowanceKey(allowance)}
              allowance={allowance}
              now={now}
              onEnd={onEnd}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </>
  )
}

const bannedSource: Record<BannedSource, string> = {
  defaults: 'defaults',
  user: 'the user file',
  project: 'the project file',
}

function BannedPatterns({ banned }: { banned: CliPermissionsList['banned'] }) {
  return (
    <>
      <div className="px-3 pt-3 pb-1 font-mono text-[11px] text-muted-foreground">
        Banned patterns{' '}
        <span className="text-muted-foreground/60">
          · {bannedSource[banned.source]} · a card offers only Allow once and No for these and
          broader patterns
        </span>
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 px-3 font-mono text-[12px] text-foreground/80">
        {banned.patterns.map((pattern) => (
          <span key={pattern} className="whitespace-nowrap">
            {pattern}
          </span>
        ))}
      </p>
    </>
  )
}

/** The section body without hooks: fixed list data, allowances document and clock, plus the two callbacks. */
export function CliPermissionsView({
  data,
  doc,
  now,
  onOpen,
  onEnd,
}: {
  data: CliPermissionsList | undefined
  doc: AllowancesDoc | null | undefined
  now: number
  onOpen: (conversation: number) => void
  onEnd: (allowance: Allowance) => void
}) {
  const active = activeAllowances(doc, now)
  return (
    <>
      <p className="px-3 pb-3 text-[12px] leading-snug text-muted-foreground">
        A rule gives a command pattern a level. <span className="text-success">allow</span> runs it.{' '}
        <span className="text-warning">soft</span> needs{' '}
        <span className="font-mono">USER_APPROVED=1</span> when you asked for the command.{' '}
        <span className="text-error">hard</span> needs your yes on a permission card. The most
        specific pattern wins.
      </p>
      <AllowancesList allowances={active} now={now} onEnd={onEnd} onOpen={onOpen} />
      {data !== undefined && (
        <>
          <div className="px-3 pb-1 font-mono text-[11px] text-muted-foreground">Rules</div>
          {ruleGroups(data).map((group) => (
            <RuleGroup key={group.title} group={group} />
          ))}
          <BannedPatterns banned={data.banned} />
        </>
      )}
      <p className="px-3 pt-3 text-[12px] leading-snug text-muted-foreground">
        Edit the rules in the settings files. A permission card adds a rule to the project file when
        the project is trusted, and to the user file when it is not.
      </p>
    </>
  )
}

/** The section body: reads the list and the allowances live, opens a conversation and ends an allowance. */
export function CliPermissionsBody() {
  const { list, allowances, now } = useCliPermissions()
  const ui = useUltimate()
  const [error, setError] = useState<string>()
  const open = (conversation: number) => {
    ui.showSurface('agent')
    ui.switchConversation(conversation)
  }
  const end = (allowance: Allowance) => {
    setError(undefined)
    void api
      .action(EndAction, { conversation: allowance.conversation, value: allowance.value })
      .catch((failure: unknown) => setError(errorMessage(failure)))
  }
  return (
    <div>
      {error !== undefined && (
        <p className="px-3 pb-2 font-mono text-[11px] leading-snug break-words text-error">
          {error}
        </p>
      )}
      <CliPermissionsView data={list.data} doc={allowances} now={now} onEnd={end} onOpen={open} />
    </div>
  )
}

/** The section: its title, the rule and active-allowance summary, and the body that shows the permission state. */
export function useCliPermissionsSection(): Section {
  const { list, allowances, now } = useCliPermissions()
  const data = list.data
  return {
    id: 'cli-permissions',
    title: 'CLI permissions',
    ...(data === undefined
      ? {}
      : {
          summary: permissionsSummary(ruleCount(data), activeAllowances(allowances, now).length),
        }),
    body: CliPermissionsBody,
  }
}

export default defineWebExtension({
  provides: [provide(SettingsSection, useCliPermissionsSection)],
})
