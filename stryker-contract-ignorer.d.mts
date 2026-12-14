export function shouldIgnore(path: unknown): string | undefined
export const strykerPlugins: readonly {
  kind: 'Ignore'
  name: string
  value: { shouldIgnore(path: unknown): string | undefined }
}[]
