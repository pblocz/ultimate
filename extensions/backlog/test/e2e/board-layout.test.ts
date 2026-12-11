// fast-test-reason: the board layout is measured in a real browser at two widths, which is the only way to see a folded column, the sticky tab row and the state the surface keeps.
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'
import type { Locator, Page } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { prepareFauxServer, removeTemp, temp } from '@ultimate/test/helpers.ts'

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

/** Show a surface: the tab of a wide window, the wordmark's list of surfaces on a phone, which hides the tabs. */
async function showSurface(page: Page, id: string) {
  const tabs = page.locator('[data-ui="surface-tabs"]')
  if (await tabs.isVisible()) {
    await tabs.locator(`[data-surface="${id}"]`).click()
    return
  }
  await page.locator('[data-ui="wordmark"][data-slot="dropdown-menu-trigger"]').click()
  await page.locator(`[role="menu"] [data-surface="${id}"]`).click()
}

/** A project with a committed ledger of the seed tasks, the host on it, and the Backlog surface open at `viewport`. */
async function openBoard(viewport: { width: number; height: number }) {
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
  const page = await browser.newPage({ viewport })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(server.url!)
  // The title bar arrives with the page, and the surface tabs of a wide window with it.
  await page.locator('[data-ui="surface-tabs"]').waitFor({ state: 'attached' })
  await showSurface(page, 'backlog')
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  await page.getByText('Board seed one').waitFor()
  return { errors, page }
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
