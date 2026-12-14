// StrykerJS ignore plugin for the contract text that Ultimate reads from extension files.
// Ultimate reads the core tier line from `api.ts` as text (`coreTier` in `shared/extension-api.ts`) and the event names
// from `refs.ts` as text (`contractOutline` in `lib/api-files.ts`). Stryker rewrites every file it mutates, which
// would wrap those lines in its helper calls. The ignorer gets no file name, so it matches the code shape.

const coreTierReason = 'Ultimate reads the core tier line as text'
const eventNamesReason = 'Ultimate reads the contract event names as text'

/** The exported top-level `const` declaration that `declaratorPath` belongs to, or `undefined`. */
const exportedConst = (declaratorPath) => {
  const declaration = declaratorPath.parentPath
  if (declaration.node.kind !== 'const') return undefined
  const exported = declaration.parentPath
  if (exported.node.type !== 'ExportNamedDeclaration') return undefined
  if (exported.parentPath.node.type !== 'Program') return undefined
  return exported
}

/** Whether `path` is a declarator of a top-level `export const <name> = '<value>'`. */
const exportedConstValue = (path, name, value) => {
  if (path.node.type !== 'VariableDeclarator') return false
  if (exportedConst(path) === undefined) return false
  if (path.node.init?.type !== 'StringLiteral') return false
  return path.node.id.name === name && path.node.init.value === value
}

/** The exported top-level call that `path` is the first string argument of, or `undefined`. */
const exportedCallOf = (path, callee) => {
  if (path.node.type !== 'StringLiteral') return undefined
  const call = path.parentPath
  if (call.node.type !== 'CallExpression') return undefined
  if (call.node.callee.name !== callee) return undefined
  if (call.node.arguments[0] !== path.node) return undefined
  return exportedConst(call.parentPath)
}

/** Whether the top-level program `program` imports `defineEvent` by its own name. */
const importsDefineEvent = (program) =>
  program.body.some(
    (statement) =>
      statement.type === 'ImportDeclaration' &&
      statement.specifiers.some(
        (specifier) =>
          specifier.type === 'ImportSpecifier' &&
          specifier.imported.name === 'defineEvent' &&
          specifier.local.name === 'defineEvent',
      ),
  )

/** The ignore reason for `path`, or `undefined` when the node stays mutable. */
export function shouldIgnore(path) {
  if (exportedConstValue(path, 'tier', 'core')) return coreTierReason
  const exported = exportedCallOf(path, 'defineEvent')
  if (exported === undefined) return undefined
  return importsDefineEvent(exported.parentPath.node) ? eventNamesReason : undefined
}

export const strykerPlugins = [
  {
    kind: 'Ignore',
    name: 'contract-text',
    value: { shouldIgnore },
  },
]
