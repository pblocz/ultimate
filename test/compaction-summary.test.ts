import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { expect, it } from 'vitest'
import { context, prepareHarness } from '../server/harness.ts'
import { removeTemp, temp } from './helpers.ts'

// Pi Durable leaves the summary's output budget to the provider; the summary request carries no maxTokens.
it('a compaction summary leaves maxTokens unset', async () => {
  const home = await temp()
  const faux = fauxProvider()
  const opened = await (
    await prepareHarness({ ultimateRoot: home, userHome: home, home, faux })
  ).open(false)
  try {
    const { harness } = opened
    const model = faux.getModel()
    const { id } = await harness.commit(
      (tx) => tx.createConversation({ ownership: { kind: 'ownerless' } }),
      context,
    )
    const conversation = (await harness.conversation(id, context))!
    await conversation.configure(
      { model: { provider: model.provider, modelId: model.id } },
      context,
    )
    // Enough history for Pi to summarize rather than skip a short context.
    await harness.commit(async (tx) => {
      for (let n = 0; n < 8; n++)
        await tx.appendEntry(id, {
          kind: 'pi.user',
          model: [{ role: 'user', content: `Part ${n} ${'word '.repeat(4000)}`, timestamp: n }],
        })
    }, context)
    let maxTokens: number | undefined = 1
    let summarized = false
    faux.setResponses([
      (_context, options) => {
        summarized = true
        maxTokens = options?.maxTokens
        return fauxAssistantMessage('Summary')
      },
    ])
    await harness.waitForTask(await conversation.compact(undefined, context), context)
    expect(summarized).toBe(true)
    expect(maxTokens).toBeUndefined()
  } finally {
    await opened.close()
    await removeTemp(home)
  }
})
