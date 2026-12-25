import { compile } from '@earendil-works/pi-schema'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { expect, it } from 'vitest'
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
})
