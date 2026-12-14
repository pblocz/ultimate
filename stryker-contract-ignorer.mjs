// StrykerJS ignore plugin for the contract text that Ultimate reads from extension files.
// Ultimate reads the core tier line from `api.ts` as text (`coreTier` in `shared/extension-api.ts`) and the event names
// from `refs.ts` as text (`contractOutline` in `lib/api-files.ts`). Stryker rewrites every file it mutates, which
// would wrap those lines in its helper calls. The ignorer gets no file name, so it matches the code shape.

const coreTierReason = 'Ultimate reads the core tier line as text'
const eventNamesReason = 'Ultimate reads the contract event names as text'

const stringValue = (node, value) =>
  node?.type === 'StringLiteral' && (value === undefined || node.value === value)

const programOf = (path) => {
  for (let current = path; current; current = current.parentPath)
    if (current.node?.type === 'Program') return current
  return undefined
}

const exportsConst = (declarationPath) =>
  declarationPath?.node?.type === 'VariableDeclaration' &&
  declarationPath.node.kind === 'const' &&
  declarationPath.parentPath?.node?.type === 'ExportNamedDeclaration' &&
  declarationPath.parentPath.parentPath?.node?.type === 'Program'

const isCoreTier = (path) =>
  path.node?.type === 'VariableDeclarator' &&
  path.node.id?.type === 'Identifier' &&
  path.node.id.name === 'tier' &&
  stringValue(path.node.init, 'core') &&
  exportsConst(path.parentPath)

const importedDefineEvent = (program) =>
  Boolean(
    program.node.body?.some(
      (statement) =>
        statement.type === 'ImportDeclaration' &&
        statement.specifiers?.some(
          (specifier) =>
            specifier.type === 'ImportSpecifier' &&
            specifier.imported?.name === 'defineEvent' &&
            specifier.local?.name === 'defineEvent',
        ),
    ),
  )

const exportsTopLevel = (callPath) => {
  const parent = callPath.parentPath
  if (parent?.node?.type === 'ExportDefaultDeclaration')
    return parent.parentPath?.node?.type === 'Program'
  return (
    parent?.node?.type === 'VariableDeclarator' &&
    parent.parentPath?.node?.type === 'VariableDeclaration' &&
    parent.parentPath.parentPath?.node?.type === 'ExportNamedDeclaration' &&
    parent.parentPath.parentPath.parentPath?.node?.type === 'Program'
  )
}

const isEventName = (path) => {
  if (!stringValue(path.node)) return false
  const call = path.parentPath
  if (call?.node?.type !== 'CallExpression') return false
  if (call.node.callee?.type !== 'Identifier' || call.node.callee.name !== 'defineEvent') return false
  if (call.node.arguments?.[0] !== path.node) return false
  if (!exportsTopLevel(call)) return false
  const program = programOf(call)
  return Boolean(program && importedDefineEvent(program))
}

/** The ignore reason for `path`, or `undefined` when the node stays mutable. */
export function shouldIgnore(path) {
  if (isCoreTier(path)) return coreTierReason
  if (isEventName(path)) return eventNamesReason
  return undefined
}

export const strykerPlugins = [
  {
    kind: 'Ignore',
    name: 'contract-text',
    value: { shouldIgnore },
  },
]
