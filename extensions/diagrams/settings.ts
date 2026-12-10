/** The `diagrams.mermaid` setting, which the server reads and the browser falls back on. Browser-safe. */
import type { JsonObject } from '@earendil-works/pi-durable'
import type { DiagramsConfig } from './refs.ts'

/** Without a setting, or with a value neither `image` nor `text`, a block draws as an image. */
export const DEFAULT_MERMAID: DiagramsConfig['mermaid'] = 'image'

/** The `mermaid` value of a settings object, `diagrams.mermaid`; `undefined` when the object does not name it. */
export function configuredMermaid(settings: JsonObject): unknown {
  const diagrams = settings.diagrams
  if (!diagrams || typeof diagrams !== 'object' || Array.isArray(diagrams)) return undefined
  return diagrams.mermaid
}
