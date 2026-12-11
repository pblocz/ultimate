/** Diagrams configuration in the browser: how a fenced `mermaid` block draws. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** How a fenced `mermaid` block draws: as an image from `mermaid`, or as Unicode art from `lovely-mermaid`. */
export type DiagramsConfig = { mermaid: 'image' | 'text' }

/** No arguments → `{ mermaid }`, the drawing of a fenced `mermaid` block. */
export const ConfigAction = actionRef<null, DiagramsConfig>('diagrams', 'config')
