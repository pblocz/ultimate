/**
 * The instruction files a conversation reads: the user's, the project's, then those of the folder it works in, each
 * once. A checkout of the project's repository reads only its own copy of the project's files.
 */
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeAll, expect, it } from 'vitest'
import { temp } from '@ultimate/test/helpers.ts'
import { contextFiles } from '../../server.ts'

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, env: { ...process.env, GIT_CONFIG_COUNT: '0' } }).toString()

/** A repository at `path` holding an `AGENTS.md` that says `text`. */
async function repository(path: string, text: string) {
  await mkdir(path, { recursive: true })
  git(path, 'init', '-q', '-b', 'main')
  git(path, 'config', 'user.email', 'test@example.com')
  git(path, 'config', 'user.name', 'Test')
  await writeFile(join(path, 'AGENTS.md'), text)
  git(path, 'add', '.')
  git(path, 'commit', '-qm', text)
}

let host: { projectRoot: string; userHome: string }
let root: string
beforeAll(async () => {
  root = await realpath(await temp('ultimate-context-files-'))
  host = { projectRoot: join(root, 'project'), userHome: join(root, 'user') }
  await mkdir(join(host.userHome, '.ultimate'), { recursive: true })
  await writeFile(join(host.userHome, '.ultimate/AGENTS.md'), 'user')
  await repository(host.projectRoot, 'project')
  await repository(join(host.projectRoot, 'lib'), 'lib')
  git(host.projectRoot, 'worktree', 'add', '-q', join(root, 'project-checkout'))
  await writeFile(join(root, 'project-checkout/AGENTS.md'), 'project, as the branch has it')
  git(join(host.projectRoot, 'lib'), 'worktree', 'add', '-q', join(root, 'lib-checkout'))
  await mkdir(join(root, 'outside'))
  await writeFile(join(root, 'outside/AGENTS.md'), 'outside')
})

const read = async (cwd: string) =>
  Promise.all((await contextFiles(host, cwd)).map((file) => readFile(file.path, 'utf8')))

it('reads the user and project files at the project root', async () => {
  expect(await read(host.projectRoot)).toEqual(['user', 'project'])
})

it('reads the project files before those of another repository in the project', async () => {
  expect(await read(join(host.projectRoot, 'lib'))).toEqual(['user', 'project', 'lib'])
})

it('reads the project files before those of a checkout of another repository', async () => {
  expect(await read(join(root, 'lib-checkout'))).toEqual(['user', 'project', 'lib'])
})

it('reads the project files before those of a folder outside the project', async () => {
  expect(await read(join(root, 'outside'))).toEqual(['user', 'project', 'outside'])
})

it("reads only a checkout's own copy of the project's files", async () => {
  expect(await read(join(root, 'project-checkout'))).toEqual([
    'user',
    'project, as the branch has it',
  ])
})
