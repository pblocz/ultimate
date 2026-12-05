import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { chromium } from 'playwright-core'
import { afterEach, expect, it, vi } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { fauxServer, post, removeTemp, temp } from '@ultimate/test/helpers.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
  vi.unstubAllEnvs()
})

it('shows an observed usage diagnostic across pages and opens the details from phone overflow', async () => {
  const home = await temp('ultimate-limits-')
  cleanup.push(() => removeTemp(home))
  vi.stubEnv('PI_CODING_AGENT_DIR', join(home, 'pi'))
  const userHome = join(home, 'user')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    '{"extensions":{"disable":["update"]},"summaryModel":"faux/faux-1"}',
  )
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    home: join(home, 'state'),
  })
  cleanup.push(() => server.close())
  server.host.faux!.setResponses([
    () => {
      const timestamp = Date.now()
      return {
        ...fauxAssistantMessage('Usage sample received.'),
        diagnostics: [
          {
            type: 'claude-code.rate-limit',
            timestamp,
            details: {
              unifiedWindows: {
                five_hour: { utilization: 0.82, resetsAt: Math.floor(timestamp / 1000) + 3600 },
                seven_day: { utilization: 0.98, resetsAt: Math.floor(timestamp / 1000) - 60 },
              },
            },
          },
        ],
      }
    },
  ])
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
  await page.goto(`${server.url}/?conversation=${data.result}`)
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
  await phone.goto(server.url)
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
  expect(errors).toEqual([])
})
