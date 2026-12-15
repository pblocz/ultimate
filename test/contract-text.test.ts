import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { contractOutline, apiSummary } from '../lib/api-files.ts'
import { coreTier } from '../shared/extension-api.ts'
// @ts-expect-error The Stryker plugin is plain ESM and has no declaration file.
import { shouldIgnore, strykerPlugins } from '../stryker-contract-ignorer.mjs'

it('matches the core tier line with or without the semicolon Stryker adds when it reprints the file', () => {
  expect(coreTier.test("export const tier = 'core'\n")).toBe(true)
  expect(coreTier.test("export const tier = 'optional'\n")).toBe(false)
  expect(coreTier.test("// export const tier = 'core'\n")).toBe(false)
  expect(coreTier.test("export const tier = 'core' // trailing\n")).toBe(false)
  expect(coreTier.test("export const tier = 'core';\n")).toBe(true)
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
    const api =
      "/**\n * Messages: messages between conversations. More detail.\n */\nfunction stryNS_9fa48() {}\nexport const tier = 'core';\n"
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
  const coreReason = 'Ultimate reads the core tier line as text'
  const eventReason = 'Ultimate reads the contract event names as text'
  expect(shouldIgnore(tierPath())).toBe(coreReason)
  expect(shouldIgnore(tierPath({ value: 'optional' }))).toBeUndefined()
  expect(shouldIgnore(tierPath({ name: 'other' }))).toBeUndefined()
  expect(shouldIgnore(tierPath({ kind: 'let' }))).toBeUndefined()
  expect(shouldIgnore(tierPath({ id: 'pattern' }))).toBeUndefined()
  expect(shouldIgnore(tierPath({ init: null }))).toBeUndefined()
  expect(shouldIgnore(tierPath({ exported: false }))).toBeUndefined()
  expect(shouldIgnore(tierPath({ topLevel: false }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath())).toBe(eventReason)
  expect(shouldIgnore(callArgumentPath({ mixedImport: true }))).toBe(eventReason)
  expect(shouldIgnore(callArgumentPath({ argumentIndex: 1 }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ callee: identifier('actionRef') }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ calleeMember: true }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ kind: 'let' }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ exports: false }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ topLevel: false }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ nested: true }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ declares: ['defineEvent'] }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ imports: [] }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ imports: [['other']] }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ imports: [['other', 'defineEvent']] }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ imports: [['defineEvent', 'event']] }))).toBeUndefined()
  expect(shouldIgnore(callArgumentPath({ defaultImport: true }))).toBeUndefined()
  expect(shouldIgnore(plainStringPath())).toBeUndefined()
  expect(shouldIgnore(pathOf(program()))).toBeUndefined()
})

it('registers the contract-text ignore plugin with Stryker', () => {
  expect(strykerPlugins).toEqual([
    { kind: 'Ignore', name: 'contract-text', value: { shouldIgnore } },
  ])
})

type Node = { type: string; [key: string]: unknown }
type Path = { node: Node; parentPath?: Path }

/** A path to the innermost of `nodes`, each the parent of the next. */
const pathOf = (...nodes: Node[]) =>
  nodes.reduce<Path | undefined>((parentPath, node) => ({ node, parentPath }), undefined) as Path

const identifier = (name: string): Node => ({ type: 'Identifier', name })
const stringLiteral = (value: string): Node => ({ type: 'StringLiteral', value })
const program = (...body: Node[]): Node => ({ type: 'Program', body })
const imported = (name: string, local = name): Node => ({
  type: 'ImportDeclaration',
  specifiers: [{ type: 'ImportSpecifier', imported: identifier(name), local: identifier(local) }],
  source: stringLiteral('@ultimate/shared/events.ts'),
})
const defaultImported = (name: string): Node => ({
  type: 'ImportDeclaration',
  specifiers: [{ type: 'ImportDefaultSpecifier', local: identifier(name) }],
  source: stringLiteral('@ultimate/shared/events.ts'),
})
const mixedImported = (): Node => ({
  type: 'ImportDeclaration',
  specifiers: [
    {
      type: 'ImportSpecifier',
      imported: identifier('defineEvent'),
      local: identifier('defineEvent'),
    },
    { type: 'ImportSpecifier', imported: identifier('actionRef'), local: identifier('actionRef') },
  ],
  source: stringLiteral('@ultimate/shared/events.ts'),
})

type TierShape = {
  value?: string
  name?: string
  kind?: string
  id?: 'identifier' | 'pattern'
  init?: string | null
  exported?: boolean
  topLevel?: boolean
}

