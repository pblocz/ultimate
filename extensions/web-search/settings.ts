/** The layered settings of the web search extension: read on each call so a change applies without a restart. */
import type { JsonObject } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { readLayeredSetting } from '@ultimate/lib/settings.ts'

/** The host fields the settings readers and the provider walk use. */
export type WebSearchSettingsHost = Pick<
  ExtensionHost,
  'userHome' | 'projectSettings' | 'notice' | 'resource'
>

function webSearch(settings: JsonObject): JsonObject | undefined {
  return settings.webSearch as JsonObject | undefined
}

function configuredProviders(settings: JsonObject): unknown {
  return webSearch(settings)?.providers
}

function configuredSearxngUrl(settings: JsonObject): unknown {
  return (webSearch(settings)?.searxng as JsonObject | undefined)?.url
}

function parseProviders(raw: unknown) {
  return Array.isArray(raw) && raw.every((id) => typeof id === 'string' && id.trim() !== '')
    ? { ok: true as const, value: raw as string[] }
    : { ok: false as const, reason: 'expected an array of non-empty provider IDs' }
}

function parseHttpUrl(raw: unknown) {
  const invalid = { ok: false as const, reason: 'expected an http or https URL' }
  if (typeof raw !== 'string') return invalid
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return invalid
  }
  return url.protocol === 'http:' || url.protocol === 'https:'
    ? { ok: true as const, value: raw }
    : invalid
}

/** The provider IDs in priority order: project settings over user settings, else the default list. */
export async function providerOrder(host: WebSearchSettingsHost): Promise<string[]> {
  const setting = await readLayeredSetting<string[]>(host, 'webSearch.providers', {
    read: configuredProviders,
    parse: parseProviders,
  })
  return setting.value ?? ['searxng', 'readability']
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
