/**
 * Environment variables in the browser: the two env layers and the actions that list, set and delete them.
 * Browser-safe.
 */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** Which env file a call reads or changes: the user's `~/.ultimate/env` or the trusted project's `.ultimate/env`. */
export type EnvLayer = 'user' | 'project'

/** One variable of a layer: its key and the `parseEnv` value before `${NAME}` resolution. */
export type EnvVariable = {
  key: string
  value: string
}

/** Both layer paths, whether the project's setup is trusted, and each layer's rows in file order. */
export type EnvLayers = {
  userPath: string
  projectPath: string
  trusted: boolean
  user: EnvVariable[]
  project: EnvVariable[]
}

/** No arguments -> both layer paths, project trust and each layer's rows. */
export const ListAction = actionRef<null, EnvLayers>('env', 'list')
/**
 * `{ layer, key, value }` -> writes the variable in that layer's env file: replaces the key's last assignment
 * or appends one, and leaves every other line as it is.
 */
export const SetAction = actionRef<{ layer: EnvLayer; key: string; value: string }, EnvVariable>(
  'env',
  'set',
)
/** `{ layer, key }` -> removes every assignment of `key` from that layer's env file. */
export const DeleteAction = actionRef<{ layer: EnvLayer; key: string }, { key: string }>(
  'env',
  'delete',
)
