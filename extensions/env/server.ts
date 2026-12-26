/**
 * Environment variables in the Settings page: `list`, `set` and `delete` over the two env files the host loads.
 * The host owns loading and live reload; this extension edits only the files. `set` and `delete` are user-only:
 * agents already edit the files directly, so these actions serve the Settings UI alone.
 */
import { join } from 'node:path'
import { defineExtension } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { DeleteAction, ListAction, SetAction } from './refs.ts'
import {
  checkKey,
  checkLayer,
  deleteVariable,
  envFile,
  listVariables,
  setVariable,
} from './store.ts'

/** The choices only the user makes; an agent's call to one of them is refused. */
export const userActions = ['set', 'delete']

function input(args: unknown): Record<string, unknown> {
  if (args === null) return {}
  if (typeof args !== 'object') return {}
  return args as Record<string, unknown>
}

export const actions = {
  list: implementAction(ListAction, async (_args, { host }) => {
    const trusted = host.projectAccess?.trusted() === true
    const userPath = join(host.userHome, '.ultimate/env')
    const projectPath = join(host.projectRoot, '.ultimate/env')
    return {
      userPath,
      projectPath,
      trusted,
      user: await listVariables(userPath),
      project: trusted ? await listVariables(projectPath) : [],
    }
  }),
  set: implementAction(SetAction, async (args, { host }) => {
    const fields = input(args)
    const layer = checkLayer(fields.layer)
    if (layer === 'project' && host.projectAccess?.trusted() !== true) {
      throw new Error("This project's setup is not trusted")
    }
    const key = checkKey(fields.key)
    const value = fields.value
    if (typeof value !== 'string') throw new Error('Value must be a string')
    return setVariable(envFile(host.userHome, host.projectRoot, layer), key, value)
  }),
  delete: implementAction(DeleteAction, async (args, { host }) => {
    const fields = input(args)
    const layer = checkLayer(fields.layer)
    if (layer === 'project' && host.projectAccess?.trusted() !== true) {
      throw new Error("This project's setup is not trusted")
    }
    const key = checkKey(fields.key)
    return deleteVariable(envFile(host.userHome, host.projectRoot, layer), key)
  }),
}

/** No tool and no prompt section: the Settings page is the section's entry. */
export default function env(_host: ExtensionHost) {
  return defineExtension({ name: 'env' })
}
