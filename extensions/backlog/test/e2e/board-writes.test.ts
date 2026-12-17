// fast-test-reason: the board writes the ledger through the Backlog CLI, which needs a real checkout, a real ledger and a real browser, as extensions/backlog/test/e2e/mentions.test.ts does.
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'
import type { Page } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { prepareFauxServer, removeTemp, temp } from '@ultimate/test/helpers.ts'

const run = promisify(execFile)
const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

/** What the commit on the ledger's branch says, which is what the write recorded. */
const subject = async (cwd: string) =>
  (await run('git', ['log', '-1', '--pretty=%s'], { cwd })).stdout.trim()

/** A picture of a step, for a person to look at: `BACKLOG_SHOTS=<dir> pnpm test:e2e extensions/backlog`. */
async function shoot(page: Page, name: string) {
  const dir = process.env.BACKLOG_SHOTS
  if (!dir) return
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: join(dir, `${name}.png`) })
}

/** A toast covers the controls in a picture, so a picture of the controls waits for the toasts to go. */
async function settleNotices(page: Page) {
  await expect
    .poll(() => page.getByRole('button', { name: 'Dismiss' }).count(), { timeout: 20_000 })
    .toBe(0)
}

/**
 * A project with a committed ledger, the host on it, and the Backlog surface open in a browser. `seed` writes the
 * ledger's first tasks and milestones through the CLI, as a project would have them.
 */
async function openBoard(
  seed: (cli: (...args: string[]) => Promise<unknown>, projectRoot: string) => Promise<void>,
) {
  const home = await temp('ultimate-backlog-board-')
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
  await seed(cli, projectRoot)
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(server.url!)
  await page.locator('[data-ui="surface-tabs"] [data-surface="backlog"]').click()
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  return { errors, page, projectRoot }
}

it('starts a task from the board and archives it from its detail view', async () => {
  const { errors, page, projectRoot } = await openBoard(async (cli, root) => {
    await cli('task', 'create', 'Seed task', '-d', 'The task the board starts with.')
    // The ledger's own type order, with a type that is not one of the CLI's default seven.
    const config = join(root, 'backlog/config.yml')
    await writeFile(
      config,
      `${await readFile(config, 'utf8')}types: ["enhancement", "bug", "migration"]\n`,
    )
  })
  await page.getByText('Seed task').waitFor()

  await page.getByRole('button', { name: 'New task' }).click()
  // Type offers None first, then the types the ledger configures in its own order.
  await expect
    .poll(() => page.locator('#backlog-new-task-type option').allTextContents())
    .toEqual(['None', 'enhancement', 'bug', 'migration'])
  await page.locator('#backlog-new-task-title').fill('Ship the board writes')
  await page.locator('#backlog-new-task-description').fill('A person starts a task without a shell.')
  await page.locator('#backlog-new-task-type').selectOption({ label: 'enhancement' })
  await page.locator('#backlog-new-task-status').selectOption({ label: 'In Progress' })
  await shoot(page, 'new-task-dialog')
  // A phone width, where the Type and Status fields share the row and keep their words whole.
  await page.setViewportSize({ width: 390, height: 844 })
  await shoot(page, 'new-task-dialog-phone')
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByRole('button', { name: 'Create task' }).click()

  // The board opens the task the CLI made, and says what it committed.
  await page.getByRole('heading', { name: 'Ship the board writes', level: 1 }).waitFor()
  await expect.poll(() => subject(projectRoot)).toBe('Ledger: create TASK-2')
  // The type the dialog offered reaches the ledger.
  expect(
    await readFile(join(projectRoot, 'backlog/tasks/task-2 - Ship-the-board-writes.md'), 'utf8'),
  ).toContain('type: enhancement')
  await page.getByText('Ledger: create TASK-2', { exact: false }).waitFor()
  await page.getByRole('button', { name: 'Archive TASK-2' }).waitFor()
  await shoot(page, 'notice')
  await settleNotices(page)
  await shoot(page, 'detail-view')

  await page.getByRole('button', { name: 'Archive TASK-2' }).click()
  const confirm = page.getByRole('group', { name: 'Archive TASK-2' })
  await confirm.waitFor()
  await shoot(page, 'confirm-archive')
  await confirm.getByRole('button', { name: 'Archive', exact: true }).click()

  // The detail view closes, the board's own title takes the focus, and the card is gone.
  await page.getByRole('heading', { name: 'Task board' }).waitFor()
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.textContent))
    .toBe('Task board')
  await expect.poll(() => page.getByText('Ship the board writes').count()).toBe(0)
  await expect.poll(() => subject(projectRoot)).toBe('Ledger: archive TASK-2')
  await page.getByText('Ledger: archive TASK-2', { exact: false }).waitFor()
  await shoot(page, 'board-after-archive')

  // A create that leaves Type at None records no type, so a task made as before reads as it did.
  await page.getByRole('button', { name: 'New task' }).click()
  await expect.poll(() => page.locator('#backlog-new-task-type').inputValue()).toBe('')
  await page.locator('#backlog-new-task-title').fill('A task with no type')
  await page.getByRole('button', { name: 'Create task' }).click()
  await page.getByRole('heading', { name: 'A task with no type', level: 1 }).waitFor()
  await expect.poll(() => subject(projectRoot)).toBe('Ledger: create TASK-3')
  expect(
    await readFile(join(projectRoot, 'backlog/tasks/task-3 - A-task-with-no-type.md'), 'utf8'),
  ).not.toMatch(/^type:/m)
  expect(errors).toEqual([])
})

