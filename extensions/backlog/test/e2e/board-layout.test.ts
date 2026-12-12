// fast-test-reason: the board layout is measured in a real browser at two widths, which is the only way to see a folded column, the sticky tab row and the state the surface keeps.
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { chromium } from 'playwright-core'
import type { CDPSession, Locator, Page } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { prepareFauxServer, post, removeTemp, temp } from '@ultimate/test/helpers.ts'

const run = promisify(execFile)
const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

/** A picture of a step, for a person to look at: `BACKLOG_SHOTS=<dir> pnpm test:e2e extensions/backlog`. */
async function shoot(page: Page, name: string) {
  const dir = process.env.BACKLOG_SHOTS
  if (!dir) return
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: join(dir, `${name}.png`) })
}

/** The statuses the ledger holds, in the order the board shows them: the ones the branch workflow names. */
const statuses = ['To refine', 'To implement', 'In progress', 'Done']
/**
 * The tasks the board starts with: enough in one status to hold cards back, and some in every other status. The first
 * task of each status is high, so a card shows its priority beside the branch control.
 */
const seeds: [string, string, string?][] = [
  ['Board seed one', 'To refine', 'high'],
  ['Board seed two', 'To refine'],
  ['Board seed three', 'To refine'],
  ['Board seed four', 'To refine'],
  ['Board seed five', 'To refine'],
  ['Board seed six', 'To refine'],
  ['Board seed seven', 'To refine'],
  ['Board seed eight', 'To refine'],
  ['Board seed nine', 'To implement', 'high'],
  ['Board seed ten', 'In progress', 'high'],
  ['Board seed eleven', 'Done', 'high'],
  ['Board seed twelve', 'Done'],
  ['Board seed thirteen', 'Done'],
]

const columnOf = (page: Page, status: string) => page.locator(`section[data-status="${status}"]`)
const tabOf = (page: Page, status: string) => page.locator(`button[role="tab"][data-status="${status}"]`)
const tabRow = (page: Page) => page.locator('[role="tablist"][aria-label="Status"]')
const chosenTab = (page: Page) =>
  page.locator('button[role="tab"][aria-selected="true"]').getAttribute('data-status')
const widthOf = async (locator: Locator) => (await locator.boundingBox())?.width ?? 0
/** The Views button in the bottom row: the only way to switch views on a phone, which has no title bar. */
const viewsButton = (page: Page) => page.getByRole('button', { name: 'Views', exact: true })
/** The menu the Views button and a rightward swipe open, and a view in it by its surface. */
const viewsMenu = (page: Page) => page.locator('[role="menu"]')
const viewsItem = (page: Page, id: string) => page.locator(`[role="menu"] [data-surface="${id}"]`)

/** Show a surface: the tab of a wide window, the Views menu of a phone. */
async function showSurface(page: Page, id: string) {
  const tabs = page.locator('[data-ui="surface-tabs"]')
  if (await tabs.isVisible()) {
    await tabs.locator(`[data-surface="${id}"]`).click()
    return
  }
  await viewsButton(page).click()
  await viewsItem(page, id).click()
  await viewsMenu(page).waitFor({ state: 'detached' })
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** A one-finger drag from `x`, `y` by `dx`, `dy` in `steps` moves, `ms` apart, as a phone sends them. */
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
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await touch('touchStart', [{ x, y }])
  for (let step = 1; step <= steps; step++) {
    await pause(ms)
    await touch('touchMove', [{ x: x + (dx * step) / steps, y: y + (dy * step) / steps }])
  }
  await touch('touchEnd', [])
}

