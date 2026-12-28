import { chmod } from 'node:fs/promises'
import { join } from 'node:path'
import type { ToolExecutionResult, ToolHooks } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import secrets from '../server.ts'
import { writeSecret } from '../store.ts'

function hostFor(userHome: string) {
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const host = {
    implement: () => undefined,
    need: () => ({ register: () => () => {} }),
    onOpen: () => {},
    onClose: () => {},
    userHome,
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost
  return { host, notices }
}

function afterToolFor(host: ExtensionHost) {
  const handlers = secrets(host).hooks!.find((item) => item.task === 'pi.tool')!
    .handlers as Partial<ToolHooks>
  return async (result: ToolExecutionResult) =>
    (await handlers.afterTool!({} as never, result, {} as never, {} as never)) ?? result
}

it('replaces a stored value in tool result output with [secret NAME]', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'value-in-output')
  const { host } = hostFor(userHome)
  const afterTool = afterToolFor(host)
  const result: ToolExecutionResult = {
    output: [{ type: 'text', text: 'echo value-in-output done' }],
  }
  expect(await afterTool(result)).toMatchObject({
    output: [{ type: 'text', text: 'echo [secret TOKEN] done' }],
  })
})

it('replaces stored values in structuredOutput, details and diagnostics and keeps image parts', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  const { host } = hostFor(userHome)
  const afterTool = afterToolFor(host)
  const image = { type: 'image' as const, data: 'aW1hZ2U=', mimeType: 'image/png' }
  const plain = { severity: 'info' as const, code: 'x', message: 'plain' }
  const result: ToolExecutionResult = {
    output: [{ type: 'text', text: 'out secret-value' }, image],
    structuredOutput: { nested: { list: ['secret-value', 7] } },
    details: { note: 'secret-value', keep: true },
    diagnostics: [{ severity: 'warn', message: 'diag secret-value' }, plain],
  }
  const redacted = await afterTool(result)
  expect(redacted.output).toEqual([{ type: 'text', text: 'out [secret TOKEN]' }, image])
  expect(redacted.output![1]).toBe(image)
  expect(redacted.structuredOutput).toEqual({ nested: { list: ['[secret TOKEN]', 7] } })
  expect(redacted.details).toEqual({ note: '[secret TOKEN]', keep: true })
  expect(redacted.diagnostics).toEqual([
    { severity: 'warn', message: 'diag [secret TOKEN]' },
    plain,
  ])
  expect(redacted.diagnostics![1]).toBe(plain)
})

it('changes only the fields that hold a stored value and keeps unchanged results unchanged', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  const { host } = hostFor(userHome)
  const afterTool = afterToolFor(host)

  const outputOnly: ToolExecutionResult = {
    output: [{ type: 'text', text: 'has secret-value' }],
  }
  const redactedOutput = await afterTool(outputOnly)
  expect(redactedOutput.output).toEqual([{ type: 'text', text: 'has [secret TOKEN]' }])
  expect(Object.keys(redactedOutput)).toEqual(['output'])

  const structuredOnly: ToolExecutionResult = {
    structuredOutput: { list: ['secret-value'] },
  }
  const redactedStructured = await afterTool(structuredOnly)
  expect(redactedStructured.structuredOutput).toEqual({ list: ['[secret TOKEN]'] })
  expect(Object.keys(redactedStructured)).toEqual(['structuredOutput'])

  const detailsOnly: ToolExecutionResult = { details: { note: 'secret-value' } }
  const redactedDetails = await afterTool(detailsOnly)
  expect(redactedDetails.details).toEqual({ note: '[secret TOKEN]' })
  expect(Object.keys(redactedDetails)).toEqual(['details'])

  const diagnosticsOnly: ToolExecutionResult = {
    diagnostics: [{ severity: 'warn', message: 'has secret-value' }],
  }
  const redactedDiagnostics = await afterTool(diagnosticsOnly)
  expect(redactedDiagnostics.diagnostics).toEqual([
    { severity: 'warn', message: 'has [secret TOKEN]' },
  ])
  expect(Object.keys(redactedDiagnostics)).toEqual(['diagnostics'])

  const plain = { severity: 'info' as const, message: 'plain' }
  const mixed: ToolExecutionResult = {
    output: [{ type: 'text', text: 'plain' }],
    details: { note: 'secret-value' },
    diagnostics: [plain],
  }
  const redactedMixed = await afterTool(mixed)
  expect(redactedMixed.details).toEqual({ note: '[secret TOKEN]' })
  expect(redactedMixed.output).toBe(mixed.output)
  expect(redactedMixed.diagnostics).toBe(mixed.diagnostics)

  const unchanged: ToolExecutionResult = { details: { keep: 'plain text' } }
  expect(await afterTool(unchanged)).toBe(unchanged)
})

it('replaces two stored values including a 4-character one and leaves other text and results unchanged', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'SHORT', 'k9q7')
  await writeSecret(userHome, 'LONG', 'full-secret-value')
  const { host } = hostFor(userHome)
  const afterTool = afterToolFor(host)
  const result: ToolExecutionResult = {
    output: [{ type: 'text', text: 'k9q7 and full-secret-value but not other text' }],
  }
  expect((await afterTool(result)).output).toEqual([
    { type: 'text', text: '[secret SHORT] and [secret LONG] but not other text' },
  ])
  const untouched: ToolExecutionResult = {
    output: [{ type: 'text', text: 'nothing secret here' }],
    details: { keep: 'plain text' },
  }
  expect(await afterTool(untouched)).toBe(untouched)
})

it('applies a new or replaced secret to the next tool call with no restart', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'ROTATE', 'first-secret-value')
  const { host } = hostFor(userHome)
  const afterTool = afterToolFor(host)
  const call = (text: string) => afterTool({ output: [{ type: 'text', text }] })
  expect((await call('has first-secret-value')).output).toEqual([
    { type: 'text', text: 'has [secret ROTATE]' },
  ])
  await writeSecret(userHome, 'ROTATE', 'second-secret-value')
  expect((await call('has second-secret-value')).output).toEqual([
    { type: 'text', text: 'has [secret ROTATE]' },
  ])
  expect((await call('has first-secret-value')).output).toEqual([
    { type: 'text', text: 'has first-secret-value' },
  ])
  await writeSecret(userHome, 'ADDED', 'added-secret-value')
  expect((await call('has added-secret-value')).output).toEqual([
    { type: 'text', text: 'has [secret ADDED]' },
  ])
})

it('returns the result unchanged and reports a notice when the store is unreadable', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  await chmod(join(userHome, '.ultimate/secrets.json'), 0o644)
  const { host, notices } = hostFor(userHome)
  const afterTool = afterToolFor(host)
  const result: ToolExecutionResult = { output: [{ type: 'text', text: 'has secret-value' }] }
  expect(await afterTool(result)).toBe(result)
  expect(await afterTool(result)).toBe(result)
  expect(notices).toHaveLength(1)
  expect(notices[0]).toContain('Secret redaction is off')
  expect(notices[0]).toContain('chmod 600')
})
