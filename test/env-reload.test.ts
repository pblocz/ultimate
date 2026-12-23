import { writeFileSync } from 'node:fs'
import { chmod, mkdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { afterEach, expect, it, vi } from 'vitest'
import { ENV_RELOAD_DEBOUNCE_MS } from '../lib/env.ts'
import { prepareHarness, watchEnvFiles } from '../server/harness.ts'
import type { PreparedHost } from '../server/harness.ts'
import { createSystem } from '../server/system.ts'
import type { watchRoots } from '../server/watch-roots.ts'
import type { ExtensionInfo, Notice, SystemInfo } from '../shared/protocol.ts'
import { temp, until } from './helpers.ts'

const baseEnv = { ...process.env }
const hosts: PreparedHost[] = []
const RELOADED = 'Environment variables reloaded from the env files'

type Listener = (event: string, path: string) => void

type WatcherEvent = 'add' | 'change' | 'unlink'

class FakeWatcher {
  readonly paths: string[] = []
  readonly listeners = new Map<string, Set<Listener>>()
  add(paths: string[]) {
    this.paths.push(...paths)
  }
  on(event: string, listener: Listener) {
    let set = this.listeners.get(event)
    if (!set) this.listeners.set(event, (set = new Set()))
    set.add(listener)
  }
  off(event: string, listener: Listener) {
    this.listeners.get(event)?.delete(listener)
  }
  emit(event: WatcherEvent, path: string) {
    for (const listener of this.listeners.get(event) ?? []) listener(event, path)
    for (const listener of this.listeners.get('all') ?? []) listener(event, path)
  }
  listenerCount() {
    let count = 0
    for (const set of this.listeners.values()) count += set.size
    return count
  }
}

afterEach(async () => {
  for (const host of hosts.splice(0)) await host.envFiles.close()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  for (const key of Object.keys(process.env)) if (!(key in baseEnv)) delete process.env[key]
  for (const [key, value] of Object.entries(baseEnv))
    if (process.env[key] !== value) process.env[key] = value
})

async function fixture() {
  const root = await realpath(await temp('ultimate-env-reload-'))
  const projectRoot = join(root, 'project')
  const userHome = join(root, 'user')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  return {
    root,
    projectRoot,
    userHome,
    userEnv: join(userHome, '.ultimate/env'),
    projectEnv: join(projectRoot, '.ultimate/env'),
    secrets: join(userHome, '.ultimate/secrets.json'),
    trust: join(userHome, '.ultimate/trust.json'),
  }
}

type Fixture = Awaited<ReturnType<typeof fixture>>

async function prepare(f: Fixture, report?: (notice: Notice) => void) {
  const host = await prepareHarness({
    ultimateRoot: resolve('.'),
    projectRoot: f.projectRoot,
    userHome: f.userHome,
    home: join(f.root, 'state'),
    faux: fauxProvider(),
    ...(report ? { report } : {}),
  })
  hosts.push(host)
  return host
}

function attach(host: PreparedHost) {
  const watcher = new FakeWatcher()
  const stop = host.envFiles.watch((setup) => setup(watcher))
  return { watcher, stop }
}

function fakeTimers() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
}

async function advanceReload() {
  await vi.advanceTimersByTimeAsync(ENV_RELOAD_DEBOUNCE_MS)
}

function setTrust(f: Fixture, trusted: boolean) {
  new ProjectTrustStore(join(f.userHome, '.ultimate')).set(f.projectRoot, trusted)
}

async function writeStore(f: Fixture, secrets: Record<string, string>) {
  const store = {
    secrets: Object.fromEntries(
      Object.entries(secrets).map(([name, value]) => [
        name,
        { value, updatedAt: '2026-01-01T00:00:00.000Z' },
      ]),
    ),
  }
  await writeFile(f.secrets, JSON.stringify(store))
  await chmod(f.secrets, 0o600)
}

const errors = (notices: Notice[]) => notices.filter((notice) => notice.level === 'error')
const warnings = (notices: Notice[]) => notices.filter((notice) => notice.level === 'warning')
const infos = (notices: Notice[]) => notices.filter((notice) => notice.level === 'info')

