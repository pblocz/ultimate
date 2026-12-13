import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { loadSkillsFromDir, parseFrontmatter } from '@earendil-works/pi-coding-agent'
import { defineExtension } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { writeJson } from '@ultimate/lib/json-file.ts'
import { readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionAction } from '@ultimate/server/actions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { contractOutline } from '@ultimate/lib/api-files.ts'
import {
  AdoptProjectSetupAction,
  DecideAction,
  DetailsAction,
  ExtensionsAction,
  FirstRunDoneAction,
  SetExtensionAction,
  StatusAction,
} from './refs.ts'

/** Names of the project's own agents and skills, read but never loaded, so an undecided project can show them. */
async function adds(projectRoot: string) {
  const directory = join(projectRoot, '.ultimate/agents')
  const files = await readdir(directory).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
    return []
  })
  const agents = await Promise.all(
    files
      .filter((file) => file.endsWith('.md'))
      .toSorted()
      .map(async (file) => {
        try {
          const { name } = parseFrontmatter(
            await readFile(join(directory, file), 'utf8'),
          ).frontmatter
          if (typeof name === 'string' && name.trim()) return name.trim()
        } catch {
          // An invalid definition still shows by its file name; the subagents extension reports the error.
        }
        return basename(file, '.md')
      }),
  )
  const skills = loadSkillsFromDir({
    dir: join(projectRoot, '.ultimate/skills'),
    source: 'project',
  })
    .skills.map((skill) => skill.name)
    .toSorted()
  return { agents, skills, ...(await declared(join(projectRoot, '.ultimate/settings.json'))) }
}

const names = (value: unknown) =>
  Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : []

/**
 * The extension names a settings file enables and disables, read only to show them: a project's settings apply once
 * the project is chosen, so the host's gated settings are empty until then.
 */
async function declared(path: string) {
  try {
    const { extensions } = JSON.parse(await readFile(path, 'utf8')) as {
      extensions?: { enable?: unknown; disable?: unknown }
    }
    return { enable: names(extensions?.enable), disable: names(extensions?.disable) }
  } catch {
    return { enable: [], disable: [] }
  }
}

const marker = (userHome: string) => join(userHome, '.ultimate/onboarding.json')

/** The choices only the user makes; an agent's call to one of them is refused (server/extensions.ts). */
export const userActions = ['decide', 'setExtension', 'adoptProjectSetup', 'firstRunDone']

export const actions: Record<string, ExtensionAction> = {
  status: implementAction(StatusAction, async (_args, { host }) => {
    const folders = await host.projectExtensions()
    // `"onboarding": false` in the user's settings: an experienced machine skips the first run.
    const off = (await readSettings(userSettingsPath(host.userHome))).onboarding === false
    return {
      firstRun: !off && !existsSync(marker(host.userHome)),
      off,
      project: await host.projectSetup(),
      adds: {
        ...(await adds(host.projectRoot)),
        extensions: folders.filter((entry) => !entry.replaces).map((entry) => entry.name),
        replaces: folders.filter((entry) => entry.replaces).map((entry) => entry.name),
      },
    }
  }),
  firstRunDone: implementAction(FirstRunDoneAction, async (_args, { host }) => {
    await writeJson(marker(host.userHome), { firstRunDone: true })
    return { firstRun: false }
  }),
  decide: implementAction(DecideAction, async (args, { host }) => {
    if (!args || typeof args !== 'object' || Array.isArray(args) || typeof args.local !== 'boolean')
      throw new Error('local must be a boolean')
    await host.setProjectDecision(args.local)
    return { project: await host.projectSetup() }
  }),
  setExtension: implementAction(SetExtensionAction, async (args, { host }) => {
    if (
      !args ||
      typeof args !== 'object' ||
      Array.isArray(args) ||
      typeof args.name !== 'string' ||
      !args.name.trim() ||
      typeof args.enabled !== 'boolean' ||
      (args.scope !== 'project' && args.scope !== 'user')
    )
      throw new Error('Expected name, enabled boolean, and scope project or user')
    await host.setEnabled({ [args.name]: args.enabled }, args.scope)
    await host.reloadExtensions()
    return { ok: true }
  }),
  adoptProjectSetup: implementAction(AdoptProjectSetupAction, async (_args, { host }) => {
    if ((await host.projectSetup()).decision !== true)
      throw new Error("Choose this project's local setup before adopting project extensions")
    const project = (await host.projectSettings()).extensions ?? {}
    if (typeof project !== 'object' || Array.isArray(project))
      throw new Error('extensions must be a JSON object')
    // Disable after enable: a name in both lists ends disabled.
    const changes: Record<string, boolean> = {}
    for (const [key, enabled] of [
      ['enable', true],
      ['disable', false],
    ] as const) {
      const listed = project[key] ?? []
      if (!Array.isArray(listed) || listed.some((name) => typeof name !== 'string'))
        throw new Error(`extensions.${key} must be an array of names`)
      for (const name of listed as string[]) changes[name] = enabled
    }
    if (!Object.keys(changes).length) return { ok: true }
    await host.setEnabled(changes, 'user')
    await host.reloadExtensions()
    return { ok: true }
  }),
  details: implementAction(DetailsAction, async (args, { host }) => {
    const name = args && typeof args === 'object' && !Array.isArray(args) ? args.name : undefined
    const folder = host.extensions().find((entry) => entry.name === name)
    if (typeof name !== 'string' || !folder)
      throw new Error(`Unknown extension ${JSON.stringify(name)}`)
    const { apis } = host.catalogue()
    const matching = (pick: (api: (typeof apis)[number]) => boolean) =>
      apis.filter(pick).map((api) => api.name)
    return {
      ...(await contractOutline(folder)),
      provides: matching((api) => api.provider === name),
      declares: matching((api) => api.owner === name && api.provider !== name),
      needs: matching((api) => api.needs.includes(name)),
      wants: matching((api) => api.wants.includes(name)),
    }
  }),
  extensions: implementAction(ExtensionsAction, async (_args, { host }) => {
    const project = await host.projectExtensions()
    return Promise.all(
      [
        ...host
          .extensions()
          .filter((entry) => !project.some((folder) => folder.name === entry.name)),
        ...project,
      ].map(async (entry) => {
        const readme = await readFile(join(entry.path, 'README.md'), 'utf8').catch(
          (error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error
            return ''
          },
        )
        const paragraph =
          readme
            .replace(/^#+ .*\n+/u, '')
            .trim()
            .split(/\n\s*\n/u)[0] ?? ''
        return {
          name: entry.name,
          source: entry.source,
          ...(entry.replaces ? { replaces: entry.replaces } : {}),
          enabled: entry.enabled,
          layer: entry.layer,
          readme: paragraph.match(/^.*?[.!?](?:\s|$)/su)?.[0].trim() ?? paragraph,
        }
      }),
    )
  }),
}

/** The first run, project trust and the Extensions panel: no tool, and nothing that starts an agent. */
export default function onboarding(_host: ExtensionHost) {
  return defineExtension({ name: 'onboarding' })
}