/** The centre of the first element that matches `selector`. */
async function boxOf(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** A project with a committed ledger of the seed tasks, the host on it, and a page with error capture, not yet open. */
async function projectHost(viewport: { width: number; height: number }) {
  const home = await temp('ultimate-backlog-layout-')
  cleanup.push(() => removeTemp(home))
  const userHome = join(home, 'user')
  const projectRoot = join(home, 'project')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    '{"extensions":{"disable":["update"]},"summaryModel":"faux/faux-1"}',
  )
  const cli = (...args: string[]) => run('backlog', args, { cwd: projectRoot })
  await run('git', ['init', '-q'], { cwd: projectRoot })
  await run('git', ['config', 'user.name', 'Test'], { cwd: projectRoot })
  await run('git', ['config', 'user.email', 'test@example.com'], { cwd: projectRoot })
  await cli(
    'init',
    'Test',
    '--defaults',
    '--integration-mode',
    'none',
    '--auto-open-browser',
    'false',
    '--check-branches',
    'false',
  )
  // A ledger whose statuses are the ones the branch workflow names, as a project that starts branches has them.
  const config = join(projectRoot, 'backlog/config.yml')
  await writeFile(
    config,
    (await readFile(config, 'utf8'))
      .replace(/^statuses: .*$/m, `statuses: ${JSON.stringify(statuses)}`)
      .replace(/^default_status: .*$/m, `default_status: "To refine"`)
      .replace(/^labels: .*$/m, 'labels: []\npriorities: [high, medium, low]'),
  )
  await cli('milestone', 'add', 'Release 1')
  for (const [title, status, priority] of seeds)
    await cli(
      'task',
      'create',
      title,
      '-s',
      status,
      '-l',
      'board',
      '-m',
      'Release 1',
      ...(priority ? ['--priority', priority] : []),
    )
  // A write commits only what it changed, so the ledger starts committed, as a real project's does.
  await run('git', ['add', '-A'], { cwd: projectRoot })
  await run('git', ['commit', '--quiet', '-m', 'Ledger'], { cwd: projectRoot })

  const server = await prepareFauxServer({
    ultimateRoot: resolve('.'),
    userHome,
    home: join(home, 'state'),
    projectRoot,
  })
  cleanup.push(async () => {
    await server.vite.watcher.close()
    await server.close()
  })
  await server.go()
  const browser = await chromium.launch({
    executablePath: await browserBinary(),
    headless: true,
    env: { ...process.env, TMPDIR: undefined },
  })
  cleanup.push(() => browser.close())
  const page = await browser.newPage({
    viewport,
    // A phone is a touch device: the shell picks the phone layout by width, and the gestures need the touches.
    ...(viewport.width < 768 ? { hasTouch: true, isMobile: true } : {}),
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return { errors, page, server }
}

/** The page on `url`, once the shell holds a surface: the title bar beyond a phone, the Views row on it. */
async function open(page: Page, url: string) {
  await page.goto(url)
  await page.locator('#app [data-ui="surface-content"]').waitFor({ state: 'attached' })
}

/** The Backlog surface on the seed ledger, opened at `viewport`. */
async function openBoard(viewport: { width: number; height: number }) {
  const { page, ...rest } = await projectHost(viewport)
  await open(page, rest.server.url!)
  await showSurface(page, 'backlog')
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  await page.getByText('Board seed one').waitFor()
  return { page, ...rest }
}

it('folds a column to a strip at the wide layout and keeps the fold, while the filter lives for the visit', async () => {
  const { errors, page } = await openBoard({ width: 1280, height: 900 })
  await shoot(page, 'board-desktop')

  // A column shows six cards and offers the rest, and its header counts every matching task.
  const refine = columnOf(page, 'To refine')
  await expect.poll(() => refine.locator('[data-open-task]').count()).toBe(6)
  await expect.poll(() => refine.getAttribute('data-count')).toBe('8')
  await page.getByRole('button', { name: 'show 2 more' }).click()
  await expect.poll(() => refine.locator('[data-open-task]').count()).toBe(8)

  // A fold takes the column to a 34 px strip with its name and count, and the other columns take the free width.
  const before = await widthOf(refine)
  const done = columnOf(page, 'Done')
  await page.getByRole('button', { name: 'Fold Done' }).click()
  await expect.poll(async () => Math.round(await widthOf(done))).toBe(34)
  const strip = done.getByRole('button', { name: 'Unfold Done' })
  await strip.waitFor()
  expect(await strip.innerText()).toContain('Done')
  await expect.poll(() => done.getAttribute('data-count')).toBe('3')
  expect(await widthOf(refine)).toBeGreaterThan(before + 40)
  await shoot(page, 'board-desktop-folded')

  // The fold stays after the surface closes and opens again, and unfolds again when asked.
  await showSurface(page, 'agent')
  await showSurface(page, 'backlog')
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  await expect.poll(async () => Math.round(await widthOf(columnOf(page, 'Done')))).toBe(34)
  await columnOf(page, 'Done').getByRole('button', { name: 'Unfold Done' }).click()
  await expect.poll(async () => (await widthOf(columnOf(page, 'Done'))) > 100).toBe(true)

  // A return from the task details keeps the filter; a fresh visit of the surface starts without one.
  await page.getByLabel('Filter tasks').fill('seed nine')
  await expect.poll(() => page.getByText('1 of 13 tasks').count()).toBe(1)
  await page.locator('[data-open-task]').first().click()
  await page.getByRole('button', { name: 'Back to board' }).click()
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  expect(await page.getByLabel('Filter tasks').inputValue()).toBe('seed nine')
  await showSurface(page, 'agent')
  await showSurface(page, 'backlog')
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  expect(await page.getByLabel('Filter tasks').inputValue()).toBe('')
  expect(errors).toEqual([])
})

it('shows one status at a time on a phone, with tabs that count and a tab row that stays at the top', async () => {
  const { errors, page } = await openBoard({ width: 390, height: 844 })

  // One column, a row of status tabs that counts what each holds, and the first status chosen.
  await expect.poll(() => page.locator('button[role="tab"]').count()).toBe(4)
  await expect.poll(() => tabOf(page, 'To refine').getAttribute('data-count')).toBe('8')
  await expect.poll(() => tabOf(page, 'Done').getAttribute('data-count')).toBe('3')
  expect(await chosenTab(page)).toBe('To refine')
  expect(await columnOf(page, 'To refine').isVisible()).toBe(true)
  expect(await columnOf(page, 'Done').isVisible()).toBe(false)
  await shoot(page, 'board-phone')

  // The tab row stays at the top while the column scrolls: it moves up with the page, then stays there.
  const main = page.locator('main')
  const rowStart = await tabRow(page).boundingBox()
  const top = await main.boundingBox()
  expect(rowStart!.y).toBeGreaterThan(top!.y)
  await main.evaluate((element) => {
    element.scrollTop = 300
  })
  // The board scrolls far enough for the row to reach the top of the frame.
  expect(await main.evaluate((element) => element.scrollTop)).toBeGreaterThan(200)
  await expect
    .poll(async () => {
      const row = await tabRow(page).boundingBox()
      const frame = await main.boundingBox()
      return Math.abs((row?.y ?? 0) - (frame?.y ?? 0)) < 2
    })
    .toBe(true)
  expect((await tabRow(page).boundingBox())!.y).toBeLessThan(rowStart!.y)

  // A tab shows its column, and the chosen tab stays after the surface closes and opens again.
  await tabOf(page, 'Done').click()
  await expect.poll(() => columnOf(page, 'Done').isVisible()).toBe(true)
  expect(await columnOf(page, 'To refine').isVisible()).toBe(false)
  // The tab row marks the chosen tab, not only for a screen reader. The colour change settles first.
  const background = (status: string) =>
    tabOf(page, status).evaluate((element) => getComputedStyle(element).backgroundColor)
  await expect
    .poll(async () => {
      const [done, idle, refine] = await Promise.all([
        background('Done'),
        background('In progress'),
        background('To refine'),
      ])
      return done !== idle && refine === idle
    })
    .toBe(true)
  await shoot(page, 'board-phone-done')
  await showSurface(page, 'agent')
  await showSurface(page, 'backlog')
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  expect(await chosenTab(page)).toBe('Done')

  // A filter that matches nothing in the shown status leaves it empty, and the board does not change the tab.
  await page.getByLabel('Filter tasks').fill('seed nine')
  await expect.poll(() => tabOf(page, 'Done').getAttribute('data-count')).toBe('0')
  await expect.poll(() => tabOf(page, 'To implement').getAttribute('data-count')).toBe('1')
  expect(await chosenTab(page)).toBe('Done')
  expect(await columnOf(page, 'Done').getByText('No tasks').count()).toBe(1)
  await expect.poll(() => page.getByText('1 of 13 tasks').count()).toBe(1)
  expect(errors).toEqual([])
})

it('opens Views with a rightward swipe where there is no left sidebar, and keeps the status and the view', async () => {
  const { errors, page } = await openBoard({ width: 390, height: 844 })
  const cdp = await page.context().newCDPSession(page)
  // A chosen status, which the gesture must not change.
  await tabOf(page, 'Done').click()
  await expect.poll(() => columnOf(page, 'Done').isVisible()).toBe(true)
  // Below the cards of the one column on screen, clear of every control.
  const main = (await page.locator('main').boundingBox())!
  const quiet = { x: main.x + main.width / 2, y: main.y + main.height - 60 }

  // The board has no left sidebar, so a rightward swipe opens the same menu the button does.
  await swipe(cdp, { ...quiet, dx: 160 })
  await viewsMenu(page).waitFor()
  expect(await chosenTab(page)).toBe('Done')
  expect(await columnOf(page, 'Done').isVisible()).toBe(true)
  expect(await columnOf(page, 'To refine').isVisible()).toBe(false)
  expect(await page.title()).toContain('Backlog')
  await shoot(page, 'board-phone-views')
  await page.keyboard.press('Escape')
  await viewsMenu(page).waitFor({ state: 'detached' })

  // Review has neither a left sidebar nor a main element, and takes the same swipe on its body.
  await showSurface(page, 'review')
  // Its result, once the diff arrived: a touch on the loading skeleton is cancelled when React replaces it.
  const notice = page.getByText(/^no changes ·/)
  await notice.waitFor()
  const body = (await notice.boundingBox())!
  await swipe(cdp, { x: body.x + body.width / 2, y: body.y + body.height / 2, dx: 160 })
  await viewsMenu(page).waitFor()
  expect(await page.title()).toContain('Review')
  await page.keyboard.press('Escape')
  await viewsMenu(page).waitFor({ state: 'detached' })

  // A vertical scroll, a short slow drag, a touch in a text field and one in content that scrolls sideways open nothing.
  // No expectation says a gesture opened nothing, so each one gets the time an opening would have taken.
  await showSurface(page, 'backlog')
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  await swipe(cdp, { ...quiet, dx: 60, dy: -160 })
  await pause(400)
  expect(await viewsMenu(page).count()).toBe(0)
  await swipe(cdp, { ...quiet, dx: 40, steps: 8, ms: 40 })
  await pause(400)
  expect(await viewsMenu(page).count()).toBe(0)
  // The status tabs scroll sideways on a phone: a drag there scrolls them, and opens no view either way.
  const tabs = tabRow(page)
  expect(await tabs.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  const row = await boxOf(page, '[role="tablist"][aria-label="Status"]')
  await swipe(cdp, { ...row, dx: -120 })
  expect(await tabs.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
  expect(await viewsMenu(page).count()).toBe(0)
  await swipe(cdp, { ...row, dx: 120 })
  await pause(400)
  expect(await viewsMenu(page).count()).toBe(0)
  const filter = page.getByLabel('Filter tasks')
  await swipe(cdp, { ...(await boxOf(page, '[aria-label="Filter tasks"]')), dx: 160 })
  await pause(400)
  expect(await viewsMenu(page).count()).toBe(0)
  expect(await filter.inputValue()).toBe('')
  // Neither the status nor the shown view changed.
  expect(await chosenTab(page)).toBe('Done')
  expect(await page.title()).toContain('Backlog')
  expect(errors).toEqual([])
})

it('returns from a task link to the same conversation with its unsent draft', async () => {
  const { errors, page, server } = await projectHost({ width: 390, height: 844 })
  server.host.faux!.setResponses([() => fauxAssistantMessage('Done.')])
  const { data } = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  const id = data.result as number
  await open(page, `${server.url}/?conversation=${id}`)
  const composer = page.locator(`#app [data-ui="composer"] textarea[data-conversation="${id}"]`)
  await composer.waitFor()
  await composer.fill('Look at TASK-2 for the layout.')
  await page.locator('#app [data-ui="composer"] button[aria-label="Send"]').click()
  await page.getByText('Done.').waitFor()

  // A draft stays unsent while the task link opens the board.
  await composer.fill('A draft I keep')
  await page.locator('[data-task-mention="TASK-2"]').last().click()
  await page.getByRole('heading', { name: 'Board seed two', level: 1 }).waitFor()
  expect(await page.title()).toContain('Backlog')

  // Views returns to the same conversation, the draft still in its composer.
  await viewsButton(page).click()
  await viewsItem(page, 'agent').click()
  await viewsMenu(page).waitFor({ state: 'detached' })
  expect(await page.title()).not.toContain('Backlog')
  // The same conversation: its message with the task chip, and its draft.
  await page.locator('#app [role="log"] [data-task-mention="TASK-2"]').first().waitFor()
  expect(await composer.inputValue()).toBe('A draft I keep')
  expect(errors).toEqual([])
})