it('reloads the user env file on a watcher event and updates process.env after the debounce', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_RELOAD=old\n')
  const host = await prepare(f)
  expect(process.env.ENV_RELOAD).toBe('old')
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.userEnv, 'ENV_RELOAD=new\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1 && process.env.ENV_RELOAD === 'new', 5000)
  expect(process.env.ENV_RELOAD).toBe('new')

  await writeFile(f.userEnv, 'ENV_RELOAD=latest\n')
  watcher.emit('change', f.userEnv)
  expect(vi.getTimerCount()).toBe(1)
  await host.envFiles.reload()
  expect(process.env.ENV_RELOAD).toBe('latest')
  expect(host.envFiles.reloads).toBe(2)
  expect(vi.getTimerCount()).toBe(0)
  await advanceReload()
  expect(host.envFiles.reloads).toBe(2)
})

it('reloads the trusted project env file over user over base and follows project trust changes', async () => {
  const f = await fixture()
  vi.stubEnv('ENV_ORDER', 'base')
  await writeFile(f.userEnv, 'ENV_ORDER=user\nENV_USER_ONLY=user\n')
  await writeFile(f.projectEnv, 'ENV_ORDER=project\nENV_PROJECT_ONLY=project\n')
  const host = await prepare(f)
  expect(process.env.ENV_ORDER).toBe('user')
  expect(process.env.ENV_USER_ONLY).toBe('user')
  expect(process.env.ENV_PROJECT_ONLY).toBeUndefined()
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.projectEnv, 'ENV_ORDER=project2\nENV_PROJECT_ONLY=project\n')
  watcher.emit('change', f.projectEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_ORDER).toBe('user')
  expect(process.env.ENV_PROJECT_ONLY).toBeUndefined()

  setTrust(f, true)
  watcher.emit('change', f.trust)
  await advanceReload()
  await until(() => host.envFiles.reloads === 2, 5000)
  expect(process.env.ENV_ORDER).toBe('project2')
  expect(process.env.ENV_PROJECT_ONLY).toBe('project')

  await writeFile(f.projectEnv, 'ENV_ORDER=project3\nENV_PROJECT_ONLY=project\n')
  watcher.emit('change', f.projectEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 3, 5000)
  expect(process.env.ENV_ORDER).toBe('project3')

  setTrust(f, false)
  watcher.emit('change', f.trust)
  await advanceReload()
  await until(() => host.envFiles.reloads === 4, 5000)
  expect(process.env.ENV_ORDER).toBe('user')
  expect(process.env.ENV_PROJECT_ONLY).toBeUndefined()
})

it('reloads the env files when a referenced secret changes', async () => {
  const f = await fixture()
  await writeStore(f, { ENV_PANEL: 'first-secret' })
  await writeFile(f.userEnv, 'ENV_FROM_SECRET=${ENV_PANEL}\nENV_STATIC=static\n')
  const host = await prepare(f)
  expect(process.env.ENV_FROM_SECRET).toBe('first-secret')
  const { watcher } = attach(host)
  fakeTimers()

  await writeStore(f, { ENV_PANEL: 'second-secret' })
  watcher.emit('change', f.secrets)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_FROM_SECRET).toBe('second-secret')
  expect(process.env.ENV_STATIC).toBe('static')
})

it('skips a row whose secret was deleted, restores or removes its old value, and applies other rows', async () => {
  const f = await fixture()
  vi.stubEnv('ENV_SECRET_BASE', 'server-base')
  await writeStore(f, { ENV_PANEL: 'panel-value' })
  await writeFile(
    f.userEnv,
    'ENV_SECRET_BASE=${ENV_PANEL}\nENV_SECRET_GONE=${ENV_PANEL}\nENV_OTHER=plain\n',
  )
  const notices: Notice[] = []
  const host = await prepare(f, (notice) => notices.push(notice))
  expect(process.env.ENV_SECRET_BASE).toBe('panel-value')
  expect(process.env.ENV_SECRET_GONE).toBe('panel-value')
  expect(process.env.ENV_OTHER).toBe('plain')
  const { watcher } = attach(host)
  fakeTimers()

  await writeStore(f, {})
  watcher.emit('change', f.secrets)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_SECRET_BASE).toBe('server-base')
  expect(process.env.ENV_SECRET_GONE).toBeUndefined()
  expect(process.env.ENV_OTHER).toBe('plain')
  const failures = errors(notices)
  expect(failures).toHaveLength(2)
  for (const notice of failures) {
    expect(notice.message).toContain(f.userEnv)
    expect(notice.message).toContain('ENV_PANEL')
  }
  expect(JSON.stringify(notices)).not.toContain('panel-value')
})