/** A path to the declarator of `export const tier = '<value>'`, varied by `shape`. */
function tierPath(shape: TierShape = {}) {
  const init =
    shape.init === undefined
      ? stringLiteral(shape.value ?? 'core')
      : shape.init === null
        ? null
        : stringLiteral(shape.init)
  const declarator: Node = {
    type: 'VariableDeclarator',
    id:
      shape.id === 'pattern'
        ? { type: 'ObjectPattern', properties: [] }
        : identifier(shape.name ?? 'tier'),
    init,
  }
  const declaration: Node = {
    type: 'VariableDeclaration',
    kind: shape.kind ?? 'const',
    declarations: [declarator],
  }
  const exported = shape.exported ?? true
  const statement: Node = exported ? { type: 'ExportNamedDeclaration', declaration } : declaration
  if (shape.topLevel !== false) {
    const scope = program(statement)
    return exported
      ? pathOf(scope, statement, declaration, declarator)
      : pathOf(scope, declaration, declarator)
  }
  const block: Node = { type: 'BlockStatement', body: [statement] }
  const scope = program(block)
  return exported
    ? pathOf(scope, block, statement, declaration, declarator)
    : pathOf(scope, block, declaration, declarator)
}

/** A path to a plain string literal outside a call. */
function plainStringPath() {
  const literal = stringLiteral('board.sent')
  const declarator: Node = {
    type: 'VariableDeclarator',
    id: identifier('MessageSent'),
    init: literal,
  }
  const declaration: Node = {
    type: 'VariableDeclaration',
    kind: 'const',
    declarations: [declarator],
  }
  const statement: Node = { type: 'ExportNamedDeclaration', declaration }
  const scope = program(statement)
  return pathOf(scope, statement, declaration, declarator, literal)
}

type CallShape = {
  callee?: Node
  calleeMember?: boolean
  argumentIndex?: number
  kind?: string
  exports?: boolean
  topLevel?: boolean
  nested?: boolean
  imports?: [string, string?][]
  mixedImport?: boolean
  defaultImport?: boolean
  declares?: string[]
}

/** A path to a string argument of a `defineEvent`-shaped call, varied by `shape`. */
function callArgumentPath(shape: CallShape = {}) {
  const first = stringLiteral('board.sent')
  const second = stringLiteral('board.sent')
  const args = shape.argumentIndex === 1 ? [identifier('other'), second] : [first]
  const callee = shape.calleeMember
    ? {
        type: 'MemberExpression',
        object: identifier('events'),
        property: identifier('defineEvent'),
      }
    : (shape.callee ?? identifier('defineEvent'))
  const inner: Node = { type: 'CallExpression', callee, arguments: args }
  const call: Node = shape.nested
    ? { type: 'CallExpression', callee: identifier('wrap'), arguments: [inner] }
    : inner
  const declarator: Node = {
    type: 'VariableDeclarator',
    id: identifier('MessageSent'),
    init: call,
  }
  const declaration: Node = {
    type: 'VariableDeclaration',
    kind: shape.kind ?? 'const',
    declarations: [declarator],
  }
  const exported = shape.exports ?? true
  const statement: Node = exported ? { type: 'ExportNamedDeclaration', declaration } : declaration
  const moduleBody: Node[] = []
  const imports =
    shape.imports ??
    (shape.declares?.length || shape.defaultImport || shape.mixedImport ? [] : [['defineEvent']])
  if (shape.mixedImport) moduleBody.push(mixedImported())
  for (const [name, local] of imports) moduleBody.push(imported(name, local))
  if (shape.defaultImport) moduleBody.push(defaultImported('defineEvent'))
  for (const name of shape.declares ?? [])
    moduleBody.push({ type: 'FunctionDeclaration', id: identifier(name) })
  moduleBody.push(statement)
  const argument = args[shape.argumentIndex ?? 0]
  const callPath = shape.nested ? [call, inner] : [inner]
  if (shape.topLevel !== false) {
    const scope = program(...moduleBody)
    return exported
      ? pathOf(scope, statement, declaration, declarator, ...callPath, argument)
      : pathOf(scope, declaration, declarator, ...callPath, argument)
  }
  const block: Node = { type: 'BlockStatement', body: moduleBody }
  const outer = program(block)
  return exported
    ? pathOf(outer, block, statement, declaration, declarator, ...callPath, argument)
    : pathOf(outer, block, declaration, declarator, ...callPath, argument)
}
