import { randomUUID } from 'node:crypto'
import type { InputImage } from '@ultimate/shared/channel-host.ts'

/** The most base64 characters all staged uploads together may hold. */
const maxStagedChars = 64 * 1024 * 1024
/** The most staged uploads one store may hold at once. */
const maxStagedEntries = 100

export type StagedUpload = { ref: string } | { error: string }

/**
 * Staged images of the admitted web channel, keyed by an unguessable reference. A reference works only through the
 * web route that created it: submit resolves its references, consumes them on success, and keeps them on failure
 * for a retry. A fresh store starts with each server open, so old uploads are gone. An upload lives ten minutes;
 * each upload expires on its own timer, and a full store refuses new uploads without dropping admitted references.
 */
export function createUploads(
  options: { now?: () => number; ttlMs?: number; maxChars?: number; maxEntries?: number } = {},
) {
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? 10 * 60 * 1000
  const limit = options.maxChars ?? maxStagedChars
  const entryLimit = options.maxEntries ?? maxStagedEntries
  const entries = new Map<
    string,
    {
      data: string
      mimeType: string
      expiresAt: number
      chars: number
      timer: ReturnType<typeof setTimeout>
    }
  >()
  let total = 0
  function remove(ref: string) {
    const entry = entries.get(ref)
    if (!entry) return
    entries.delete(ref)
    total -= entry.chars
    clearTimeout(entry.timer)
  }
  return {
    add(image: InputImage): StagedUpload {
      const chars = image.data.length + image.mimeType.length
      if (entries.size >= entryLimit || total + chars > limit)
        return { error: 'Staged image storage is full' }
      const ref = randomUUID()
      const expiresAt = now() + ttlMs
      const timer = setTimeout(() => remove(ref), Math.max(0, expiresAt - now()))
      entries.set(ref, {
        data: image.data,
        mimeType: image.mimeType,
        expiresAt,
        chars,
        timer,
      })
      total += chars
      return { ref }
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
      for (const entry of entries.values()) clearTimeout(entry.timer)
    },
  }
}
