import { readFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { fauxServer, temp } from '@ultimate/test/helpers.ts'

/** The words a request carries, whatever shape its content has. */
const said = (content: unknown) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.flatMap((part) => (part?.type === 'text' ? [part.text as string] : [])).join('')
      : ''


it('runs a real command, keeps its output and its exit code, and leaves nothing of a killed group', async () => {
  const directory = await temp('ultimate-processes-')
  const home = join(directory, 'home')
  const server = await fauxServer({ ultimateRoot: resolve('.'), home, userHome: directory })
  const folder = (id: string) => join(directory, '.ultimate/processes', basename(home), id)
  /** One process tool call per prompt; an answer to a tool result, or any other request, ends the turn. */
  const route: FauxResponseFactory = (transcript) => {
    // Every request takes the next step, so the route keeps itself queued.
    server.host.faux!.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')
    if (last?.role !== 'user') return fauxAssistantMessage('Complete')
    const words = said(last.content)
    const call =
      words === 'Ends at once'
        ? fauxToolCall('process', { operation: 'run', command: "echo 'hello from p1'; exit 3" })
        : words === 'Stays'
          ? fauxToolCall('process', { operation: 'run', command: 'sleep 60 && echo never' })
          : words === 'Kill it'
            ? fauxToolCall('process', { operation: 'kill', id: 'p2' })
            : undefined
    return call
      ? fauxAssistantMessage([call], { stopReason: 'toolUse' })
      : fauxAssistantMessage('Complete')
  }
  server.host.faux!.setResponses([route])
  /** Say `words`; the answer to that turn's tool call, as the model got it. */
  const turn = async (words: string) => {
    await (await server.root.submit({ type: 'input', content: words }, context)).wait(context)
    const view = await server.root.context(context)
    return JSON.stringify(
      view.entries.filter((entry) => entry.kind === 'pi.tool-result').at(-1)?.model,
    )
  }
  try {
    // A command that ends at once: its own shell wrote the exit code, and the record kept both.
    const ended = await turn('Ends at once')
    expect(ended).toContain('hello from p1')
    expect(ended).toContain('exit code 3')
    expect(await readFile(join(folder('p1'), 'output.log'), 'utf8')).toContain('hello from p1')
    expect((await readFile(join(folder('p1'), 'exit'), 'utf8')).trim()).toBe('3')

    // A command that stays: the kill stops its whole group, and nothing of it is left.
    expect(await turn('Stays')).toContain('is running')
    const pid = Number((await readFile(join(folder('p2'), 'pid'), 'utf8')).trim())
    expect(() => process.kill(pid, 0)).not.toThrow()
    expect(await turn('Kill it')).toContain('p2 stopped: killed')
    expect(() => process.kill(pid, 0)).toThrow('ESRCH')
    expect(await readFile(join(folder('p2'), 'stop'), 'utf8')).toBe('killed')
  } finally {
    await server.close()
  }
})
