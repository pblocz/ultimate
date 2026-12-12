/**
 * The coding onboarding behind onboarding's `help`, `walkthrough`, `start` and `dismiss`, checked over a real harness
 * instead of a full server start: the coding workflow's own service, wired the way the server wires it.
 */
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { onboardingWorkflow } from '@ultimate/ext/coding-workflow/onboarding.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { OnboardingWorkflow, Starts } from '../api.ts'
import type { OnboardingWorkflowService } from '../api.ts'
import { actions } from '../server.ts'
import { actionContext, fakeHost, onboardingHome } from './fixture.ts'

it('helps and walks through in the standing conversation, and starts after Start here is dismissed', async () => {
  const home = await onboardingHome({ files: { 'README.md': '# Sample\nA fresh project.\n' } })
  const opened = await home.open()
  const record = await opened.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const conversation = (await opened.harness.conversation(record.id, context))!
  const answer: FauxResponseFactory = () => {
    home.faux.appendResponses([answer])
    return fauxAssistantMessage('Here is what I suggest.')
  }
  home.faux.setResponses([answer])
  const services: Record<string, unknown> = {
    [SubagentsApi.name]: {
      coordinator: async () => ({ name: 'ultimate' }),
      standing: async () => conversation.id,
    },
    [LineageApi.name]: { rootOf: async (id: number) => id },
  }
  const { host } = fakeHost(home, { services })
  // The coding workflow provides the onboarding service; onboarding only calls it.
  services[OnboardingWorkflow.name] = onboardingWorkflow(host)
  const ctx = actionContext(host, 1)
  const entries = async (kind: string) =>
    (await conversation.context(context)).entries.filter((entry) => entry.kind === kind)
  const messages = async () => JSON.stringify((await conversation.context(context)).messages)
  try {
    for (const card of ['project', 'git'] as const) {
      expect(await actions.help({ card }, ctx)).toEqual({ id: conversation.id })
      await opened.harness.waitForIdle(context)
    }
    expect(await messages()).toContain("Help me decide whether to use this project's setup.")
    expect(await messages()).toContain('Help me set up git for this folder.')
    // Help reaches the standing conversation and nobody else: the root has no message of its own.
    expect(
      (await opened.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages ?? [],
    ).toEqual([])
    // The walkthrough replays every time, never deduplicated like onboarding.start.
    for (let run = 0; run < 2; run++) {
      expect(await actions.walkthrough(null, ctx)).toEqual({ id: conversation.id })
      await opened.harness.waitForIdle(context)
    }
    const walked = await entries('walkthrough.start')
    expect(walked).toHaveLength(2)
    expect(JSON.stringify(walked[0].model)).toContain(
      'Walkthrough started: read how-ultimate-works for walkthrough.start',
    )
    // Dismissing Start here sticks for the project, and setup still starts afterwards (⌘K Get ready…).
    expect(await actions.dismiss(null, ctx)).toEqual({ dismissed: true })
    expect(await opened.harness.snapshot(Starts, ROOT_CONVERSATION_ID, context)).toMatchObject({
      dismissed: true,
    })
    expect(await actions.start({ root: 1 }, ctx)).toEqual({ id: conversation.id })
    await opened.harness.waitForIdle(context)
    expect(await opened.harness.snapshot(Starts, ROOT_CONVERSATION_ID, context)).toMatchObject({
      dismissed: true,
      roots: { '1': conversation.id },
    })
    expect((await entries('onboarding.start'))[0].data).toMatchObject({
      root: 1,
      facts: {
        project: { name: 'project', path: home.projectRoot },
        // The user's settings carry no marker: this machine has not finished Get ready.
        firstRun: true,
        projectUndecided: false,
        gitReason: expect.any(String),
        root: 1,
        rootEmpty: true,
      },
    })
    // A later start is deduplicated into the conversation that already onboarded.
    expect(await actions.start({ root: 1 }, ctx)).toEqual({ id: conversation.id })
    await opened.harness.waitForIdle(context)
    expect(await entries('onboarding.start')).toHaveLength(1)
  } finally {
    await home.close()
  }
})

it('passes the first run from the marker and the user instructions verbatim to the workflow', async () => {
  const home = await onboardingHome({ firstRunDone: true })
  const seen: unknown[] = []
  const services: Record<string, unknown> = {}
  const { host } = fakeHost(home, { services })
  services[OnboardingWorkflow.name] = {
    start: async (input: Parameters<OnboardingWorkflowService['start']>[0]) => {
      seen.push(input)
      return { id: 7 }
    },
    walkthrough: async () => ({ id: 7 }),
    help: async () => ({ id: 7 }),
    gitReason: async () => undefined,
    setupGit: async () => {},
  } satisfies OnboardingWorkflowService
  try {
    const ctx = actionContext(host, 4)
    expect(await actions.start({ root: 1, instructions: 'Only the API.' }, ctx)).toEqual({ id: 7 })
    // The caller's root is passed through unchanged; the workflow resolves it when absent.
    expect(await actions.start({}, ctx)).toEqual({ id: 7 })
    expect(seen).toEqual([
      { root: 1, instructions: 'Only the API.', firstRun: false },
      { firstRun: false },
    ])
  } finally {
    await home.close()
  }
})
