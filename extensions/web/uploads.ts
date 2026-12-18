import { randomUUID } from 'node:crypto'
import type { InputImage } from '@ultimate/shared/channel-host.ts'

/** The most base64 characters all staged uploads together may hold before the oldest are evicted. */
const maxStagedChars = 64 * 1024 * 1024

/**
 * Staged images of the admitted web channel, keyed by an unguessable reference. A reference works only through the
 * web route that created it: submit resolves its references, consumes them on success, and keeps them on failure
 * for a retry. A fresh store starts with each server open, so old uploads are gone. An upload lives ten minutes;
 * each upload expires on its own timer, and the oldest entries yield to the storage cap.
 */
export function createUploads(
  options: { now?: () => number; ttlMs?: number; maxChars?: number } = {},
) {
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? 10 * 60 * 1000
  const limit = options.maxChars ?? maxStagedChars
  const entries = new Map<
    string,
    { data: string; mimeType: string; expiresAt: number; chars: number }
  >()
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let total = 0
  function remove(ref: string) {
    const entry = entries.get(ref)
    if (!entry) return
    entries.delete(ref)
    total -= entry.chars
  }
  return {
    add(image: InputImage): string {
      const chars = image.data.length + image.mimeType.length
      for (const ref of entries.keys()) {
        if (total + chars <= limit) break
        remove(ref)
      }
      const ref = randomUUID()
      const expiresAt = now() + ttlMs
      entries.set(ref, { data: image.data, mimeType: image.mimeType, expiresAt, chars })
      total += chars
      const timer = setTimeout(
        () => {
          timers.delete(timer)
          remove(ref)
        },
        Math.max(0, expiresAt - now()),
      )
      timers.add(timer)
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
          remove(ref)
          return { error: 'Image upload expired' }
        }
        images.push({ data: entry.data, mimeType: entry.mimeType })
      }
      return { images }
    },
    consume(refs: readonly string[]) {
      for (const ref of refs) remove(ref)
    },
    close() {
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
    },
  }
}