it('restores the base value or removes a key, and restores PATH, when its env file rows are removed', async () => {
  const f = await fixture()
  vi.stubEnv('ENV_REMOVE_BASE', 'server-base')
  vi.stubEnv('PATH', '/usr/bin')
  await writeFile(
    f.userEnv,
    'ENV_REMOVE_BASE=file\nENV_REMOVE_GONE=file\nPATH_PREPEND=/pre\nPATH_APPEND=/post\n',
  )
  const host = await prepare(f)
  expect(process.env.ENV_REMOVE_BASE).toBe('file')
  expect(process.env.ENV_REMOVE_GONE).toBe('file')
  expect(process.env.PATH).toBe('/pre:/usr/bin:/post')
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.userEnv, '')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_REMOVE_BASE).toBe('server-base')
  expect(process.env.ENV_REMOVE_GONE).toBeUndefined()
  expect(process.env.PATH).toBe('/usr/bin')
})

it('skips a row whose reference resolves nowhere on reload while the other rows apply', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_GOOD=before\n')
  const notices: Notice[] = []
  const host = await prepare(f, (notice) => notices.push(notice))
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.userEnv, 'ENV_GOOD=after\nENV_BAD=${ENV_NO_SUCH_REFERENCE}\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_GOOD).toBe('after')
  expect(process.env.ENV_BAD).toBeUndefined()
  expect(errors(notices)).toHaveLength(1)
  expect(errors(notices)[0]?.message).toContain(f.userEnv)
  expect(errors(notices)[0]?.message).toContain('ENV_NO_SUCH_REFERENCE')
})

it('reports an unreadable env file on reload and drops its old values while the other file applies', async () => {
  const f = await fixture()
  vi.stubEnv('ENV_PROJECT_BASE', 'server-base')
  setTrust(f, true)
  await writeFile(f.userEnv, 'ENV_USER_FILE=user\n')
  await writeFile(f.projectEnv, 'ENV_PROJECT_BASE=project\nENV_PROJECT_GONE=project\n')
  const notices: Notice[] = []
  const host = await prepare(f, (notice) => notices.push(notice))
  expect(process.env.ENV_PROJECT_BASE).toBe('project')
  expect(process.env.ENV_PROJECT_GONE).toBe('project')
  expect(process.env.ENV_USER_FILE).toBe('user')
  const { watcher } = attach(host)
  fakeTimers()

  try {
    await chmod(f.projectEnv, 0o000)
    await writeFile(f.userEnv, 'ENV_USER_FILE=user2\n')
    watcher.emit('change', f.userEnv)
    await advanceReload()
    await until(() => host.envFiles.reloads === 1, 5000)
    expect(process.env.ENV_USER_FILE).toBe('user2')
    expect(process.env.ENV_PROJECT_BASE).toBe('server-base')
    expect(process.env.ENV_PROJECT_GONE).toBeUndefined()
    expect(errors(notices)).toHaveLength(1)
    expect(errors(notices)[0]?.message).toContain(f.projectEnv)
  } finally {
    await chmod(f.projectEnv, 0o600)
  }
})

it('drops a blocked key introduced on reload with a warning and keeps its base value', async () => {
  const f = await fixture()
  vi.stubEnv('HOME', '/base/home')
  await writeFile(f.userEnv, 'ENV_ALLOWED=before\n')
  const notices: Notice[] = []
  const host = await prepare(f, (notice) => notices.push(notice))
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.userEnv, 'HOME=/file/home\nENV_ALLOWED=after\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.HOME).toBe('/base/home')
  expect(process.env.ENV_ALLOWED).toBe('after')
  expect(warnings(notices)).toHaveLength(1)
  expect(warnings(notices)[0]?.message).toContain('HOME')
  expect(warnings(notices)[0]?.message).toContain(f.userEnv)
})

