import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { createUploads } from '../uploads.ts'

const directories: string[] = []
afterEach(async () => {
  for (const directory of directories.splice(0))
    await rm(directory, { recursive: true, force: true })
  vi.useRealTimers()
})

const image = (data: string, mimeType = 'image/png') => ({ data, mimeType })

async function store(
  options: { now?: () => number; ttlMs?: number } = {},
): Promise<{ uploads: ReturnType<typeof createUploads>; directory: string }> {
  const directory = await mkdtemp(join(tmpdir(), 'ultimate-uploads-'))
  directories.push(directory)
  return { uploads: createUploads({ directory, ...options }), directory }
}

it('stores staged images in files, resolves them in order, and consumes the files', async () => {
  const { uploads, directory } = await store()
  const one = await uploads.add(image('aGVsbG8='))
  const two = await uploads.add(image('d29ybGQ='))
  expect(await readFile(join(directory, `${one}.image`), 'utf8')).toBe('aGVsbG8=')
  expect((await stat(join(directory, `${one}.image`))).mode & 0o777).toBe(0o600)
  expect(await uploads.resolve([two, one])).toEqual({
    images: [image('d29ybGQ='), image('aGVsbG8=')],
  })
  expect(await uploads.resolve([one])).toEqual({ images: [image('aGVsbG8=')] })
  await uploads.consume([one, two, 'missing'])
  expect(await readdir(directory)).toEqual([])
  expect(await uploads.resolve([one])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('opens when its folder does not exist yet', async () => {
  const { uploads, directory } = await store()
  await uploads.close()
  const reopened = createUploads({ directory })
  const ref = await reopened.add(image('YQ=='))
  expect(await reopened.resolve([ref])).toEqual({ images: [image('YQ==')] })
  await reopened.close()
})

it('clears old staged files when a store opens', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ultimate-uploads-'))
  directories.push(directory)
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, 'old.image'), 'old')
  const uploads = createUploads({ directory })
  const ref = await uploads.add(image('YQ=='))
  expect(await readdir(directory)).toEqual([`${ref}.image`])
  await uploads.close()
})

it('refuses a reference at expiry, removes its file, and reports it unknown afterwards', async () => {
  let now = 1_000
  const { uploads, directory } = await store({ now: () => now })
  const ref = await uploads.add(image('aGVsbG8='))
  now += 10 * 60 * 1000
  expect(await uploads.resolve([ref])).toEqual({ error: 'Image upload expired' })
  expect(await readdir(directory)).toEqual([])
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('prunes expired uploads and their files on their timers without a request', async () => {
  vi.useFakeTimers()
  const { uploads, directory } = await store({ ttlMs: 1_000 })
  const first = await uploads.add(image('YQ=='))
  vi.advanceTimersByTime(500)
  const second = await uploads.add(image('Yg=='))
  vi.advanceTimersByTime(500)
  expect(await readdir(directory)).toEqual([`${second}.image`])
  expect(await uploads.resolve([first])).toEqual({ error: 'Unknown image upload' })
  expect(await uploads.resolve([second])).toEqual({ images: [image('Yg==')] })
  vi.advanceTimersByTime(500)
  expect(await readdir(directory)).toEqual([])
  expect(await uploads.resolve([second])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('keeps an upload for ten minutes by default and expires it then', async () => {
  vi.useFakeTimers()
  const { uploads, directory } = await store()
  const ref = await uploads.add(image('YQ=='))
  vi.advanceTimersByTime(10 * 60 * 1000 - 1)
  expect(await readdir(directory)).toEqual([`${ref}.image`])
  expect(await uploads.resolve([ref])).toEqual({ images: [image('YQ==')] })
  vi.advanceTimersByTime(1)
  expect(await readdir(directory)).toEqual([])
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('stops its expiry timers and removes the folder on close', async () => {
  vi.useFakeTimers()
  const { uploads, directory } = await store({ ttlMs: 1_000 })
  const ref = await uploads.add(image('YQ=='))
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  await uploads.close()
  expect(clear).toHaveBeenCalledTimes(1)
  clear.mockRestore()
  expect(existsSync(directory)).toBe(false)
  vi.advanceTimersByTime(1_000)
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  // A second close finds the removed folder gone and finishes without an error.
  await uploads.close()
  expect(existsSync(directory)).toBe(false)
})

it('clears an entry timer when it is consumed', async () => {
  vi.useFakeTimers()
  const { uploads } = await store({ ttlMs: 1_000 })
  const ref = await uploads.add(image('YQ=='))
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  await uploads.consume([ref])
  expect(clear).toHaveBeenCalledTimes(1)
  clear.mockRestore()
  await uploads.close()
})

it('removes a missing staged file without an error', async () => {
  const { uploads, directory } = await store()
  const ref = await uploads.add(image('YQ=='))
  await rm(join(directory, `${ref}.image`))
  await uploads.consume([ref])
  expect(await uploads.resolve([ref])).toEqual({ error: 'Unknown image upload' })
  await uploads.close()
})

it('tolerates a missing file and logs a failed delete when its timer fires', async () => {
  vi.useFakeTimers()
  const missing = await store({ ttlMs: 1_000 })
  const gone = await missing.uploads.add(image('YQ=='))
  await rm(join(missing.directory, `${gone}.image`))
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.advanceTimersByTime(1_000)
  expect(logged).not.toHaveBeenCalled()
  await missing.uploads.close()

  const failing = await store({ ttlMs: 1_000 })
  const blocked = await failing.uploads.add(image('YQ=='))
  await rm(join(failing.directory, `${blocked}.image`))
  await mkdir(join(failing.directory, `${blocked}.image`))
  vi.advanceTimersByTime(1_000)
  expect(logged).toHaveBeenCalledWith('Removing expired image upload failed:', expect.anything())
  expect(await failing.uploads.resolve([blocked])).toEqual({
    error: 'Unknown image upload',
  })
  logged.mockRestore()
  await failing.uploads.close()
})
