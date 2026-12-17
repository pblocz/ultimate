import { defineExtension } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { readLayeredSetting } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ConfigAction } from './refs.ts'
import type { DiagramsConfig } from './refs.ts'
import { configuredMermaid, DEFAULT_MERMAID } from './settings.ts'

/** A settings file changes a drawn diagram, so the extension reloads and the browser refetches its config. */
export const reloadOnSettings = true

type DiagramsHost = Pick<ExtensionHost, 'userHome' | 'projectSettings' | 'notice' | 'resource'>

/** The effective drawing: project settings over user settings, else `DEFAULT_MERMAID`. */
export async function mermaidMode(host: DiagramsHost): Promise<DiagramsConfig['mermaid']> {
  const setting = await readLayeredSetting<DiagramsConfig['mermaid']>(host, 'diagrams.mermaid', {
    read: configuredMermaid,
    parse: (raw) =>
      raw === 'image' || raw === 'text'
        ? { ok: true, value: raw }
        : { ok: false, reason: 'expected "image" or "text"' },
  })
  return setting.value ?? DEFAULT_MERMAID
}

export const actions = {
  /** No arguments → `{ mermaid }`, how a fenced `mermaid` block draws. */
  config: implementAction(ConfigAction, async (_args, { host }) => ({
    mermaid: await mermaidMode(host),
  })),
}

export default defineExtension({ name: 'diagrams' })
