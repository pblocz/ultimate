import type { Logger } from 'chat'

const pollingFailure = 'Telegram polling request failed'
const pollingFailureNotice =
  'Telegram: polling is failing. Check the bot connection and the host logs.'
const failureNoticeAfter = 60_000

export type TelegramLogger = Logger & { pollingSucceeded: () => void }

/**
 * Chat SDK logger for the Telegram extension. SDK metadata can hold a request URL with the bot
 * token, so only fixed text reaches the host log and the Inbox. A recoverable polling warning
 * writes one host log line; one Inbox notice follows a minute of continuous polling failures.
 */
export function telegramLogger(host: { notice: (message: string) => void }): TelegramLogger {
  let failingSince: number | undefined
  let noticeSent = false
  const logger: TelegramLogger = {
    debug() {},
    info() {},
    warn(event) {
      if (event === pollingFailure) {
        console.warn(event)
        const now = Date.now()
        if (failingSince === undefined) failingSince = now
        if (!noticeSent && now - failingSince >= failureNoticeAfter) {
          noticeSent = true
          host.notice(pollingFailureNotice)
        }
        return
      }
      host.notice('Telegram: the SDK reported a polling or transport warning.')
    },
    error() {
      host.notice('Telegram: the SDK could not process an update.')
    },
    child() {
      return logger
    },
    pollingSucceeded: () => {
      failingSince = undefined
      noticeSent = false
    },
  }
  return logger
}
