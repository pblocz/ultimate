import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import {
  defineDoc,
  defineExtension,
  GenerationTask,
  hook,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import { LoginChanged } from '@ultimate/ext/models/api.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { installClaudeReplies, watchClaudeReplies } from './claude-replies.ts'
import { fetchClaude } from './claude-usage.ts'
import { claudeReading, codexReading } from './readings.ts'
import { LimitsDoc, RefreshClaudeAction } from './refs.ts'
import type { CodexError, LimitsState, Reading } from './refs.ts'

const State = defineDoc<LimitsState>({
  kind: LimitsDoc.kind,
  checkpointWhen: (_state, _ops, { deltasSinceBase }) => deltasSinceBase >= 100,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})
export const docs = [State]

const CODEX = 'openai-codex'
const CODEX_INTERVAL = 10 * 60_000
const USAGE_URL = 'https://chatgpt.com/backend-api/wham/usage'

function accountIdOf(token: string): string | undefined {
  // Same account claim as Pi's Codex provider. Decode it for routing, not for authentication.
  const claims = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as {
    'https://api.openai.com/auth'?: { chatgpt_account_id?: unknown }
  }
  const id = claims['https://api.openai.com/auth']?.chatgpt_account_id
  return typeof id === 'string' && /^[\w-]{1,128}$/.test(id) ? id : undefined
}

export async function fetchCodex(
  auth: (signal: AbortSignal) => Promise<string | undefined>,
  now: () => number,
  request = fetch,
): Promise<Reading | CodexError> {
  const signal = AbortSignal.timeout(15_000)
  let token: string | undefined
  let account: string | undefined
  try {
    token = await auth(signal)
    if (!token) return 'Login unavailable'
    account = accountIdOf(token)
  } catch {
    // Do not log OAuth errors. They can contain credentials or the raw response.
    return 'Login unavailable'
  }
  try {
    const result = await request(USAGE_URL, {
      headers: {
        authorization: `Bearer ${token}`,
        ...(account && { 'chatgpt-account-id': account }),
        originator: 'pi',
      },
      redirect: 'error',
      signal,
    })
    if (!result.ok) return `HTTP ${result.status}`
    return codexReading(await result.json(), now()) ?? 'Unexpected response'
  } catch {
    return 'Request failed'
  }
}

export function clearCodex(doc: LimitsState) {
  delete doc.codex
  delete doc.codexError
  delete doc.codexLogin
  doc.codexLoginVersion = (doc.codexLoginVersion ?? 0) + 1
}

/** Claim before requesting, in the same transaction that checks when the last attempt started. */
export function claimCodex(doc: LimitsState, at: number): number | undefined {
  doc.codexLogin = true
  if (doc.codexAskedAt !== undefined && at < doc.codexAskedAt + CODEX_INTERVAL) return undefined
  doc.codexAskedAt = at
  return doc.codexLoginVersion ?? 0
}

export function applyCodex(doc: LimitsState, version: number, result: Reading | CodexError) {
  if (version !== (doc.codexLoginVersion ?? 0)) return
  if (typeof result === 'string') {
    doc.codexError = result
    return
  }
  doc.codex = result
  delete doc.codexError
}

export function applyClaude(doc: LimitsState, reading: Reading | undefined) {
  if (reading && (!doc.claude || doc.claude.at < reading.at)) doc.claude = reading
}

const commitLimits = <T>(host: ExtensionHost, update: (state: LimitsState) => T) =>
  host.harness().commit(async (tx) => update(await tx.doc(State, ROOT_CONVERSATION_ID)), context)

async function refreshClaude(host: ExtensionHost, signal?: AbortSignal) {
  try {
    const reading = await fetchClaude(host.modelRuntime, Date.now, fetch, signal)
    if (reading && !signal?.aborted) await commitLimits(host, (doc) => applyClaude(doc, reading))
  } catch {
    // Refresh is advisory. A failure must not surface through readiness or the UI action.
  }
  return null
}

export const actions = {
  refreshClaude: implementAction(RefreshClaudeAction, (_args, { host, signal }) =>
    refreshClaude(host, signal),
  ),
}

export default function limits(host: ExtensionHost) {
  const hasCodexLogin = () =>
    host.modelRuntime.getProviderAuthStatus(CODEX).configured &&
    host.modelRuntime.isUsingOAuth(CODEX)
  const commit = <T>(update: (state: LimitsState) => T) => commitLimits(host, update)
  const refresh = async () => {
    const version = await commit((doc) => {
      if (hasCodexLogin()) return claimCodex(doc, Date.now())
      if (doc.codexLogin) clearCodex(doc)
      return undefined
    })
    if (version === undefined) return
    const result = await fetchCodex(
      async (signal) => (await host.modelRuntime.getAuth(CODEX, { signal }))?.auth.apiKey,
      Date.now,
    )
    await commit((doc) => applyCodex(doc, version, result))
  }
  const record = (work: () => Promise<unknown>) => {
    // Usage is advisory. Do not delay a generation or expose errors from auth or storage.
    void Promise.resolve()
      .then(work)
      .catch(() => console.error('limits: could not save the usage reading'))
  }

  host.react('login-changed', [LoginChanged], async (tx, { data }) => {
    if (data.provider !== CODEX) {
      // A Claude login that arrives while the host runs starts reporting its replies too.
      watchClaudeReplies(host)
      return
    }
    const doc = await tx.doc(State, ROOT_CONVERSATION_ID)
    clearCodex(doc)
    if (hasCodexLogin()) doc.codexLogin = true
  })
  host.onReady(async () => {
    record(refresh)
    record(() => refreshClaude(host))
  })

  // Every Claude reply carries the plan limits. Read them as they arrive, so the windows never wait for a refresh.
  try {
    installClaudeReplies(host, (reading) =>
      record(() => commit((doc) => applyClaude(doc, reading))),
    )
  } catch (error) {
    // Usage is advisory: the rest of the chip works without this source.
    host.notice(`Claude usage headers are unavailable: ${String(error)}`)
  }

  return defineExtension({
    name: 'limits',
    hooks: [
      hook(GenerationTask, {
        afterResponse(message) {
          if (message.provider === CODEX) record(refresh)
          if (!message.diagnostics?.some((item) => item.type === 'claude-code.rate-limit')) return
          const status = host.modelRuntime.getProviderAuthStatus(message.provider)
          const reading = claudeReading(
            message,
            Date.now(),
            'label' in status ? status.label : undefined,
          )
          if (!reading) return
          record(() => commit((doc) => applyClaude(doc, reading)))
        },
      }),
    ],
  })
}
