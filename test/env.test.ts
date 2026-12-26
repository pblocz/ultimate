import { chmod, mkdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { loadEnvFiles } from '../lib/env.ts'
import type { Notice } from '../shared/protocol.ts'
import { temp } from './helpers.ts'

const baseEnv = { ...process.env }

afterEach(() => {
  vi.unstubAllEnvs()
  for (const key of Object.keys(process.env)) if (!(key in baseEnv)) delete process.env[key]
  for (const [key, value] of Object.entries(baseEnv))
    if (process.env[key] !== value) process.env[key] = value
})

async function fixture() {
  const root = await realpath(await temp('ultimate-env-'))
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
  }
}

it('parses normal .env syntax in an env file', async () => {
  const f = await fixture()
  await writeFile(
    f.userEnv,
    [
      '# a comment with ENV_COMMENTED=no',
      '',
      '  ENV_LEADING_SPACES=spaces',
      '\tENV_LEADING_TAB=tab',
      'export ENV_EXPORTED=exported',
      'export   ENV_EXPORT_MULTI=multi',
      'export \tENV_EXPORT_TAB=tab-export',
      'export =export-value',
      'ENV_SPACED_KEY   = value',
      'ENV_TABBED_KEY\t\t=tab-value',
      'ENV INNER KEY   =inner',
      '=ignored',
      'NOT_AN_ASSIGNMENT',
      "ENV_SINGLE='single value'",
      'ENV_DOUBLE="double value"',
      'ENV_BACKTICK=`backtick value`',
      'ENV_QUOTED_SPACE= "quoted spaced"',
      'ENV_ESCAPED="line1\\nline2"',
      'ENV_MULTILINE=   "first line',
      'ENV_FAKE_INSIDE=ignored',
      'last line" ENV_AFTER_CLOSE=ignored',
      "ENV_MULTILINE_SINGLE=\t'alpha",
      'ENV_FAKE_INSIDE_SINGLE=ignored',
      "beta'",
      'ENV_MULTILINE_BACKTICK= \t`one',
      'ENV_FAKE_INSIDE_BACKTICK=ignored',
      'two`',
      'ENV_AFTER_MULTILINE=after',
      'ENV_DUPLICATE=first',
      'ENV_DUPLICATE=second',
      'ENV_EOF="closing at eof',
      'still closing"',
    ].join('\n'),
  )
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.ENV_LEADING_SPACES).toBe('spaces')
  expect(process.env.ENV_LEADING_TAB).toBe('tab')
  expect(process.env.ENV_EXPORTED).toBe('exported')
  expect(process.env.ENV_EXPORT_MULTI).toBe('multi')
  expect(process.env.ENV_EXPORT_TAB).toBe('tab-export')
  expect(process.env.export).toBe('export-value')
  expect(process.env.ENV_SPACED_KEY).toBe('value')
  expect(process.env.ENV_TABBED_KEY).toBe('tab-value')
  expect(process.env['ENV INNER KEY']).toBe('inner')
  expect(process.env.ENV_COMMENTED).toBeUndefined()
  expect(process.env.ENV_SINGLE).toBe('single value')
  expect(process.env.ENV_DOUBLE).toBe('double value')
  expect(process.env.ENV_BACKTICK).toBe('backtick value')
  expect(process.env.ENV_QUOTED_SPACE).toBe('quoted spaced')
  expect(process.env.ENV_ESCAPED).toBe('line1\nline2')
  expect(process.env.ENV_MULTILINE).toBe('first line\nENV_FAKE_INSIDE=ignored\nlast line')
  expect(process.env.ENV_FAKE_INSIDE).toBeUndefined()
  expect(process.env.ENV_AFTER_CLOSE).toBeUndefined()
  expect(process.env.ENV_FAKE_INSIDE_SINGLE).toBeUndefined()
  expect(process.env.ENV_FAKE_INSIDE_BACKTICK).toBeUndefined()
  expect(process.env.ENV_MULTILINE_SINGLE).toBe('alpha\nENV_FAKE_INSIDE_SINGLE=ignored\nbeta')
  expect(process.env.ENV_MULTILINE_BACKTICK).toBe('one\nENV_FAKE_INSIDE_BACKTICK=ignored\ntwo')
  expect(process.env.ENV_AFTER_MULTILINE).toBe('after')
  expect(process.env.ENV_DUPLICATE).toBe('second')
  expect(process.env.ENV_EOF).toBe('closing at eof\nstill closing')
})

