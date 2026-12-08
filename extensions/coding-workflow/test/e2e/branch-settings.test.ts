/**
 * Branch settings end to end: a test extension registers `probe`; `branch` and `startBranch` parse it before the fork,
 * record it on the branch and emit `coding-workflow.branch-started` in the forking commit, or start nothing.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { Roots } from '@ultimate/ext/lineage/api.ts'
import { BranchSettingsDoc } from '@ultimate/ext/coding-workflow/api.ts'
import { fauxServer, post, seedTally, sourceCopy, temp } from '@ultimate/test/helpers.ts'

let ultimateRoot: string
beforeAll(async () => {
  ultimateRoot = await sourceCopy(await temp())
})
const servers: Awaited<ReturnType<typeof fauxServer>>[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

/**
 * The test extension. `probe` parses to `{ id }`; `refuse` fails its parse, `vanish` removes the entry during its parse,
 * and `boom` fails its `apply`. A call with the prompt `Rerun` runs the tool twice, as a crash between the fork and the
 * memo of the branch's id would: the first run's id and mode memos are lost.
 */
const probe = `import { defineExtension } from '@earendil-works/pi-durable'
import { BranchSettings, BranchStarted } from '@ultimate/ext/coding-workflow/api.ts'

let parses = 0
export default function settingsProbe(host) {
  let remove
  host.onOpen(async () => {
    remove = host.need(BranchSettings).register({
      key: 'probe',
      text: 'A branch settings test value',
      parse: async (value) => {
        parses++
        if (value === 'refuse') throw new Error('No task refuse')
        if (value === 'vanish') remove()
        return { id: value }
      },
      apply: async (_tx, _id, parsed) => {
        if (parsed.id === 'boom') throw new Error('Apply failed for boom')
      },
    })
  })
  host.onClose(async () => remove?.())
  const lost = new Set(['branch-id', 'branch-mode'])
  return defineExtension({
    name: 'settings-probe',
    wraps: [{
      kind: 'tool',
      tool: 'branch',
      wrap: (tool) => ({
        ...tool,
        async execute(args, api, ctx) {
          if (args.prompt !== 'Rerun') return tool.execute(args, api, ctx)
          const crashed = {
            ...api,
            memo: (name, ...rest) =>
              !lost.has(name) ? api.memo(name, ...rest) : rest.length === 2 ? rest[0] : undefined,
          }
          await tool.execute(args, crashed, ctx)
          return tool.execute(args, api, ctx)
        },
      }),
    }],
  })
}
export const actions = {
  parses: async () => parses,
  started: async (_args, { host }) =>
    (await host.eventLog.recent({ events: [BranchStarted], limit: 100 })).map((event) => event.data),
}
`

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

async function fixture() {
  const home = await temp('ultimate-branch-settings-')
  await mkdir(join(home, '.ultimate/extensions/settings-probe'), { recursive: true })
  await writeFile(join(home, '.ultimate/extensions/settings-probe/server.ts'), probe)
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  const server = await fauxServer({
    ultimateRoot,
    home: join(home, 'state'),
    userHome: home,
    projectRoot,
  })
  servers.push(server)
  // A user message `BRANCH <json>` calls `branch` with those arguments; every other turn answers `ok`.
  const route: FauxResponseFactory = (transcript) => {
    server.host.faux!.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text = textOf(last.content)
    if (last.role === 'user' && text.startsWith('BRANCH '))
      return fauxAssistantMessage([fauxToolCall('branch', JSON.parse(text.slice(7)))], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage('ok')
  }
  server.host.faux!.setResponses([route])
  await seedTally(server.harness)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Roots, ROOT_CONVERSATION_ID)).roots = [ROOT_CONVERSATION_ID]
  }, context)
  const standing = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  expect(standing.status).toBe(200)
  const ultimate = standing.data.result as number
  const probeAction = async (name: string) =>
    server.extensions.invoke('settings-probe', name, {}, new AbortController().signal)
  const conversations = () =>
    server.harness.commit(async (tx) => (await tx.scanConversations({}, 100)).items.length, context)

  /** @ultimate calls `branch` with `args`: the result text, whether it failed, and the branch it names. */
  async function branch(args: Record<string, unknown>) {
    const conversation = (await server.harness.conversation(ultimate as ConversationId, context))!
    const results = () =>
      server.harness.commit(async (tx) => {
        const page = await tx.scanEntries(
          { conversationId: ultimate as ConversationId, order: 'ascending' },
          1000,
        )
        return page.items.filter((entry) => entry.kind === 'pi.tool-result')
      }, context)
    const before = (await results()).length
    await (
      await conversation.submit(
        { type: 'input', content: 'BRANCH ' + JSON.stringify(args) },
        context,
      )
    ).wait(context)
    await conversation.waitForIdle(context)
    const after = await results()
    expect(after).toHaveLength(before + 1)
    const call = after.at(-1)!.model![0] as {
      content: { type: string; text?: string }[]
      isError?: boolean
    }
    const text = textOf(call.content)
    const started = /^Branch #(\d+) /.exec(text)
    return { text, isError: call.isError === true, id: started ? Number(started[1]) : undefined }
  }
  return {
    server,
    ultimate,
    branch,
    conversations,
    parses: () => probeAction('parses') as Promise<number>,
    started: () => probeAction('started') as Promise<{ branch: number; settings: unknown }[]>,
    settingsOf: (id: number) =>
      server.harness.snapshot(BranchSettingsDoc, id as ConversationId, context),
    startBranch: (args: unknown) =>
      post(server, '/api/extensions/coding-workflow/actions/startBranch', {
        args,
        conversationId: ultimate,
      }),
  }
}

