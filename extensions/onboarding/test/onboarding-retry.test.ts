/**
 * #552022: a start before any model failed its run, and every later start was deduplicated into that failure. The
 * failed run and the submission it settled live in a real conversation, so this drives the real workflow over a real
 * harness, without a server start.
 */
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { expect, it } from 'vitest'
import { onboardingWorkflow } from '@ultimate/ext/coding-workflow/onboarding.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { OnboardingWorkflow } from '../api.ts'
import { actions } from '../server.ts'
import { actionContext, fakeHost, onboardingHome } from './fixture.ts'

it('starts onboarding once a model appears after a start that failed without one', async () => {
  const home = await onboardingHome()
  const opened = await home.open()
  const record = await opened.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const conversation = (await opened.harness.conversation(record.id, context))!
  const requests: string[] = []
  const answer: FauxResponseFactory = (transcript) => {
    requests.push(JSON.stringify(transcript.messages.at(-1)?.content))
    return fauxAssistantMessage('Welcome. First beat of the walkthrough.')
  }
  home.faux.setResponses(Array.from({ length: 5 }, () => answer))
  const services: Record<string, unknown> = {
    [SubagentsApi.name]: {
      coordinator: async () => ({ name: 'ultimate' }),
      standing: async () => conversation.id,
    },
    [LineageApi.name]: { rootOf: async (id: number) => id },
  }
  const { host } = fakeHost(home, { services })
  services[OnboardingWorkflow.name] = onboardingWorkflow(host)
  const start = () => actions.start({ root: 1 }, actionContext(host))
  try {
    // No model this machine can run: the start is recorded, and its run fails.
    await conversation.configure(
      { model: { provider: 'missing', modelId: 'unknown' }, cwd: home.projectRoot },
      context,
    )
    expect(await start()).toEqual({ id: conversation.id })
    await opened.harness.waitForIdle(context)
    expect(requests).toEqual([])

    // A login appears, then Get ready's Continue and the card both start: one walkthrough.
    const faux = home.faux.getModel()
    await conversation.configure({ model: { provider: faux.provider, modelId: faux.id } }, context)
    const [a, b] = await Promise.all([start(), start()])
    expect([a, b]).toEqual([{ id: conversation.id }, { id: conversation.id }])
    await opened.harness.waitForIdle(context)
    expect(requests).toHaveLength(1)
    expect(requests[0]).toContain(
      'Onboarding started: read how-ultimate-works for onboarding.start.',
    )
    const entries = (await conversation.context(context)).entries
    expect(entries.filter((entry) => entry.kind === 'onboarding.start')).toHaveLength(1)
    expect(entries.at(-1)?.model?.[0]).toMatchObject({ role: 'assistant' })

    // Once it answered, a later start sends nothing.
    await start()
    await opened.harness.waitForIdle(context)
    expect(requests).toHaveLength(1)
  } finally {
    await home.close()
  }
})
