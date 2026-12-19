import { randomUUID } from 'node:crypto'
import { rmSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { InputImage } from '@ultimate/shared/channel-host.ts'

/**
 * Staged images of the admitted web channel, written to files in a folder of their own under `root` and keyed by an
 * unguessable reference. Only references, paths, MIME types and expiry timers stay in memory. A reference works only
 * through the web routes that resolve it, submit and the action route: both consume their references on success and
 * keep them on failure for a retry. `cleanup` clears uploads left by an earlier server open; a fresh store gets its
 * own folder so overlapping facets never remove each other's files. Each upload lives ten minutes on its own timer.
 */
export function createUploads(options: {
  root: string
  cleanup?: Promise<void>
  now?: () => number
  ttlMs?: number
}) {
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? 10 * 60 * 1000
  const directory = join(options.root, randomUUID())
  const entries = new Map<
    string,
    { file: string; mimeType: string; expiresAt: number; timer: ReturnType<typeof setTimeout> }
  >()
  const orphans = new Set<string>()
  const ready = (async () => {
    await options.cleanup
    await mkdir(directory, { recursive: true, mode: 0o700 })
  })()
  void ready.catch(() => {
    // A setup failure surfaces on every operation that awaits this store and on close.
  })
  let closing = false
  let pending: Promise<void> = ready.then(
    () => undefined,
    () => undefined,
  )
  let closed: Promise<void> | undefined
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  async function deleteFile(file: string) {
    await rm(file, { force: true })
  }
  function scheduleOrphanRetry() {
    if (retryTimer !== undefined) return
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      for (const file of orphans) {
        try {
          rmSync(file, { force: true })
          orphans.delete(file)
        } catch {
          // Keep the path for the next retry; closing removes the folder.
        }
      }
      if (orphans.size > 0) scheduleOrphanRetry()
    }, 1_000)
  }
  async function flushOrphans() {
    for (const file of orphans) {
      try {
        await deleteFile(file)
        orphans.delete(file)
      } catch {
        // Keep the path for a later cleanup attempt; closing removes the folder.
      }
    }
  }
  async function remove(ref: string) {
    const entry = entries.get(ref)
    if (!entry) return
    entries.delete(ref)
    clearTimeout(entry.timer)
    try {
      await deleteFile(entry.file)
    } catch (error) {
      console.error('Removing staged image upload failed:', error)
      orphans.add(entry.file)
      scheduleOrphanRetry()
    }
  }
  function operate<T>(work: () => Promise<T>): Promise<T> {
    if (closing) return Promise.reject(new Error('Image upload store is closed'))
    const task = pending.then(async () => {
      await ready
      await flushOrphans()
      return await work()
    })
    pending = task.then(
      () => undefined,
      () => undefined,
    )
    return task
  }
  return {
    directory,
    add(image: InputImage): Promise<string> {
      return operate(async () => {
        const ref = randomUUID()
        const file = join(directory, `${ref}.image`)
        await writeFile(file, image.data, { mode: 0o600 })
        if (closing) throw new Error('Image upload store is closed')
        const expiresAt = now() + ttlMs
        const timer = setTimeout(
          () => {
            const entry = entries.get(ref)!
            entries.delete(ref)
            try {
              rmSync(entry.file, { force: true })
            } catch (error) {
              console.error('Removing expired image upload failed:', error)
              orphans.add(entry.file)
              scheduleOrphanRetry()
            }
          },
          Math.max(0, expiresAt - now()),
        )
        entries.set(ref, { file, mimeType: image.mimeType, expiresAt, timer })
        return ref
      })
    },
    /** The `InputImage`s of `refs` in order, or the error that refuses the call. Nothing is consumed. */
    resolve(refs: readonly string[]): Promise<{ images: InputImage[] } | { error: string }> {
      return operate(async () => {
        const at = now()
        const images: InputImage[] = []
        for (const ref of refs) {
          const entry = entries.get(ref)
          if (!entry) return { error: 'Unknown image upload' }
          if (entry.expiresAt <= at) {
            await remove(ref)
            return { error: 'Image upload expired' }
          }
          try {
            images.push({ data: await readFile(entry.file, 'utf8'), mimeType: entry.mimeType })
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
            await remove(ref)
            return { error: 'Image upload expired' }
          }
        }
        return { images }
      })
    },
    consume(refs: readonly string[]): Promise<void> {
      if (closing) return Promise.resolve()
      return operate(async () => {
        for (const ref of refs) await remove(ref)
      })
    },
    close(): Promise<void> {
      closed ??= (async () => {
        closing = true
        await pending
        for (const entry of entries.values()) clearTimeout(entry.timer)
        clearTimeout(retryTimer)
        retryTimer = undefined
        try {
          await ready
        } catch (error) {
          console.error('Closing image upload store failed to prepare:', error)
        }
        await rm(directory, { recursive: true, force: true })
      })()
      return closed
    },
  }
}
