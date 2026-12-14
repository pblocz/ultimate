import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { contractOutline, apiSummary } from '../lib/api-files.ts'
import { coreTier } from '../shared/extension-api.ts'
import { shouldIgnore } from '../stryker-contract-ignorer.mjs'

it('matches the core tier line with or without the semicolon Stryker adds when it reprints the file', () => {
  expect(coreTier.test("export const tier = 'core'\n")).toBe(true)
  expect(coreTier.test("export const tier = 'core';\n")).toBe(true)
  expect(coreTier.test("export const tier = 'optional'\n")).toBe(false)
})

it('reads the summary and event names from a Stryker-instrumented contract copy', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ultimate-contract-text-'))
  try {
    await writeFile(
      join(folder, 'api.ts'),
      "/**\n * Messages: messages between conversations. More detail.\n */\nfunction stryNS_9fa48() {}\nfunction stryCov_9fa48() {}\nfunction stryMutAct_9fa48() {}\nexport const tier = 'core';\n",
    )
    await writeFile(
      join(folder, 'refs.ts'),
      "import { defineEvent } from '@ultimate/shared/events.ts'\nfunction stryNS_9fa48() {}\nexport const MessageSent = defineEvent<{\n  message: number;\n}>('board.sent');\n",
    )
    const api = "/**\n * Messages: messages between conversations. More detail.\n */\nfunction stryNS_9fa48() {}\nexport const tier = 'core';\n"
    expect(apiSummary(api)).toBe('Messages: messages between conversations.')
    expect(await contractOutline({ name: 'messages', path: folder, enabled: true })).toEqual({
      summary: 'Messages: messages between conversations.',
      events: ['board.sent'],
    })
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
})

it('ignores only the exported core tier line and the defineEvent name of an importing file', () => {
  expect(shouldIgnore(tierPath('core'))).toBe('Ultimate reads the core tier line as text')
  expect(shouldIgnore(tierPath('optional'))).toBeUndefined()
  expect(
    shouldIgnore(callArgumentPath({ callee: 'defineEvent', imports: ['defineEvent'] })),
  ).toBe('Ultimate reads the contract event names as text')
  expect(
    shouldIgnore(
      callArgumentPath({ callee: 'defineEvent', exports: false, imports: ['defineEvent'] }),
    ),
  ).toBeUndefined()
  expect(
    shouldIgnore(callArgumentPath({ callee: 'defineEvent', declares: ['defineEvent'] })),
  ).toBeUndefined()
  expect(
    shouldIgnore(
      callArgumentPath({ callee: 'actionRef', imports: ['defineEvent', 'actionRef'] }),
    ),
  ).toBeUndefined()
})

type Node = { type: string; [key: string]: unknown }
type Path = { node: Node; parentPath?: Path }

/** A path to the innermost of `nodes`, each the parent of the next. */
const pathOf = (...nodes: Node[]) =>
  nodes.reduce<Path | undefined>((parentPath, node) => ({ node, parentPath }), undefined) as Path

const identifier = (name: string): Node => ({ type: 'Identifier', name })
const literal = (value: string): Node => ({ type: 'StringLiteral', value })
const program = (...body: Node[]): Node => ({ type: 'Program', body })
const importOf = (name: string): Node => ({
  type: 'ImportDeclaration',
  specifiers: [{ type: 'ImportSpecifier', imported: identifier(name), local: identifier(name) }],
  source: literal('@ultimate/shared/events.ts'),
})

/** A path to the declarator of `export const tier = '<value>'`. */
function tierPath(value: string) {
  const declarator: Node = { type: 'VariableDeclarator', id: identifier('tier'), init: literal(value) }
  const declaration: Node = {
    type: 'VariableDeclaration',
    kind: 'const',
    declarations: [declarator],
  }
  const statement: Node = { type: 'ExportNamedDeclaration', declaration }
  return pathOf(program(statement), statement, declaration, declarator)
}

/** A path to the first argument of a call, top-level and exported unless `exports` is false. */
function callArgumentPath(options: {
  callee: string
  exports?: boolean
  imports?: string[]
  declares?: string[]
}) {
  const argument = literal(options.callee === 'defineEvent' ? 'board.sent' : 'caller')
  const call: Node = {
    type: 'CallExpression',
    callee: identifier(options.callee),
    arguments: [argument],
  }
  const declarator: Node = { type: 'VariableDeclarator', id: identifier('Value'), init: call }
  const declaration: Node = {
    type: 'VariableDeclaration',
    kind: 'const',
    declarations: [declarator],
  }
  const exported = options.exports ?? true
  const statement: Node = exported
    ? { type: 'ExportNamedDeclaration', declaration }
    : declaration
  const moduleBody = [
    ...(options.imports ?? []).map(importOf),
    ...(options.declares ?? []).map((name) => ({ type: 'FunctionDeclaration', id: identifier(name) })),
    statement,
  ]
  const scope = program(...moduleBody)
  return exported
    ? pathOf(scope, statement, declaration, declarator, call, argument)
    : pathOf(scope, declaration, declarator, call, argument)
}
