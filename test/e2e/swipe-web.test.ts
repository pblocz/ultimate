// On a phone a sideways swipe on the conversation opens the chats sidebar (rightwards) or the panel (leftwards), and a
// swipe towards the drawer's edge closes it. The Agent view has a left sidebar, so a rightward swipe is the sidebar's and
// never opens the Views menu. A short slow swipe, a vertical one, and one that starts on the composer or on a code block
// that scrolls sideways open nothing. Real touches through the Chrome DevTools Protocol, so the browser's own scrolling
// and touch handling take part.
import { join, resolve } from 'node:path'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { chromium } from 'playwright-core'
import type { CDPSession, Page } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '../../extensions/browser/server.ts'
import { fauxServer, post, removeTemp, temp } from '../helpers.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** A one-finger drag from `x`, `y` by `dx`, `dy` in `steps` moves, `ms` apart. */
async function swipe(
  cdp: CDPSession,
  {
    x,
    y,
    dx,
    dy = 0,
    steps = 10,
    ms = 16,
  }: { x: number; y: number; dx: number; dy?: number; steps?: number; ms?: number },
) {
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number }[],
  ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await touch('touchStart', [{ x, y }])
  for (let step = 1; step <= steps; step++) {
    await pause(ms)
    await touch('touchMove', [{ x: x + (dx * step) / steps, y: y + (dy * step) / steps }])
  }
  await touch('touchEnd', [])
  // The drawer's transition.
  await pause(400)
}

const isOpen = (page: Page, side: 'left' | 'right') =>
  page
    .locator(`#app [data-ui="drawer-${side}"]`)
    .evaluate((drawer) => !drawer.hasAttribute('inert'))

/** Whether the Views menu is open: the list of surfaces that a tap on the bottom row and a swipe open. */
const viewsOpen = async (page: Page) => (await page.locator('[role="menu"]').count()) > 0

async function centre(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** A phone-sized Chromium page on the standing conversation, with scripted replies. */
async function openPhone(setup?: (server: Awaited<ReturnType<typeof fauxServer>>) => void) {
  const home = await temp('ultimate-swipe-web-')
  cleanup.push(() => removeTemp(home))
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    projectRoot: resolve('.'),
    userHome: home,
    home: join(home, 'state'),
    port: 0,
  })
  cleanup.push(() => server.close())
  setup?.(server)
  const browser = await chromium.launch({
    executablePath: await browserBinary(),
    headless: true,
    env: { ...process.env, TMPDIR: undefined },
  })
  cleanup.push(() => browser.close())
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  const { data } = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  await page.goto(`${server.url}/?conversation=${data.result}`)
  return { page, cdp, conversation: data.result as number }
}

it('opens and closes the drawers with a sideways swipe on a phone', async () => {
  const { page, cdp, conversation } = await openPhone((server) =>
    server.host.faux!.setResponses([
      () => fauxAssistantMessage(`Here:\n\n\`\`\`text\n${'wide '.repeat(60)}\n\`\`\`\n`),
    ]),
  )
  const editor = page.locator(
    `#app [data-ui="composer"] textarea[data-conversation="${conversation}"]`,
  )
  await editor.waitFor()
  await editor.fill('Show me something wide')
  // A touch keyboard's Enter is a new line.
  await page.locator('#app [data-ui="composer"] button[aria-label="Send"]').click()
  const code = '#app [role="log"] [data-streamdown="code-block-body"]'
  await page.locator(code).waitFor()
  await page.locator(`#app [data-ui="drawer-right"]`).waitFor({ state: 'attached' })
  await editor.blur()

  // Below the transcript's rows, clear of the code block.
  const log = (await page.locator('#app [role="log"]').boundingBox())!
  const empty = { x: log.x + log.width / 2, y: log.y + log.height - 40 }

  await swipe(cdp, { ...empty, dx: 160 })
  expect(await isOpen(page, 'left')).toBe(true)
  expect(await isOpen(page, 'right')).toBe(false)
  expect(await viewsOpen(page)).toBe(false)
  await swipe(cdp, { x: 250, y: 400, dx: -160 })
  expect(await isOpen(page, 'left')).toBe(false)

  await swipe(cdp, { ...empty, dx: -160 })
  expect(await isOpen(page, 'right')).toBe(true)
  expect(await viewsOpen(page)).toBe(false)
  await swipe(cdp, { x: 150, y: 400, dx: 160 })
  expect(await isOpen(page, 'right')).toBe(false)
  expect(await viewsOpen(page)).toBe(false)

  // Short and slow: springs back.
  await swipe(cdp, { ...empty, dx: 40, steps: 8, ms: 40 })
  expect(await isOpen(page, 'left')).toBe(false)
  expect(await viewsOpen(page)).toBe(false)
  // Mostly vertical.
  await swipe(cdp, { ...empty, dx: 100, dy: -120 })
  expect(await isOpen(page, 'left')).toBe(false)
  expect(await viewsOpen(page)).toBe(false)
  // On the composer.
  await swipe(cdp, { ...(await centre(page, '#app [data-ui="composer"] textarea')), dx: 160 })
  expect(await isOpen(page, 'left')).toBe(false)
  expect(await viewsOpen(page)).toBe(false)
  // On a code block that scrolls sideways: it scrolls, and no drawer opens.
  const block = page.locator(code).first()
  expect(await block.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  await swipe(cdp, { ...(await centre(page, code)), dx: -160 })
  expect(await isOpen(page, 'right')).toBe(false)
  expect(await viewsOpen(page)).toBe(false)
  expect(await block.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)

  // On a tablet the sidebar docks: only the panel is a drawer.
  await page.setViewportSize({ width: 800, height: 1100 })
  await page.locator('#app [data-ui="drawer-left"]').waitFor({ state: 'detached' })
  const wide = (await page.locator('#app [role="log"]').boundingBox())!
  await swipe(cdp, { x: wide.x + wide.width / 2, y: wide.y + wide.height - 40, dx: -160 })
  expect(await isOpen(page, 'right')).toBe(true)
})

it('opens Views with an upward swipe from the phone bottom row and keeps taps on the row', async () => {
  const { page, cdp } = await openPhone()
  const row = page.locator('#app [data-ui="status-line"]')
  await row.waitFor()
  const box = (await row.boundingBox())!
  // A point on the empty part of the row, clear of its buttons.
  const x = box.x + box.width - 80
  const y = box.y + box.height / 2
  await swipe(cdp, { x, y, dx: 0, dy: -160, steps: 10, ms: 16 })
  const menu = page.locator('[role="menu"]')
  await menu.waitFor()
  expect(await menu.isVisible()).toBe(true)
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'detached' })

  // A tap on More status still opens its popover.
  await page.getByRole('button', { name: 'More status' }).tap()
  const popover = page.locator('[data-radix-popper-content-wrapper]')
  await popover.waitFor()
  expect(await popover.isVisible()).toBe(true)
  await page.keyboard.press('Escape')
  await popover.waitFor({ state: 'hidden' })

  // A tap on Views still opens the Views menu.
  await page.getByRole('button', { name: 'Views', exact: true }).tap()
  await menu.waitFor()
  expect(await menu.isVisible()).toBe(true)
})