it('loads an empty value at end of file without a trailing newline', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_LAST=')
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.ENV_LAST).toBe('')
})

it('keeps parsing keys after an unclosed quoted value', async () => {
  const f = await fixture()
  await writeFile(
    f.userEnv,
    'ENV_BEFORE_UNCLOSED=1\nENV_UNCLOSED="unterminated\nENV_AFTER_UNCLOSED=2\nTRAILING_TEXT',
  )
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.ENV_BEFORE_UNCLOSED).toBe('1')
  expect(process.env.ENV_UNCLOSED).toBe('"unterminated')
  expect(process.env.ENV_AFTER_UNCLOSED).toBe('2')
})

it('resolves ${NAME} from an earlier file key, then the server environment, and keeps literal forms', async () => {
  const f = await fixture()
  vi.stubEnv('Z_ENV_REF_BASE', 'server-base')
  vi.stubEnv('ENV_REF_SERVER', 'server-only')
  vi.stubEnv('ENV_REF_RAW_SERVER', '${ENV_REF_SERVER}')
  await writeFile(
    f.userEnv,
    [
      'Z_ENV_REF_BASE=file-base',
      'A_ENV_REF_FROM_FILE=${Z_ENV_REF_BASE}',
      'B_ENV_REF_FROM_SERVER=${ENV_REF_SERVER}',
      'C_ENV_REF_NOT_EXPANDED=${ENV_REF_RAW_SERVER}',
      'D_ENV_REF_DOLLAR=$Z_ENV_REF_BASE',
      'E_ENV_REF_DEFAULT=${Z_ENV_REF_BASE:-fallback}',
      'A_ENV_REF_FROM_LATER=${Z_ENV_REF_LATER_SOURCE}',
      'Z_ENV_REF_LATER_SOURCE=later',
    ].join('\n'),
  )
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  expect(process.env.A_ENV_REF_FROM_FILE).toBe('file-base')
  expect(process.env.B_ENV_REF_FROM_SERVER).toBe('server-only')
  expect(process.env.C_ENV_REF_NOT_EXPANDED).toBe('${ENV_REF_SERVER}')
  expect(process.env.D_ENV_REF_DOLLAR).toBe('$Z_ENV_REF_BASE')
  expect(process.env.E_ENV_REF_DEFAULT).toBe('${Z_ENV_REF_BASE:-fallback}')
  expect(process.env.A_ENV_REF_FROM_LATER).toBeUndefined()
  expect(process.env.Z_ENV_REF_LATER_SOURCE).toBe('later')
  expect(notices).toEqual([
    {
      level: 'error',
      message: `Cannot resolve \${Z_ENV_REF_LATER_SOURCE} for A_ENV_REF_FROM_LATER in ${f.userEnv}; skipping the entry`,
    },
  ])
})

it('resolves a self-reference from the server environment and not from the file', async () => {
  const f = await fixture()
  vi.stubEnv('ENV_SELF', 'server')
  await writeFile(f.userEnv, 'ENV_SELF=${ENV_SELF}-file\n')
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.ENV_SELF).toBe('server-file')
})

it('resolves ${NAME} from the Secrets section of the Settings page without naming the value in a notice', async () => {
  const f = await fixture()
  const secret = 'secret-panel-value-123'
  await writeFile(
    join(f.userHome, '.ultimate/secrets.json'),
    JSON.stringify({
      secrets: { ENV_PANEL_SECRET: { value: secret, updatedAt: '2026-01-01T00:00:00.000Z' } },
    }),
  )
  await chmod(join(f.userHome, '.ultimate/secrets.json'), 0o600)
  await writeFile(
    f.userEnv,
    'ENV_FROM_PANEL=${ENV_PANEL_SECRET}\nENV_NOT_IN_PANEL=${ENV_MISSING_SECRET}\n',
  )
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  expect(process.env.ENV_FROM_PANEL).toBe(secret)
  expect(JSON.stringify(notices)).not.toContain(secret)
  expect(notices).toHaveLength(1)
  expect(notices[0]).toMatchObject({ level: 'error' })
  expect(notices[0]?.message).toContain(f.userEnv)
  expect(notices[0]?.message).toContain('ENV_MISSING_SECRET')
})

