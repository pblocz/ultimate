import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { chromium } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { prepareFauxServer, post, removeTemp, temp } from '@ultimate/test/helpers.ts'

const run = promisify(execFile)
const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

it('shows a task ID in a message as its chip, and opens the task from it', async () => {
  const home = await temp('ultimate-backlog-mention-')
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
  await cli('task', 'create', 'Ship the chip', '-d', 'A task to link from the chat.', '-l', 'ui')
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
  server.host.faux!.setResponses([fauxAssistantMessage('Done. See `TASK-1` for the task.')])
  await server.go()
  const url = server.url!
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
  const { data } = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  await page.goto(`${url}/?conversation=${data.result}`)
  const composer = page.locator(
    `#app [data-ui="composer"] textarea[data-conversation="${data.result}"]`,
  )
  await composer.waitFor()
  await composer.fill('Review TASK-1 and ZZZ-9.')
  await page.getByRole('button', { name: 'Send', exact: true }).click()

  const chips = page.locator('[data-task-mention="TASK-1"]')
  await chips.first().waitFor()
  const text = await chips.first().innerText()
  expect(text).toContain('ui')
  expect(text).toContain('Ship the chip')
  expect(text).toContain('TASK-1')
  // The answer writes the same ID as inline code, which shows the chip too.
  await page.getByText('Done. See').waitFor()
  const asked = page.locator('[data-entry-id]').filter({ hasText: 'ZZZ-9' })
  const answer = page.locator('[data-entry-id]').filter({ hasText: 'Done. See' })
  // One chip in each turn; an ID the ledger does not hold keeps its text.
  expect(await asked.locator('[data-task-mention="TASK-1"]').count()).toBe(1)
  expect(await asked.getByText('ZZZ-9', { exact: false }).count()).toBeGreaterThan(0)
  expect(await answer.locator('[data-task-mention="TASK-1"]').count()).toBe(1)

  await chips.first().click()
  await page.getByRole('heading', { name: 'Ship the chip', level: 1 }).waitFor()
  await page.getByRole('button', { name: 'Back to board' }).waitFor()
  expect(errors).toEqual([])
})
