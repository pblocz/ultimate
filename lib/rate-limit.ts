import type { AssistantMessage, ProviderResponse } from '@earendil-works/pi-ai'
import { isRetryableAssistantError } from '@earendil-works/pi-ai/utils/retry'

/**
 * Whether a model error is a rate limit Pi retries: HTTP 429, "rate limit", "too many requests". Retrying sooner only
 * hits the limit again, so Ultimate pauses until the user presses Play, and the held run continues through Pi's retry.
 * Quota, usage-limit and billing errors are on Pi's no-retry list: they end the run at once and fail as usual.
 * Overloaded servers (529) are the provider's capacity, not the account's limit.
 */
export const rateLimited = (error: string) =>
  /(?<![a-z0-9])429(?![a-z0-9])|rate.?limit|too many requests/i.test(error) &&
  isRetryableAssistantError({ stopReason: 'error', errorMessage: error } as AssistantMessage)

/**
 * Whether a failed response is an Anthropic account limit: a 429 whose unified rate-limit status header is `rejected`
 * (an exhausted plan window), or whose error body has the structured spend-cap `error_code`. Anthropic sends the
 * same 429 message for a short per-minute limit, which stays a transient rate limit.
 */
export function anthropicAccountLimit(
  response: ProviderResponse | undefined,
  errorMessage: string,
): boolean {
  if (response?.status !== 429) return false
  const rejected = Object.entries(response.headers).some(([name, value]) => {
    const header = name.toLowerCase()
    return (
      header.startsWith('anthropic-ratelimit-unified-') &&
      header.endsWith('-status') &&
      value === 'rejected'
    )
  })
  if (rejected) return true
  return /"error_code"\s*:\s*"enforced_spend_limit_reached"/.test(errorMessage)
}