it('skips an entry whose reference resolves nowhere, applies the rest, and names the file and reference', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_KEPT=kept\nENV_SKIPPED=${ENV_NO_SUCH_VALUE}\nENV_AFTER=after\n')
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  expect(process.env.ENV_KEPT).toBe('kept')
  expect(process.env.ENV_AFTER).toBe('after')
  expect(process.env.ENV_SKIPPED).toBeUndefined()
  expect(notices).toEqual([
    {
      level: 'error',
      message: `Cannot resolve \${ENV_NO_SUCH_VALUE} for ENV_SKIPPED in ${f.userEnv}; skipping the entry`,
    },
  ])
})

it('skips only entries that need the Secrets section of the Settings page when the secret store is invalid', async () => {
  const f = await fixture()
  await writeFile(join(f.userHome, '.ultimate/secrets.json'), 'not json')
  await chmod(join(f.userHome, '.ultimate/secrets.json'), 0o600)
  await writeFile(
    f.userEnv,
    [
      'ENV_STILL_APPLIED=yes',
      'ENV_NEEDS_PANEL=${ENV_PANEL_SECRET}',
      'ENV_LOWER_REF=${not_a_secret_name}',
    ].join('\n'),
  )
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  expect(process.env.ENV_STILL_APPLIED).toBe('yes')
  expect(process.env.ENV_NEEDS_PANEL).toBeUndefined()
  expect(process.env.ENV_LOWER_REF).toBeUndefined()
  expect(notices).toHaveLength(2)
  expect(notices).toEqual([
    {
      level: 'error',
      message: `Cannot resolve \${ENV_PANEL_SECRET} for ENV_NEEDS_PANEL in ${f.userEnv}: Invalid secret store; repair ~/.ultimate/secrets.json or remove it; skipping the entry`,
    },
    {
      level: 'error',
      message: `Cannot resolve \${not_a_secret_name} for ENV_LOWER_REF in ${f.userEnv}; skipping the entry`,
    },
  ])
})

it('drops blocked keys with a warning, keeps their inherited values, and allows extension-owned names', async () => {
  const f = await fixture()
  const blocked = [
    'PATH',
    'HOME',
    'SHELL',
    'USER',
    'LOGNAME',
    'PWD',
    'OLDPWD',
    'SHLVL',
    'IFS',
    'NODE_ENV',
    'ULTIMATE_HOME',
    'ULTIMATE_USER_HOME',
    'ULTIMATE_PROJECT',
    'ULTIMATE_PORT',
    'ULTIMATE_HOST',
    'ULTIMATE_SUPERVISED',
    'ULTIMATE_GENERATION',
    'ULTIMATE_PREVIOUS_BUILD',
    'ULTIMATE_INSTANCE_OWNER',
    'ULTIMATE_NO_OPEN',
    'ULTIMATE_PREPARE_TIMEOUT_MS',
    'ULTIMATE_PUBLIC_URL',
    'GIT_CONFIG_COUNT',
    'GIT_CONFIG_KEY_0',
    'GIT_CONFIG_VALUE_0',
  ]
  const inherited = new Map<string, string>()
  const nodeEnv = process.env.NODE_ENV
  for (const key of blocked) {
    if (key === 'NODE_ENV' || key === 'ULTIMATE_INSTANCE_OWNER') continue
    const value = key === 'PATH' ? '/usr/bin' : `base-${key}`
    vi.stubEnv(key, value)
    inherited.set(key, value)
  }
  const allowed = {
    ENV_ALLOWED: 'ok',
    ULTIMATE_BASH_TIMEOUT: '42',
    ULTIMATE_CLOUD_TOKEN: 'cloud-token',
    ULTIMATE_CLOUD_SNAPSHOT_KEY: 'snapshot-key',
    ULTIMATE_PREVIEW_BRANCH: 'preview-branch',
    ULTIMATE_MODEL: 'provider/model',
  }
  await writeFile(
    f.userEnv,
    [
      ...blocked.map((key) => `${key}=file-${key}`),
      ...Object.entries(allowed).map(([key, value]) => `${key}=${value}`),
      'ENV_USES_BLOCKED_REF=${HOME}',
    ].join('\n'),
  )
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  for (const [key, value] of inherited) expect(process.env[key]).toBe(value)
  expect(process.env.NODE_ENV).toBe(nodeEnv)
  expect(process.env.ULTIMATE_INSTANCE_OWNER).toBeUndefined()
  for (const [key, value] of Object.entries(allowed)) expect(process.env[key]).toBe(value)
  expect(process.env.ENV_USES_BLOCKED_REF).toBe('base-HOME')
  expect(notices).toHaveLength(blocked.length)
  for (const key of blocked) {
    expect(
      notices.some(
        (notice) =>
          notice.level === 'warning' &&
          notice.message.includes(f.userEnv) &&
          notice.message.includes(key),
      ),
    ).toBe(true)
  }
})