it('records what parse returned on the branch, emits one event, and names the raw input in the result', async () => {
  const f = await fixture()
  // The model sees the registered setting on the tool.
  const agent = await (await f.server.harness.conversation(
    f.ultimate as ConversationId,
    context,
  ))!.agent(context)
  const tool = agent.tools.find((candidate) => candidate.name === 'branch') as unknown as {
    parameters: { properties: { settings: { description: string } } }
  }
  expect(tool.parameters.properties.settings.description).toContain(
    'probe: A branch settings test value',
  )
  const { text, isError, id } = await f.branch({
    prompt: 'Do the task',
    settings: { probe: 'ULT-1' },
  })
  expect(isError).toBe(false)
  expect(text).toMatch(
    /^Branch #\d+ started in the shared folder: .+; settings: probe ULT-1; message \d+ sent\.$/,
  )
  expect(await f.settingsOf(id!)).toEqual({ probe: { id: 'ULT-1' } })
  expect(await f.started()).toEqual([{ branch: id, settings: { probe: { id: 'ULT-1' } } }])
  expect(await f.parses()).toBe(1)

  // Without settings: no record, no event, and the result reads as before.
  const plain = await f.branch({ prompt: 'Do other work' })
  expect(plain.text).toMatch(
    /^Branch #\d+ started in the shared folder: [^;]+; message \d+ sent\.$/,
  )
  expect(await f.settingsOf(plain.id!)).toBeUndefined()
  expect(await f.started()).toHaveLength(1)
})

it('starts nothing for an unknown key, a refused parse or a failed apply', async () => {
  const f = await fixture()
  const before = await f.conversations()
  const unknown = await f.branch({ prompt: 'Do the task', settings: { tsak: 'ULT-1' } })
  expect(unknown.isError).toBe(true)
  expect(unknown.text).toContain('Unknown branch setting: tsak')
  // The unknown key fails before any parse.
  expect(await f.parses()).toBe(0)
  const refused = await f.branch({ prompt: 'Do the task', settings: { probe: 'refuse' } })
  expect(refused.isError).toBe(true)
  expect(refused.text).toContain('No task refuse')
  const failed = await f.branch({ prompt: 'Do the task', settings: { probe: 'boom' } })
  expect(failed.isError).toBe(true)
  expect(failed.text).toContain('Apply failed for boom')
  // The apply ran in the forking commit: it rolled back the branch, its record and its event.
  expect(await f.conversations()).toBe(before)
  expect(await f.started()).toEqual([])
})

it('fails the start when the entry is gone at setup', async () => {
  const f = await fixture()
  const before = await f.conversations()
  const gone = await f.branch({ prompt: 'Do the task', settings: { probe: 'vanish' } })
  expect(gone.isError).toBe(true)
  expect(gone.text).toContain('Unknown branch setting: probe')
  expect(await f.conversations()).toBe(before)
  expect(await f.started()).toEqual([])
})

it('reuses the parsed settings when the call runs again after the fork', async () => {
  const f = await fixture()
  const before = await f.conversations()
  const { text, isError, id } = await f.branch({ prompt: 'Rerun', settings: { probe: 'ULT-2' } })
  expect(isError).toBe(false)
  expect(text).toContain('; settings: probe ULT-2; ')
  expect(await f.parses()).toBe(1)
  // One branch, one record and one event: the rerun found the receipted fork.
  expect(await f.conversations()).toBe(before + 1)
  expect(await f.settingsOf(id!)).toEqual({ probe: { id: 'ULT-2' } })
  expect(await f.started()).toEqual([{ branch: id, settings: { probe: { id: 'ULT-2' } } }])
})

it('records the settings of a branch the user starts from the composer, as the tool does', async () => {
  const f = await fixture()
  const started = await f.startBranch({ text: 'Do the task', settings: { probe: 'ULT-3' } })
  expect(started.status).toBe(200)
  const id = started.data.result.id as number
  expect(await f.settingsOf(id)).toEqual({ probe: { id: 'ULT-3' } })
  expect(await f.started()).toEqual([{ branch: id, settings: { probe: { id: 'ULT-3' } } }])
  const before = await f.conversations()
  expect(
    (await f.startBranch({ text: 'Do the task', settings: { tsak: 'x' } })).data.error,
  ).toContain('Unknown branch setting: tsak')
  expect(await f.conversations()).toBe(before)
})