it('reacts to creation, removal and atomic replacement of an env file and ignores unrelated events', async () => {
  const f = await fixture()
  const host = await prepare(f)
  const { watcher } = attach(host)
  expect(watcher.paths).toContain(f.userEnv)
  expect(watcher.paths).toContain(f.projectEnv)
  expect(watcher.paths).toContain(f.secrets)
  expect(watcher.paths).toContain(f.trust)
  fakeTimers()

  await writeFile(f.userEnv, 'ENV_FILE_STATE=created\n')
  watcher.emit('add', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_FILE_STATE).toBe('created')

  await rm(f.userEnv)
  watcher.emit('unlink', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 2, 5000)
  expect(process.env.ENV_FILE_STATE).toBeUndefined()

  const replacement = join(f.userHome, '.ultimate/env.replacement')
  await writeFile(replacement, 'ENV_FILE_STATE=replaced\n')
  await rename(replacement, f.userEnv)
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 3, 5000)
  expect(process.env.ENV_FILE_STATE).toBe('replaced')

  const unrelated = join(f.userHome, '.ultimate/unrelated')
  await writeFile(unrelated, 'ENV_FILE_STATE=unrelated\n')
  watcher.emit('change', unrelated)
  expect(vi.getTimerCount()).toBe(0)
  await advanceReload()
  expect(host.envFiles.reloads).toBe(3)
  expect(process.env.ENV_FILE_STATE).toBe('replaced')
})

it('coalesces a burst into one reload and runs one follow-up when an event arrives during a reload', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_BURST=zero\n')
  const notices: Notice[] = []
  let watcher: FakeWatcher | undefined
  let followUp = false
  const host = await prepare(f, (notice) => {
    notices.push(notice)
    if (followUp && notice.level === 'info' && notice.message === RELOADED) {
      followUp = false
      writeFileSync(f.userEnv, 'ENV_BURST=three\n')
      watcher?.emit('change', f.userEnv)
    }
  })
  watcher = attach(host).watcher
  fakeTimers()

  await writeFile(f.userEnv, 'ENV_BURST=one\n')
  watcher.emit('change', f.userEnv)
  watcher.emit('change', f.userEnv)
  watcher.emit('change', f.userEnv)
  expect(host.envFiles.reloads).toBe(0)
  expect(vi.getTimerCount()).toBe(1)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(process.env.ENV_BURST).toBe('one')
  await advanceReload()
  expect(host.envFiles.reloads).toBe(1)

  await writeFile(f.userEnv, 'ENV_BURST=two\n')
  followUp = true
  await host.envFiles.reload()
  expect(followUp).toBe(false)
  expect(host.envFiles.reloads).toBe(3)
  expect(process.env.ENV_BURST).toBe('three')
  expect(infos(notices).map((notice) => notice.message)).toEqual([RELOADED, RELOADED, RELOADED])

  await writeFile(f.userEnv, 'ENV_BURST=four\n')
  const first = host.envFiles.reload()
  const second = host.envFiles.reload()
  expect(second).toBe(first)
  await second
  expect(process.env.ENV_BURST).toBe('four')
  expect(host.envFiles.reloads).toBe(5)
})