it('composes PATH from PATH_PREPEND, the inherited PATH and PATH_APPEND without exporting the keys', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', '/usr/bin')
  await writeFile(f.userEnv, 'PATH_PREPEND=/a::/b\nPATH_APPEND=/c\n')
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.PATH).toBe('/a:/b:/usr/bin:/c')
  expect(process.env.PATH_PREPEND).toBeUndefined()
  expect(process.env.PATH_APPEND).toBeUndefined()
})

it('composes PATH when only PATH_PREPEND is set and no PATH is inherited', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', undefined)
  await writeFile(f.userEnv, 'PATH_PREPEND=/a\n')
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.PATH).toBe('/a')
  expect(process.env.PATH_PREPEND).toBeUndefined()
})

it('composes PATH when only PATH_APPEND is set', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', '/usr/bin')
  await writeFile(f.userEnv, 'PATH_APPEND=/c\n')
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.PATH).toBe('/usr/bin:/c')
  expect(process.env.PATH_APPEND).toBeUndefined()
})

it('leaves PATH unchanged when PATH_PREPEND and PATH_APPEND have no entries', async () => {
  const f = await fixture()
  vi.stubEnv('PATH', undefined)
  await writeFile(f.userEnv, 'PATH_PREPEND=:\nPATH_APPEND=\n')
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.PATH).toBeUndefined()
  expect(process.env.PATH_PREPEND).toBeUndefined()
  expect(process.env.PATH_APPEND).toBeUndefined()
})

it('reports an unreadable env file while the other file still applies', async () => {
  const f = await fixture()
  await mkdir(f.userEnv)
  await writeFile(f.projectEnv, 'ENV_PROJECT_VALID=project\n')
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  expect(process.env.ENV_PROJECT_VALID).toBe('project')
  expect(notices).toHaveLength(1)
  expect(notices[0]).toMatchObject({ level: 'error' })
  expect(notices[0]?.message).toContain(f.userEnv)
})

it('applies valid entries without a report callback when files have notices', async () => {
  const f = await fixture()
  await mkdir(f.userEnv)
  await writeFile(
    f.projectEnv,
    'ENV_NO_REPORT_KEPT=kept\nHOME=blocked\nENV_NO_REPORT_SKIPPED=${ENV_MISSING}\n',
  )
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
  })
  expect(process.env.ENV_NO_REPORT_KEPT).toBe('kept')
  expect(process.env.ENV_NO_REPORT_SKIPPED).toBeUndefined()
})

it('does nothing in a preview server when ULTIMATE_INSTANCE_OWNER is set', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_PREVIEW_USER=user\nPATH_PREPEND=/a\n')
  await writeFile(f.projectEnv, 'ENV_PREVIEW_PROJECT=project\n')
  vi.stubEnv('ULTIMATE_INSTANCE_OWNER', '123')
  const before = { ...process.env }
  const notices: Notice[] = []
  await loadEnvFiles({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: true,
    report: (notice) => notices.push(notice),
  })
  expect({ ...process.env }).toEqual(before)
  expect(notices).toEqual([])
})
