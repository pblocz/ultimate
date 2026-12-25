/**
 * The file-handle registry: one durable map of opaque handles to file records on conversation 1, the `Files`
 * service, and the access rules every kind of registration and open goes through. Core tier; it holds metadata only
 * and never copies file bytes.
 */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { defineDoc, defineExtension, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { Files } from './api.ts'
import type { FilesService } from './api.ts'
import { inspectFile, openHandle, registerInto } from './registry.ts'
import { CheckAction } from './refs.ts'
import type { FileRecord, RegisterOptions } from './types.ts'

/** The map from opaque handle to file record, on conversation 1: written once, never deleted in stage 1. */
export const Handles = defineDoc<Record<string, FileRecord>>({
  kind: 'files.handles',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})
export const docs = [Handles]

/** The file check belongs to the user's click alone. */
export const userActions = ['check']

export const actions = {
  /** `{ handle }`: whether the registered file still opens; the check closes the opened file at once. */
  check: implementAction(CheckAction, async (args, { host }) => {
    const handle =
      // Stryker disable next-line ConditionalExpression: truthy JSON primitives take a missing handle the same as the object guard
      args && typeof args === 'object' && !Array.isArray(args) ? args.handle : undefined
    if (typeof handle !== 'string' || handle === '') throw new Error('Expected { handle }')
    const opened = await host.need(Files).open(handle)
    if (!opened) return { available: false }
    await opened.file.close()
    return { available: true }
  }),
}

export default function files(host: ExtensionHost) {
  const roots = () => ({ userHome: host.userHome, projectRoot: host.projectRoot })
  /** Read and check the file before a record write, so no transaction is held while file I/O runs. */
  const prepare = async (path: string, options: RegisterOptions) => {
    const prepared = await inspectFile(path, options.kind, roots())
    return (handles: Record<string, FileRecord>) => registerInto(handles, prepared, options)
  }
  const writeIn = async (tx: Tx, path: string, options: RegisterOptions) => {
    const write = await prepare(path, options)
    return write(await tx.doc(Handles, ROOT_CONVERSATION_ID))
  }
  const service: FilesService = {
    async register(path, options) {
      const write = await prepare(path, options)
      return host
        .harness()
        .commit(async (tx) => write(await tx.doc(Handles, ROOT_CONVERSATION_ID)), context)
    },
    registerIn: writeIn,
    async open(handle) {
      const handles = (await host.harness().snapshot(Handles, ROOT_CONVERSATION_ID, context)) ?? {}
      return openHandle(handles, handle, roots())
    },
  }
  host.implement(Files, service)
  return defineExtension({ name: 'files' })
}