it('reports the info notice only when effective values change', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_INFO=one\n')
  const notices: Notice[] = []
  const host = await prepare(f, (notice) => notices.push(notice))
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.userEnv, 'ENV_INFO=two\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 1, 5000)
  expect(infos(notices)).toEqual([{ level: 'info', message: RELOADED }])

  await writeFile(f.userEnv, 'ENV_INFO=two\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 2, 5000)
  await writeFile(f.userEnv, '# comment only\nENV_INFO=two\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 3, 5000)
  expect(infos(notices)).toEqual([{ level: 'info', message: RELOADED }])

  await writeFile(f.userEnv, '# comment only\nENV_INFO=two\nPATH_PREPEND=/pre\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 4, 5000)
  await writeFile(f.userEnv, '# comment only\nENV_INFO=two\nPATH_PREPEND=/pre\nENV_ADDED=added\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 5, 5000)
  await writeFile(f.userEnv, '# comment only\nENV_INFO=two\nPATH_PREPEND=/pre\nENV_OTHER=other\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 6, 5000)
  await writeFile(f.userEnv, '# comment only\nENV_INFO=two\nPATH_PREPEND=/pre\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 7, 5000)
  expect(infos(notices)).toHaveLength(5)
  expect(infos(notices).every((notice) => notice.message === RELOADED)).toBe(true)
})

it('reports the same broken row once across reloads, and again after it clears and returns', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_KEEP=one\n')
  const notices: Notice[] = []
  const host = await prepare(f, (notice) => notices.push(notice))
  const { watcher } = attach(host)
  fakeTimers()

  const broken = 'ENV_KEEP=one\nENV_BROKEN=${ENV_MISSING}\n'
  await writeFile(f.userEnv, broken)
  for (const reload of [1, 2, 3]) {
    watcher.emit('change', f.userEnv)
    await advanceReload()
    await until(() => host.envFiles.reloads === reload, 5000)
  }
  expect(errors(notices)).toHaveLength(1)

  await writeFile(f.userEnv, 'ENV_KEEP=one\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 4, 5000)
  expect(errors(notices)).toHaveLength(1)

  await writeFile(f.userEnv, broken)
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 5, 5000)
  expect(errors(notices)).toHaveLength(2)

  await writeFile(f.userEnv, 'ENV_KEEP=one\nENV_OTHER_BROKEN=${ENV_OTHER_MISSING}\n')
  watcher.emit('change', f.userEnv)
  await advanceReload()
  await until(() => host.envFiles.reloads === 6, 5000)
  expect(errors(notices)).toHaveLength(3)
  expect(errors(notices)[2]?.message).toContain('ENV_OTHER_MISSING')
})

it('attaches no env watcher and does not apply env files in a preview', async () => {
  const f = await fixture()
  vi.stubEnv('ULTIMATE_INSTANCE_OWNER', '123')
  vi.stubEnv('ENV_PREVIEW_BASE', 'base')
  await writeFile(f.userEnv, 'ENV_PREVIEW=before\n')
  const host = await prepare(f)
  const watcher = new FakeWatcher()
  let attached = false
  const stop = host.envFiles.watch((setup) => {
    attached = true
    return setup(watcher)
  })
  expect(typeof stop).toBe('function')
  stop()
  expect(attached).toBe(false)
  expect(watcher.paths).toEqual([])
  expect(watcher.listenerCount()).toBe(0)
  expect(process.env.ENV_PREVIEW).toBeUndefined()

  await writeFile(f.userEnv, 'ENV_PREVIEW=after\n')
  await host.envFiles.reload()
  expect(process.env.ENV_PREVIEW).toBeUndefined()
  expect(process.env.ENV_PREVIEW_BASE).toBe('base')
  expect(host.envFiles.changed()).toBe(false)
})

it('stops the env watcher and cancels pending reload work when the controller closes', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_CLOSE=one\n')
  const host = await prepare(f)
  const { watcher } = attach(host)
  fakeTimers()

  await writeFile(f.userEnv, 'ENV_CLOSE=two\n')
  watcher.emit('change', f.userEnv)
  expect(vi.getTimerCount()).toBe(1)
  await host.envFiles.close()
  expect(vi.getTimerCount()).toBe(0)
  expect(watcher.listenerCount()).toBe(0)

  await writeFile(f.userEnv, 'ENV_CLOSE=three\n')
  watcher.emit('change', f.userEnv)
  await vi.advanceTimersByTimeAsync(ENV_RELOAD_DEBOUNCE_MS)
  await host.envFiles.reload()
  expect(process.env.ENV_CLOSE).toBe('one')
  expect(host.envFiles.reloads).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
  let reattached = false
  const stop = host.envFiles.watch((setup) => {
    reattached = true
    return setup(watcher)
  })
  expect(typeof stop).toBe('function')
  stop()
  expect(reattached).toBe(false)
})

it('cancels an in-flight reload when the controller closes', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_CANCEL=before\n')
  let arming = false
  let closing: Promise<void> | undefined
  let host: PreparedHost | undefined
  host = await prepare(f, () => {
    if (arming) {
      arming = false
      closing = host?.envFiles.close()
    }
  })
  await writeFile(f.userEnv, 'HOME=/file/home\nENV_CANCEL=after\n')
  arming = true
  await host.envFiles.reload()
  await closing
  expect(process.env.ENV_CANCEL).toBe('before')
  expect(host.envFiles.reloads).toBe(0)
})

it('reports a difference from boot for added, changed, removed keys and PATH, and clears it on restore', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', '/usr/bin')
  const bootFile = 'ENV_BOOT_KEEP=keep\nENV_BOOT_CHANGE=original\nPATH_PREPEND=/pre\n'
  await writeFile(f.userEnv, bootFile)
  const host = await prepare(f)
  expect(process.env.PATH).toBe('/pre:/usr/bin')
  expect(host.envFiles.changed()).toBe(false)

  const restore = async (reload: number) => {
    await writeFile(f.userEnv, bootFile)
    await host.envFiles.reload()
    expect(host.envFiles.reloads).toBe(reload)
    expect(host.envFiles.changed()).toBe(false)
  }

  await writeFile(
    f.userEnv,
    'ENV_BOOT_KEEP=keep\nENV_BOOT_CHANGE=original\nPATH_PREPEND=/pre\nENV_ADDED=new\n',
  )
  await host.envFiles.reload()
  expect(process.env.ENV_ADDED).toBe('new')
  expect(host.envFiles.changed()).toBe(true)
  await restore(2)

  await writeFile(f.userEnv, 'ENV_BOOT_CHANGE=original\nPATH_PREPEND=/pre\n')
  await host.envFiles.reload()
  expect(process.env.ENV_BOOT_KEEP).toBeUndefined()
  expect(host.envFiles.changed()).toBe(true)
  await restore(4)

  await writeFile(f.userEnv, 'ENV_BOOT_KEEP=keep\nENV_BOOT_CHANGE=changed\nPATH_PREPEND=/pre\n')
  await host.envFiles.reload()
  expect(process.env.ENV_BOOT_CHANGE).toBe('changed')
  expect(host.envFiles.changed()).toBe(true)
  await restore(6)

  await writeFile(f.userEnv, 'ENV_BOOT_KEEP=keep\nENV_BOOT_CHANGE=original\nPATH_PREPEND=/other\n')
  await host.envFiles.reload()
  expect(process.env.PATH).toBe('/other:/usr/bin')
  expect(host.envFiles.changed()).toBe(true)
  await restore(8)
})

it('removes PATH when the base environment has no PATH and the env file stops composing it', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', undefined)
  await writeFile(f.userEnv, 'PATH_PREPEND=/pre\n')
  const host = await prepare(f)
  expect(process.env.PATH).toBe('/pre')
  await writeFile(f.userEnv, '')
  await host.envFiles.reload()
  expect(process.env.PATH).toBeUndefined()
  expect(host.envFiles.changed()).toBe(true)
})

