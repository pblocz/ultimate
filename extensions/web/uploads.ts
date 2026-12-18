import { randomUUID } from 'node:crypto'
import type { InputImage } from '@ultimate/shared/channel-host.ts'

/**
 * Staged images of the admitted web channel, keyed by an unguessable reference. A reference works only through the
 * web route that created it: submit resolves its references, consumes them on success, and keeps them on failure
 * for a retry. A fresh store starts with each server open, so old uploads are gone. An upload lives ten minutes.
 */
export function createUploads(options: { now?: () => number; ttlMs?: number } = {}) {
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? 10 * 60 * 1000
  const entries = new Map<string, { data: string; mimeType: string; expiresAt: number }>()
  return {
    add(image: InputImage): string {
      const at = now()
      for (const [ref, entry] of entries) if (entry.expiresAt <= at) entries.delete(ref)
      const ref = randomUUID()
      entries.set(ref, { data: image.data, mimeType: image.mimeType, expiresAt: at + ttlMs })
      return ref
    },
    /** The `InputImage`s of `refs` in order, or the error that refuses the submit. Nothing is consumed. */
    resolve(refs: readonly string[]): { images: InputImage[] } | { error: string } {
      const at = now()
      const images: InputImage[] = []
      for (const ref of refs) {
        const entry = entries.get(ref)
        if (!entry) return { error: 'Unknown image upload' }
        if (entry.expiresAt <= at) {
          entries.delete(ref)
          return { error: 'Image upload expired' }
        }
        images.push({ data: entry.data, mimeType: entry.mimeType })
      }
      return { images }
    },
    consume(refs: readonly string[]) {
      for (const ref of refs) entries.delete(ref)
    },
  }
}
