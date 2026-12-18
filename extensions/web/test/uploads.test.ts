import { existsSync } from 'node:fs'
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { createUploads } from '../uploads.ts'

const directories: string[] = []
afterEach(async () => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  for (const directory of directories.splice(0))
    await rm(directory, { recursive: true, force: true })
})

const image = (data: string, mimeType = 'image/png') => ({ data, mimeType })

async function root(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'ultimate-uploads-'))
  directories.push(directory)
  return directory
}

async function store(
  options: { root?: string; cleanup?: Promise<void>; now?: () => number; ttlMs?: number } = {},
): Promise<{ uploads: ReturnType<typeof createUploads>; root: string }> {
  const base = options.root ?? (await root())
  return { uploads: createUploads({ root: base, ...options }), root: base }
}

it('stores staged images in files, resolves them in order, and consumes the files', async () => {
  const { uploads } = await store()
  const one = await uploads.add(image('aGVsbG8='))
  const two = await uploads.add(image('d29ybGQ='))
  expect(await readFile(join(uploads.directory, `${one}.image`), 'utf8')).toBe('aGVsbG8=')
  expect((await stat(join(uploads.directory, `${one}.image`))).mode & 0o777).toBe(0o600)
  expect(await uploads.resolve([two, one])).toEqual({
    images: [image('d29ybGQ='), image('aGVsbG8=')],
  })
  expect(await uploads.resolve([one])).toEqual({ images: [image('aGVsbG8=')] })
  await uploads.consume([one, two, 'missing'])
  expect(await readdir(uploads.directory)).toEqual([])
  expect(await uploads.resolve([one])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('logs a setup failure when closing', async () => {
  const base = await root()
  const uploads = createUploads({
    root: base,
    cleanup: Promise.reject(new Error('cleanup failed')),
  })
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  await uploads.close()
  expect(logged).toHaveBeenCalledWith(
    'Closing image upload store failed to prepare:',
    expect.anything(),
  )
})

it('reports expiry when a staged file is gone before resolution reads it', async () => {
  const { uploads } = await store()
  const ref = await uploads.add(image('YQ=='))
  await rm(join(uploads.directory, `${ref}.image`))
  expect(await uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('retries an orphaned file on a timer while the store is idle', async () => {
  vi.useFakeTimers()
  const { uploads } = await store()
  const first = await uploads.add(image('YQ=='))
  const second = await uploads.add(image('Yg=='))
  const firstFile = join(uploads.directory, `${first}.image`)
  const secondFile = join(uploads.directory, `${second}.image`)
  await chmod(uploads.directory, 0o500)
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  await uploads.consume([first])
  await uploads.consume([second])
  expect(existsSync(firstFile)).toBe(true)
  expect(vi.getTimerCount()).toBe(1)
  // Still failing: the timer retries again later.
  vi.advanceTimersByTime(1_000)
  expect(existsSync(firstFile)).toBe(true)
  expect(vi.getTimerCount()).toBe(1)
  await chmod(uploads.directory, 0o700)
  vi.advanceTimersByTime(1_000)
  expect(existsSync(firstFile)).toBe(false)
  expect(existsSync(secondFile)).toBe(false)
  expect(logged).toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
  await uploads.close()
})

it('forgets an orphan whose file is already gone when its retry fires', async () => {
  vi.useFakeTimers()
  const { uploads } = await store()
  const ref = await uploads.add(image('YQ=='))
  const file = join(uploads.directory, `${ref}.image`)
  await chmod(uploads.directory, 0o500)
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  await uploads.consume([ref])
  expect(vi.getTimerCount()).toBe(1)
  await chmod(uploads.directory, 0o700)
  await rm(file)
  vi.advanceTimersByTime(1_000)
  expect(vi.getTimerCount()).toBe(0)
  expect(logged).toHaveBeenCalledTimes(1)
  await uploads.close()
})

it('preserves a reference and reports a permission read error', async () => {
  const { uploads } = await store()
  const ref = await uploads.add(image('YQ=='))
  const file = join(uploads.directory, `${ref}.image`)
  await chmod(file, 0o000)
  await expect(uploads.resolve([ref])).rejects.toMatchObject({ code: 'EACCES' })
  await chmod(file, 0o600)
  expect(await uploads.resolve([ref])).toEqual({ images: [image('YQ==')] })
  await uploads.close()
})

it('retries a failed file deletion on a later operation', async () => {
  const { uploads } = await store()
  const ref = await uploads.add(image('YQ=='))
  const file = join(uploads.directory, `${ref}.image`)
  await chmod(uploads.directory, 0o500)
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  await uploads.consume([ref])
  expect(existsSync(file)).toBe(true)
  expect(logged).toHaveBeenCalledWith('Removing staged image upload failed:', expect.anything())
  await chmod(uploads.directory, 0o700)
  const other = await uploads.add(image('Yg=='))
  expect(existsSync(file)).toBe(false)
  expect(existsSync(join(uploads.directory, `${other}.image`))).toBe(true)
  // Once deleted, the path is forgotten: a new file there is left alone.
  await writeFile(file, 'new')
  await uploads.resolve([])
  expect(existsSync(file)).toBe(true)
  await uploads.close()
})

it('opens when its root folder does not exist yet', async () => {
  const base = join(await root(), 'new-root')
  const uploads = createUploads({ root: base })
  const ref = await uploads.add(image('YQ=='))
  expect(await uploads.resolve([ref])).toEqual({ images: [image('YQ==')] })
  await uploads.close()
})

it('clears old staged files when its cleanup runs at open', async () => {
  const base = await root()
  await writeFile(join(base, 'old.image'), 'old')
  const uploads = createUploads({
    root: base,
    cleanup: rm(base, { recursive: true, force: true }),
  })
  const ref = await uploads.add(image('YQ=='))
  expect(existsSync(join(base, 'old.image'))).toBe(false)
  expect(await readdir(uploads.directory)).toEqual([`${ref}.image`])
  await uploads.close()
})

it('gives overlapping stores separate folders that close without touching each other', async () => {
  const base = await root()
  const first = createUploads({ root: base })
  const second = createUploads({ root: base })
  const firstRef = await first.add(image('YQ=='))
  const secondRef = await second.add(image('Yg=='))
  expect(first.directory).not.toBe(second.directory)
  expect(await first.resolve([firstRef])).toEqual({ images: [image('YQ==')] })
  await first.close()
  expect(existsSync(first.directory)).toBe(false)
  expect(await second.resolve([secondRef])).toEqual({ images: [image('Yg==')] })
  await second.close()
  expect(existsSync(second.directory)).toBe(false)
  expect(await readdir(base)).toEqual([])
})

it('waits for an active upload, refuses new work, and leaves no files after closing', async () => {
  const base = await root()
  const uploads = createUploads({ root: base })
  const adding = uploads.add(image('YQ=='))
  const closing = uploads.close()
  await expect(adding).rejects.toThrow('Image upload store is closed')
  await closing
  expect(existsSync(uploads.directory)).toBe(false)
  await expect(uploads.add(image('YQ=='))).rejects.toThrow('Image upload store is closed')
  await expect(uploads.resolve(['unknown'])).rejects.toThrow('Image upload store is closed')
  await expect(uploads.consume(['unknown'])).resolves.toBeUndefined()
})

it('refuses a reference at expiry, removes its file, and reports it unknown afterwards', async () => {
  let now = 1_000
  const { uploads } = await store({ now: () => now })
  const ref = await uploads.add(image('aGVsbG8='))
  now += 10 * 60 * 1000
  expect(await uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
  expect(await readdir(uploads.directory)).toEqual([])
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('prunes expired uploads and their files on their timers without a request', async () => {
  vi.useFakeTimers()
  const { uploads } = await store({ ttlMs: 1_000 })
  const first = await uploads.add(image('YQ=='))
  vi.advanceTimersByTime(500)
  const second = await uploads.add(image('Yg=='))
  vi.advanceTimersByTime(500)
  expect(await readdir(uploads.directory)).toEqual([`${second}.image`])
  expect(await uploads.resolve([first])).toEqual({ error: 'Unknown image upload' })
  expect(await uploads.resolve([second])).toEqual({ images: [image('Yg==')] })
  vi.advanceTimersByTime(500)
  expect(await readdir(uploads.directory)).toEqual([])
  expect(await uploads.resolve([second])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('keeps an upload for ten minutes by default and expires it then', async () => {
  vi.useFakeTimers()
  const { uploads } = await store()
  const ref = await uploads.add(image('YQ=='))
  vi.advanceTimersByTime(10 * 60 * 1000 - 1)
  expect(await readdir(uploads.directory)).toEqual([`${ref}.image`])
  expect(await uploads.resolve([ref])).toEqual({ images: [image('YQ==')] })
  vi.advanceTimersByTime(1)
  expect(await readdir(uploads.directory)).toEqual([])
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('stops its expiry timers and removes the folder on close, and closes once', async () => {
  vi.useFakeTimers()
  const { uploads } = await store({ ttlMs: 1_000 })
  const ref = await uploads.add(image('YQ=='))
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  const closing = uploads.close()
  expect(uploads.close()).toBe(closing)
  await closing
  expect(clear).toHaveBeenCalledTimes(2)
  expect(existsSync(uploads.directory)).toBe(false)
  vi.advanceTimersByTime(1_000)
  await expect(uploads.resolve([ref])).rejects.toThrow('Image upload store is closed')
})

it('clears an entry timer when it is consumed', async () => {
  vi.useFakeTimers()
  const { uploads } = await store({ ttlMs: 1_000 })
  const ref = await uploads.add(image('YQ=='))
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  await uploads.consume([ref])
  expect(clear).toHaveBeenCalledTimes(1)
  await uploads.close()
})

it('tolerates a missing file and logs a failed delete', async () => {
  const { uploads } = await store()
  const gone = await uploads.add(image('YQ=='))
  await rm(join(uploads.directory, `${gone}.image`))
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  await uploads.consume([gone])
  expect(logged).not.toHaveBeenCalled()
  await uploads.close()

  const failing = await store()
  const blocked = await failing.uploads.add(image('Yg=='))
  await rm(join(failing.uploads.directory, `${blocked}.image`))
  await mkdir(join(failing.uploads.directory, `${blocked}.image`))
  await failing.uploads.consume([blocked])
  expect(logged).toHaveBeenCalledWith('Removing staged image upload failed:', expect.anything())
  expect(await failing.uploads.resolve([blocked])).toEqual({ error: 'Unknown image upload' })
  await failing.uploads.close()
})

it('tolerates a missing file and logs a failed delete when its timer fires', async () => {
  vi.useFakeTimers()
  const missing = await store({ ttlMs: 1_000 })
  const gone = await missing.uploads.add(image('YQ=='))
  await rm(join(missing.uploads.directory, `${gone}.image`))
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.advanceTimersByTime(1_000)
  expect(logged).not.toHaveBeenCalled()
  await missing.uploads.close()

  const failing = await store({ ttlMs: 1_000 })
  const blocked = await failing.uploads.add(image('Yg=='))
  await rm(join(failing.uploads.directory, `${blocked}.image`))
  await mkdir(join(failing.uploads.directory, `${blocked}.image`))
  vi.advanceTimersByTime(1_000)
  expect(logged).toHaveBeenCalledWith('Removing expired image upload failed:', expect.anything())
  const blockedFile = join(failing.uploads.directory, `${blocked}.image`)
  await rm(blockedFile, { recursive: true })
  await writeFile(blockedFile, 'stale')
  vi.advanceTimersByTime(1_000)
  expect(existsSync(blockedFile)).toBe(false)
  expect(await failing.uploads.resolve([blocked])).toEqual({
    error: 'Unknown image upload',
  })
  await failing.uploads.close()
})