it('leaves PATH untouched on reload when the env files never compose it', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', '/usr/bin')
  await writeFile(f.userEnv, 'ENV_PATH_KEEP=one\n')
  const host = await prepare(f)
  expect(process.env.PATH).toBe('/usr/bin')
  process.env.PATH = '/runtime/bin'
  await writeFile(f.userEnv, 'ENV_PATH_KEEP=two\n')
  await host.envFiles.reload()
  expect(process.env.ENV_PATH_KEEP).toBe('two')
  expect(process.env.PATH).toBe('/runtime/bin')
})

it('reloads when a notice has no report callback', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_GOOD=one\n')
  const host = await prepare(f)
  await writeFile(f.userEnv, 'ENV_GOOD=two\nHOME=/blocked\n')
  await host.envFiles.reload()
  expect(process.env.ENV_GOOD).toBe('two')
})

it('watches the project .ultimate folder when it appears and reloads its env file', async () => {
  const f = await fixture()
  const host = await prepare(f)
  const watcher = new FakeWatcher()
  const projectDir = join(f.projectRoot, '.ultimate')
  const registered: string[][] = []
  let appeared: ((root: string) => void) | undefined
  const stopRoots = vi.fn<() => void>()
  const roots: typeof watchRoots = (list, onAppear) => {
    registered.push(list)
    appeared = onAppear
    return stopRoots
  }
  await watchEnvFiles(host, (setup) => setup(watcher), roots)
  expect(registered).toEqual([[projectDir]])
  expect(watcher.listenerCount()).toBe(1)

  setTrust(f, true)
  await writeFile(f.projectEnv, 'ENV_PROJECT_APPEARED=project\n')
  await (appeared as unknown as (root: string) => Promise<void>)(projectDir)
  expect(watcher.paths).toContain(projectDir)
  expect(process.env.ENV_PROJECT_APPEARED).toBe('project')

  await host.envFiles.close()
  expect(stopRoots).toHaveBeenCalledTimes(1)
  expect(watcher.listenerCount()).toBe(0)
})

