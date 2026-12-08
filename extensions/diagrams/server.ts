import { defineExtension } from '@earendil-works/pi-durable'
import type { JsonObject } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ConfigAction } from './refs.ts'
import type { DiagramsConfig } from './refs.ts'
import { configuredMermaid, DEFAULT_MERMAID } from './settings.ts'

/** A settings file changes a drawn diagram, so the extension reloads and the browser refetches its config. */
export const reloadOnSettings = true

type DiagramsHost = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice'>

const reported = new Set<string>()

/** The effective drawing: project settings over user settings, else `DEFAULT_MERMAID`. */
export async function mermaidMode(host: DiagramsHost): Promise<DiagramsConfig['mermaid']> {
  // Invalid settings JSON is reported where settings load; here it counts as unset.
  const user: JsonObject = await readSettings(userSettingsPath(host.userHome)).catch(
    (): JsonObject => ({}),
  )
  const project = await host.projectSettings()
  const projectValue = configuredMermaid(project)
  const value = projectValue !== undefined ? projectValue : configuredMermaid(user)
  if (value === undefined) return DEFAULT_MERMAID
  if (value === 'image' || value === 'text') return value
  const message = `Invalid diagrams mermaid ${JSON.stringify(value)}: expected "image" or "text"; using ${DEFAULT_MERMAID}`
  if (!reported.has(message)) {
    reported.add(message)
    host.notice(message)
  }
  return DEFAULT_MERMAID
}

export const actions = {
  /** No arguments → `{ mermaid }`, how a fenced `mermaid` block draws. */
  config: implementAction(ConfigAction, async (_args, { host }) => ({
    mermaid: await mermaidMode(host),
  })),
}

export default defineExtension({ name: 'diagrams' })
