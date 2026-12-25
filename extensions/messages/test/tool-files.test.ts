import { compile } from '@earendil-works/pi-schema'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { context } from '@ultimate/server/harness.ts'
import { expect, it } from 'vitest'
import type { MessageFile } from '../refs.ts'
import { filesError, messageFilesOf } from '../send.ts'
import { messageTools } from '../tools.ts'

it('accepts files on report_user and ask_user, refuses it on agent_message, and names files in both descriptions', () => {
  const tools = new Map(messageTools({} as ExtensionHost).map((tool) => [tool.name, tool]))
  const report = tools.get('report_user')!
  const ask = tools.get('ask_user')!
  const agentMessage = tools.get('agent_message')!
  const reportArgs = { text: 'Here are the files', files: ['a.txt', 'b.pdf'] }
  const askArgs = {
    text: 'Which file?',
    questions: [{ text: 'Pick one', kind: 'choice', options: [{ label: 'A' }, { label: 'B' }] }],
    files: ['a.txt'],
  }
  expect(compile(report.parameters).validate(reportArgs)).toEqual({ ok: true, value: reportArgs })
  expect(compile(ask.parameters).validate(askArgs)).toEqual({ ok: true, value: askArgs })
  expect(Object.hasOwn(report.parameters.properties as object, 'files')).toBe(true)
  expect(Object.hasOwn(ask.parameters.properties as object, 'files')).toBe(true)
  expect(
    compile(agentMessage.parameters).validate({
      to: '#2',
      text: 'Message',
      files: ['a.txt'],
    }).ok,
  ).toBe(false)
  expect(report.description).toContain('files')
  expect(ask.description).toContain('files')
  const properties = (
    report.parameters as {
      properties: { files: { description: string; items: { minLength: number } } }
    }
  ).properties
  expect(properties.files.description).toContain("conversation's folder")
  expect(properties.files.items.minLength).toBe(1)
  expect(compile(report.parameters).validate({ text: 'Empty path', files: [''] }).ok).toBe(false)
})

it('reuses the memoized sent message and its file refs on a rerun without sending again', async () => {
  const host = {
    harness: () => ({
      commit: async <T>(change: (tx: { doc: () => Promise<{ messages: [] }> }) => T) =>
        change({ doc: async () => ({ messages: [] }) }),
    }),
  } as unknown as ExtensionHost
  const report = messageTools(host).find((tool) => tool.name === 'report_user')!
  const files: MessageFile[] = [
    { handle: 'a'.repeat(32), name: 'report.pdf', size: 10, mimeType: 'application/pdf' },
  ]
  const keys: string[] = []
  let cached: { id: number; files?: MessageFile[] } = { id: 5, files }
  const api = {
    conversationId: 1,
    taskId: 1,
    callId: 'call',
    async memo(name: string, valueOrContext: unknown, memoContext?: unknown) {
      if (memoContext === undefined) {
        keys.push(name)
        return name === 'message-id' ? cached : undefined
      }
      keys.push(name)
      return valueOrContext
    },
  }
  const result = await report.execute({ text: 'Attached' } as never, api as never, context)
  expect(keys).toEqual(['message-id'])
  expect(result).toEqual({
    output: [{ type: 'text', text: 'Message 5 sent with 1 file.' }],
    details: { files },
    control: { terminate: true },
  })
  cached = { id: 6 }
  const plain = await report.execute({ text: 'Plain' } as never, api as never, context)
  expect(keys).toEqual(['message-id', 'message-id'])
  expect(plain).toEqual({
    output: [{ type: 'text', text: 'Message 6 sent.' }],
    control: { terminate: true },
  })
})

it('prefixes a refused file error and keeps its cause', () => {
  const cause = new Error('File not found: /x')
  const error = filesError(cause)
  expect(error.message).toBe('files: File not found: /x')
  expect(error.cause).toBe(cause)
  expect(filesError('plain').message).toBe('files: plain')
  expect(filesError('plain').cause).toBe('plain')
})

it('reads the files message id committed, or undefined when the log or message has none', () => {
  const files: MessageFile[] = [
    { handle: 'a'.repeat(32), name: 'report.pdf', size: 10, mimeType: 'application/pdf' },
  ]
  expect(messageFilesOf(undefined, 1)).toBeUndefined()
  expect(messageFilesOf({ messages: [] }, 1)).toBeUndefined()
  expect(messageFilesOf({ messages: [{ id: 2, files }] }, 1)).toBeUndefined()
  expect(messageFilesOf({ messages: [{ id: 1 }] }, 1)).toBeUndefined()
  expect(messageFilesOf({ messages: [{ id: 1, files: [] }] }, 1)).toBeUndefined()
  expect(messageFilesOf({ messages: [{ id: 1, files }] }, 1)).toEqual(files)
})
