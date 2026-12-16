/** Info's sections for what the shown conversation loads: its instruction files and the skills of its folder. */
import { useAction } from '@/sdk'
import type { SystemInfo } from '@/sdk'
import { ContextFilesAction, SkillsAction } from '@ultimate/ext/prompt/ui.tsx'
import type { ReactNode } from 'react'
import { Copy, ErrorText, Section, usePath } from './ui.tsx'

/** `…/name/SKILL.md` as `name`, any other file by its name. */
function shortSkill(path: string) {
  const parts = path.split('/')
  return parts.at(-1) === 'SKILL.md' ? (parts.at(-2) ?? path) : (parts.at(-1) ?? path)
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="font-mono text-[11px] text-muted-foreground/60">{children}</div>
}

function Described({
  name,
  description,
  path,
  tags,
}: {
  name: string
  description: string
  path: string
  tags?: ReactNode
}) {
  return (
    <div className="min-w-0 font-mono text-[11px]">
      <div className="flex min-w-0 items-center gap-1.5">
        <Copy className="text-foreground/90" value={path}>
          {name}
        </Copy>
        {tags}
      </div>
      {description && (
        <p className="line-clamp-2 font-sans text-[11.5px] leading-snug text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}

/**
 * The skills the shown conversation's folder loads. The prompt extension answers them, so this section, the picker and
 * the system prompt give the same list; the panel asks again when it mounts, when the window regains focus and on a new
 * server process, not while a file changes.
 */
export function Skills() {
  const { data, error } = useAction(SkillsAction, null, { focus: true })
  return (
    <Section id="skills" meta={data?.skills.length} title="Skills">
      <div className="flex flex-col gap-1.5">
        {(data?.skills ?? []).map((skill) => (
          <Described
            description={skill.description}
            key={skill.path}
            name={skill.name}
            path={skill.path}
            tags={
              <span className="truncate text-muted-foreground/60">
                {skill.scope}
                {skill.extension && ` · ${skill.extension}`}
                {skill.manual && ' · manual'}
                {skill.overrides.length > 0 &&
                  ` · overrides ${skill.overrides.length === 1 ? 'one' : skill.overrides.length}`}
                {skill.overlays.length > 0 &&
                  ` · overlays ${skill.overlays.length === 1 ? 'one' : skill.overlays.length}`}
              </span>
            }
          />
        ))}
        {data && data.skills.length === 0 && <Empty>no skills</Empty>}
        {(data?.skillDiagnostics ?? []).map((diagnostic) => (
          <div
            className={`font-mono text-[11px] leading-snug ${diagnostic.type === 'error' ? 'text-destructive' : 'text-amber-600 dark:text-amber-400'}`}
            key={`${diagnostic.path ?? ''}:${diagnostic.message}`}
            title={diagnostic.path}
          >
            {diagnostic.path && (
              <span className="text-foreground/70">{shortSkill(diagnostic.path)} </span>
            )}
            {diagnostic.message}
          </div>
        ))}
      </div>
      {error && <ErrorText>{error.message}</ErrorText>}
    </Section>
  )
}

/**
 * The instruction files the shown conversation reads, in the order its prompt carries them: the user's, the project's,
 * then those of the folder it works in. The prompt extension answers them, so the section and the prompt agree.
 */
export function ContextFiles({ system }: { system: SystemInfo }) {
  const path = usePath(system)
  const { data, error } = useAction(ContextFilesAction, null, { focus: true })
  return (
    <Section id="context" meta={data?.length} title="Context files">
      <div className="flex flex-col gap-0.5 font-mono text-[11.5px] text-foreground/85">
        {(data ?? []).map((file) => (
          <Copy key={file} value={file}>
            {path(file, 52)}
          </Copy>
        ))}
        {data?.length === 0 && <Empty>no AGENTS.md or CLAUDE.md</Empty>}
      </div>
      {error && <ErrorText>{error.message}</ErrorText>}
    </Section>
  )
}
