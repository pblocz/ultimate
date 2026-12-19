/** The layered settings of the web search extension: read on each call so a change applies without a restart. */
import type { JsonObject } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { readLayeredSetting } from '@ultimate/lib/settings.ts'
import type { SettingParse } from '@ultimate/lib/settings.ts'

/** The provider IDs tried when no settings layer sets `webSearch.providers`. */
const DEFAULT_PROVIDERS: readonly string[] = ['searxng', 'readability']

/** The host fields the settings readers and the provider walk use. */
export type WebSearchSettingsHost = Pick<
  ExtensionHost,
  'userHome' | 'projectSettings' | 'notice' | 'resource'
>

const webSearch = (settings: JsonObject): JsonObject | undefined =>
  settings.webSearch as JsonObject | undefined

const configuredProviders = (settings: JsonObject): unknown => webSearch(settings)?.providers

const configuredSearxngUrl = (settings: JsonObject): unknown =>
  (webSearch(settings)?.searxng as JsonObject | undefined)?.url

const parseProviders: SettingParse<string[]> = (raw) =>
  Array.isArray(raw) && raw.every((id) => typeof id === 'string' && id.trim() !== '')
    ? { ok: true, value: raw as string[] }
    : { ok: false, reason: 'expected an array of non-empty provider IDs' }

const parseHttpUrl: SettingParse<string> = (raw) => {
  const invalid = { ok: false as const, reason: 'expected an http or https URL' }
  if (typeof raw !== 'string') return invalid
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return invalid
  }
  return url.protocol === 'http:' || url.protocol === 'https:'
    ? { ok: true, value: raw }
    : invalid
}

/** The provider IDs in priority order: project settings over user settings, else the default list. */
export async function providerOrder(host: WebSearchSettingsHost): Promise<string[]> {
  const setting = await readLayeredSetting<string[]>(host, 'webSearch.providers', {
    read: configuredProviders,
    parse: parseProviders,
  })
  return setting.value ?? [...DEFAULT_PROVIDERS]
}

/** The SearXNG base URL: project settings over user settings, else `SEARXNG_BASE_URL`, else undefined. */
export async function searxngBaseUrl(host: WebSearchSettingsHost): Promise<string | undefined> {
  const setting = await readLayeredSetting<string>(host, 'webSearch.searxng.url', {
    read: configuredSearxngUrl,
    parse: parseHttpUrl,
  })
  if (setting.value !== undefined) return setting.value
  const env = parseHttpUrl(process.env.SEARXNG_BASE_URL)
  return env.ok ? env.value : undefined
}