it('notifies an onChange subscriber only when a reload changes the effective layer and stops after unsubscribe', async () => {
  const f = await fixture()
  const host = await prepare(f)
  let notified = 0
  const stop = host.envFiles.onChange(() => {
    notified += 1
  })

  await host.envFiles.reload()
  expect(notified).toBe(0)

  await writeFile(f.userEnv, 'ENV_NOTIFY=${ENV_MISSING_REFERENCE}\n')
  await host.envFiles.reload()
  expect(process.env.ENV_NOTIFY).toBeUndefined()
  expect(notified).toBe(0)

  await writeFile(f.userEnv, 'ENV_NOTIFY=one\n')
  await host.envFiles.reload()
  expect(process.env.ENV_NOTIFY).toBe('one')
  expect(notified).toBe(1)

  await writeFile(f.userEnv, '# comment\nENV_NOTIFY=one\n')
  await host.envFiles.reload()
  expect(process.env.ENV_NOTIFY).toBe('one')
  expect(notified).toBe(1)

  await writeFile(f.userEnv, 'ENV_NOTIFY=two\n')
  await host.envFiles.reload()
  expect(process.env.ENV_NOTIFY).toBe('two')
  expect(notified).toBe(2)

  stop()
  await writeFile(f.userEnv, 'ENV_NOTIFY=three\n')
  await host.envFiles.reload()
  expect(process.env.ENV_NOTIFY).toBe('three')
  expect(notified).toBe(2)
})

it('publishes process.envChanged when the env controller changes and stops refreshing after the system closes', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_FEED=one\n')
  const host = await prepare(f)
  let unsubscribed = 0
  const subscribe = host.envFiles.onChange.bind(host.envFiles)
  host.envFiles.onChange = (listener) => {
    const stop = subscribe(listener)
    return () => {
      unsubscribed += 1
      stop()
    }
  }
  const emitted: SystemInfo[] = []
  const registry = Object.assign(() => [] as ExtensionInfo[], { diagnostics: async () => [] })
  const system = await createSystem(
    host,
    () => () => {},
    () => undefined,
    registry,
    (info) => emitted.push(info),
  )
  try {
    expect(system.current().process.envChanged).toBe(false)
    expect(emitted.at(-1)?.process.envChanged).toBe(false)

    await writeFile(f.userEnv, 'ENV_FEED=two\n')
    await host.envFiles.reload()
    await until(() => system.current().process.envChanged, 5000)
    expect(emitted.at(-1)?.process.envChanged).toBe(true)

    await writeFile(f.userEnv, 'ENV_FEED=one\n')
    await host.envFiles.reload()
    await until(() => !system.current().process.envChanged, 5000)
    expect(emitted.at(-1)?.process.envChanged).toBe(false)

    await system.close()
    expect(unsubscribed).toBe(1)
    const count = emitted.length
    await writeFile(f.userEnv, 'ENV_FEED=three\n')
    await host.envFiles.reload()
    expect(emitted).toHaveLength(count)
    expect(system.current().process.envChanged).toBe(false)
  } finally {
    await system.close()
  }
})