it('starts a milestone, removes one, and leaves the tasks of a removed milestone naming it', async () => {
  const { errors, page, projectRoot } = await openBoard(async (cli) => {
    await cli('milestone', 'add', 'Release 1')
    await cli('task', 'create', 'Seed task', '-m', 'm-0')
  })
  const milestones = page.locator('section[aria-labelledby="backlog-milestones"]')
  await page.getByRole('heading', { name: 'Milestones' }).waitFor()
  await milestones.getByText('Release 1').waitFor()
  await settleNotices(page)
  await shoot(page, 'milestones')

  await page.getByRole('button', { name: 'New milestone' }).click()
  await page.locator('#backlog-new-milestone-title').fill('Release 2')
  await page.getByRole('button', { name: 'Add milestone' }).click()
  await expect.poll(() => subject(projectRoot)).toBe('Ledger: add milestone Release 2')
  await milestones.getByText('Release 2').waitFor()
  await page.getByText('Ledger: add milestone Release 2', { exact: false }).waitFor()

  await page.getByRole('button', { name: 'Remove milestone Release 2' }).click()
  const milestoneConfirm = page.getByRole('group', { name: 'Remove milestone Release 2' })
  await milestoneConfirm.waitFor()
  await milestoneConfirm.getByText('keep the milestone name they have').waitFor()
  await shoot(page, 'confirm-milestone')
  // A phone width, where the milestone row and its confirm stack in one column.
  await page.setViewportSize({ width: 390, height: 844 })
  await shoot(page, 'narrow-confirm')
  await page.setViewportSize({ width: 1280, height: 900 })
  await milestoneConfirm.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect.poll(() => subject(projectRoot)).toBe('Ledger: remove milestone Release 2')
  await expect.poll(() => milestones.getByText('Release 2').count()).toBe(0)

  // The milestone the task named goes too, and the task keeps its ID: the board shows it as a missing reference.
  await page.getByRole('button', { name: 'Remove milestone Release 1' }).click()
  await page
    .getByRole('group', { name: 'Remove milestone Release 1' })
    .getByRole('button', { name: 'Remove', exact: true })
    .click()
  await expect.poll(() => subject(projectRoot)).toBe('Ledger: remove milestone Release 1')
  await page.locator('[title="Milestone m-0 is not in the ledger"]').waitFor()
  await page.getByText('Seed task').waitFor()
  await page.getByText('No milestones yet.').waitFor()
  await settleNotices(page)
  await shoot(page, 'orphan-milestone')
  expect(errors).toEqual([])
})
