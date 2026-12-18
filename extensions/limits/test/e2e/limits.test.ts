import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { AnyModel } from '@earendil-works/pi-ai'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { chromium } from 'playwright-core'
import { afterEach, expect, it, vi } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { post, prepareFauxServer, removeTemp, temp, until } from '@ultimate/test/helpers.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

it('shows a diagnostic across pages and refreshes Claude usage without losing the last reading', async () => {
  const home = await temp('ultimate-limits-')
  cleanup.push(() => removeTemp(home))
  vi.stubEnv('PI_CODING_AGENT_DIR', join(home, 'pi'))
  const userHome = join(home, 'user')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    '{"summaryModel":"anthropic/claude-opus-5-5"}',
  )
  // An Anthropic provider whose streams carry the plan-limit headers on every reply.
  const plain = fauxProvider({
    provider: 'anthropic',
    models: [{ id: 'claude-opus-5-5', reasoning: true }],
  })
  const withHeaders = (options: Record<string, unknown> | undefined) => ({
    ...options,
    onResponse: async (_response: unknown, model: unknown) => {
      const now = Math.floor(Date.now() / 1000)
      await (options?.onResponse as ((response: unknown, model: unknown) => unknown) | undefined)?.(
        {
          status: 200,
          headers: {
            'anthropic-ratelimit-unified-5h-utilization': '0.82',
            'anthropic-ratelimit-unified-5h-reset': String(now + 3600),
            'anthropic-ratelimit-unified-7d-utilization': '0.98',
            'anthropic-ratelimit-unified-7d-reset': String(now - 60),
          },
        },
        model,
      )
    },
  })
  const faux = {
    ...plain,
    provider: {
      ...plain.provider,
      streamSimple: (model: never, context: never, options: never) =>
        plain.provider.streamSimple(model, context, withHeaders(options)),
      stream: (model: never, context: never, options: never) =>
        plain.provider.stream(model, context, withHeaders(options)),
    },
  }
  const server = await prepareFauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    home: join(home, 'state'),
    faux,
  })
  cleanup.push(async () => {
    await server.vite.watcher.close()
    await server.close()
  })
  const runtime = server.host.modelRuntime
  const authStatus = runtime.getProviderAuthStatus.bind(runtime)
  const usesOAuth = runtime.isUsingOAuth.bind(runtime)
  const getAuth: typeof runtime.getAuth = runtime.getAuth.bind(runtime)
  vi.spyOn(runtime, 'getProviderAuthStatus').mockImplementation((id) =>
    id === 'anthropic' ? { configured: true } : authStatus(id),
  )
  vi.spyOn(runtime, 'isUsingOAuth').mockImplementation((id) =>
    id === 'anthropic' ? true : usesOAuth(id),
  )
  vi.spyOn(runtime, 'getAuth').mockImplementation((target: AnyModel | string, options) => {
    if (target === 'anthropic')
      return Promise.resolve({ auth: { apiKey: 'fixture' }, source: 'OAuth' })
    return typeof target === 'string' ? getAuth(target, options) : getAuth(target, options)
  })
  const usage = vi
    .fn<() => Response>()
    .mockImplementation(() => new Response(null, { status: 503 }))
  const request = globalThis.fetch
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
    input === 'https://api.anthropic.com/api/oauth/usage'
      ? Promise.resolve(usage())
      : request(input, init),
  )
  server.host.faux!.setResponses([() => fauxAssistantMessage('Usage sample received.')])
  await server.go()
  const url = server.url!
  await until(() => usage.mock.calls.length === 1)
  const browser = await chromium.launch({ executablePath: await browserBinary(), headless: true })
  cleanup.push(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errors: string[] = []
  for (const tab of [page, phone]) {
    tab.on('pageerror', (error) => errors.push(error.message))
    tab.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
  }
  const { data } = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  await page.goto(`${url}/?conversation=${data.result}`)
  const composer = page.locator(
    `#app [data-ui="composer"] textarea[data-conversation="${data.result}"]`,
  )
  await composer.waitFor()
  expect(await page.getByRole('button', { name: /^Subscription usage/ }).count()).toBe(0)
  await composer.fill('Show usage for this answer')
  await page.getByRole('button', { name: 'Send', exact: true }).click()

  const chip = page.getByRole('button', { name: 'Subscription usage: 82%' })
  await chip.waitFor()
  expect(await chip.getAttribute('data-usage-level')).toBe('warning')
  await chip.click()
  const details = page.getByRole('dialog', { name: 'Subscription usage' })
  await details.getByText('Reset passed. No new reading.').waitFor()
  expect(await details.getByText('98%', { exact: true }).count()).toBe(0)
  expect(await details.getByText('Sign in to Codex in Models.').isVisible()).toBe(true)
  await page.keyboard.press('Escape')
  await details.waitFor({ state: 'hidden' })
  expect(await chip.evaluate((node) => document.activeElement === node)).toBe(true)

  await phone.addInitScript(() => localStorage.setItem('ultimate.theme', 'light'))
  await phone.goto(url)
  const more = phone.getByRole('button', { name: 'More status' })
  await more.waitFor()
  const phoneChip = phone.getByRole('button', { name: 'Subscription usage: 82%' })
  expect(await phoneChip.count()).toBe(0)
  await more.tap()
  await phoneChip.tap()
  const phoneDetails = phone.getByRole('dialog', { name: 'Subscription usage' })
  await phoneDetails.getByText('Reset passed. No new reading.').waitFor()
  const box = await phoneDetails.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
  await phone.keyboard.press('Escape')
  await phoneDetails.waitFor({ state: 'hidden' })

  // The ready attempt failed. No request followed until an explicit refresh.
  expect(usage).toHaveBeenCalledTimes(1)
  usage.mockReturnValueOnce(Response.json({ seven_day: { utilization: 43 } }))
  await chip.click()
  const refresh = details.getByRole('button', { name: 'Refresh Claude usage' })
  await refresh.click()
  const updated = page.getByRole('button', { name: 'Subscription usage: 43%' })
  await updated.waitFor()
  await details.getByText('43%', { exact: true }).waitFor()
  expect(usage).toHaveBeenCalledTimes(2)

  const age = await details.getByRole('region', { name: 'Claude Code' }).innerText()
  const failure = page.waitForResponse((r) => r.url().endsWith('/limits/actions/refreshClaude'))
  await refresh.click()
  expect((await failure).status()).toBe(200)
  expect(await updated.isVisible()).toBe(true)
  expect(await details.getByRole('region', { name: 'Claude Code' }).innerText()).toBe(age)
  expect(usage).toHaveBeenCalledTimes(3)
  expect(errors).toEqual([])
})
