import { afterEach, expect, it, vi } from 'vitest'
import { telegramLogger } from '../logger.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function fixture() {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(0))
  const notices: string[] = []
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const logger = telegramLogger({ notice: (message) => notices.push(message) })
  const lines = () => warn.mock.calls.map((call) => String(call[0]))
  return { logger, notices, warn, lines }
}

it('writes one log line without SDK metadata and raises no notice for a recoverable polling warning', () => {
  const { logger, notices, lines } = fixture()
  logger.warn('Telegram polling request failed', {
    error: 'request https://api.telegram.org/bot42:fake-token/getUpdates failed',
    retryDelayMs: 1_000,
    consecutiveFailures: 1,
  })
  expect(notices).toEqual([])
  expect(lines()).toEqual(['Telegram polling request failed'])
  expect(lines().join('\n')).not.toContain('fake-token')
})

it('raises one notice when polling keeps failing for a minute', () => {
  const { logger, notices, lines } = fixture()
  const event = 'Telegram polling request failed'
  logger.warn(event, { consecutiveFailures: 1 })
  vi.setSystemTime(new Date(59_000))
  logger.warn(event, { consecutiveFailures: 2 })
  expect(notices).toEqual([])
  vi.setSystemTime(new Date(60_000))
  logger.warn(event, { consecutiveFailures: 3 })
  expect(notices).toEqual([
    'Telegram: polling is failing. Check the bot connection and the host logs.',
  ])
  vi.setSystemTime(new Date(120_000))
  logger.warn(event, { consecutiveFailures: 4 })
  expect(notices).toEqual([
    'Telegram: polling is failing. Check the bot connection and the host logs.',
  ])
  expect(lines()).toHaveLength(4)
})

it('starts a new failure run after a successful poll', () => {
  const { logger, notices, lines } = fixture()
  const event = 'Telegram polling request failed'
  logger.warn(event, { consecutiveFailures: 1 })
  vi.setSystemTime(new Date(60_000))
  logger.warn(event, { consecutiveFailures: 2 })
  expect(notices).toHaveLength(1)
  logger.pollingSucceeded()
  vi.setSystemTime(new Date(61_000))
  logger.warn(event, { consecutiveFailures: 1 })
  expect(notices).toHaveLength(1)
  expect(lines()).toHaveLength(3)
  vi.setSystemTime(new Date(121_000))
  logger.warn(event, { consecutiveFailures: 2 })
  expect(notices).toHaveLength(2)
})

it('keeps the notice for other SDK warnings and SDK errors', () => {
  const { logger, notices, lines } = fixture()
  logger.child('sdk').warn('Failed to send Telegram typing action', { error: 'secret' })
  logger.error('Telegram polling update processing failed', { error: 'secret' })
  expect(notices).toEqual([
    'Telegram: the SDK reported a polling or transport warning.',
    'Telegram: the SDK could not process an update.',
  ])
  expect(lines()).toEqual([])
})
