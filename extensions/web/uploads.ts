import { randomUUID } from 'node:crypto'
import { rmSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { InputImage } from '@ultimate/shared/channel-host.ts'

/**
 * Staged images of the admitted web channel, written to files in `directory` and keyed by an unguessable reference.
 * The store keeps only references and expiry metadata in memory. A reference works only through the web route that
 * created it: submit resolves its references, consumes them on success, and keeps them on failure for a retry. A
 * fresh store clears the directory at open, so old uploads are gone. Each upload lives ten minutes on its own timer.
 */
export function createUploads(options: { directory: string; now?: () => number; ttlMs?: number }) {
  const { directory } = options
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? 10 * 60 * 1000
  const entries = new Map<
    string,
    { file: string; mimeType: string; expiresAt: number; timer: ReturnType<typeof setTimeout> }
  >()
  const ready = rm(directory, { recursive: true, force: true })
  async function remove(ref: string) {
    const entry = entries.get(ref)
    if (!entry) return
    entries.delete(ref)
    clearTimeout(entry.timer)
    await rm(entry.file, { force: true })
  }
  return {
    async add(image: InputImage): Promise<string> {
      await ready
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const ref = randomUUID()
      const file = join(directory, `${ref}.image`)
      await writeFile(file, image.data, { mode: 0o600 })
      const expiresAt = now() + ttlMs
      const timer = setTimeout(
        () => {
          const entry = entries.get(ref)!
          entries.delete(ref)
          try {
            rmSync(entry.file, { force: true })
          } catch (error) {
            console.error('Removing expired image upload failed:', error)
          }
        },
        Math.max(0, expiresAt - now()),
      )
      entries.set(ref, { file, mimeType: image.mimeType, expiresAt, timer })
      return ref
    },
    /** The `InputImage`s of `refs` in order, or the error that refuses the submit. Nothing is consumed. */
    async resolve(refs: readonly string[]): Promise<{ images: InputImage[] } | { error: string }> {
      await ready
      const at = now()
      const images: InputImage[] = []
      for (const ref of refs) {
        const entry = entries.get(ref)
        if (!entry) return { error: 'Unknown image upload' }
        if (entry.expiresAt <= at) {
          await remove(ref)
          return { error: 'Image upload expired' }
        }
        images.push({ data: await readFile(entry.file, 'utf8'), mimeType: entry.mimeType })
      }
      return { images }
    },
    async consume(refs: readonly string[]) {
      await ready
      for (const ref of refs) await remove(ref)
    },
    async close() {
      await ready
      for (const entry of entries.values()) clearTimeout(entry.timer)
      entries.clear()
      await rm(directory, { recursive: true, force: true })
    },
  }
}
