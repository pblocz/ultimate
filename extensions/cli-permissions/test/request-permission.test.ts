import type {
  ConversationId,
  JsonObject,
  TaskId,
  ToolExecutionApi,
  ToolExecutionResult,
  ToolPark,
} from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import type {
  Answer,
  MessagesService,
  ParkOutcome,
  ParkRequest,
  Question,
} from '@ultimate/ext/messages/api.ts'
import { answerOf } from '@ultimate/ext/messages/parked.ts'
import { parkWith } from '@ultimate/ext/messages/park.ts'
import type { ParkDeps } from '@ultimate/ext/messages/park.ts'
import { fixture } from './fixture.ts'

const ONCE = 'Allow once'
const HOUR = 'Allow the pattern for 1 hour'
const ALWAYS = 'Always allow the pattern'
const SOFT = 'Add the pattern as a soft rule'
const NO = 'No'

const softText = (command: string, pattern: string, source: string) =>
  `\`${command}\` needs the user's request (rule \`${pattern}\`, soft, ${source}). If the user asked for this command, run it again as \`USER_APPROVED=1 ${command}\`. If not, ask the user first.`

const hardText = (command: string, pattern: string, source: string) =>
  `\`${command}\` needs the user's permission (rule \`${pattern}\`, hard, ${source}). Call \`request_permission\` with the command, a pattern that covers it, and the reason. In a subagent, report to your parent instead.`

function toolApi(now: () => number, overrides: Record<string, unknown> = {}): ToolExecutionApi {
  return {
    conversationId: 42 as ConversationId,
    callId: 'tool-call-1',
    taskId: 11 as TaskId,
    checkpoint: undefined,
    now,
    ...overrides,
  } as unknown as ToolExecutionApi
}

/** The answer text the card writes for the chosen option labels, in entry order. */
function replyFor(
  questions: readonly Question[],
  labels: readonly (string | undefined)[],
  note?: string,
) {
  const lines = questions.flatMap((question, index) => {
    const label = labels[index]
    if (label === undefined) return []
    const option = question.options?.find((candidate) => candidate.label === label)
    if (!option) throw new Error(`No option ${label} on question ${index + 1}`)
    return [`${question.ref ?? index + 1}${option.key ?? ''}. ${label}`]
  })
  if (note) lines.push(`Note: ${note}`)
  return lines.join('\n\n')
}

function answeredMessages(
  labels:
    | readonly (string | undefined)[]
    | ((request: ParkRequest) => readonly (string | undefined)[]),
  note?: string,
) {
  const parked: ParkRequest[] = []
  const dismissed: number[] = []
  const messages: Partial<MessagesService> = {
    park: async (request) => {
      parked.push(request)
      const chosen = typeof labels === 'function' ? labels(request) : labels
      return {
        status: 'answered',
        message: 7,
        answer: answerOf(request.questions, replyFor(request.questions, chosen, note), 'answered'),
      }
    },
    dismiss: async (messageId) => {
      dismissed.push(messageId)
      return messageId
    },
  }
  return { messages, parked, dismissed }
}

function recordingMessages() {
  const posts: Parameters<ParkDeps['post']>[] = []
  const messages: Partial<MessagesService> = {
    park: parkWith({
      post: async (...args) => {
        posts.push(args)
        return { id: 7 }
      },
      recorded: async () => ({ outcome: undefined, text: undefined, questions: undefined }),
    }),
    dismiss: async (messageId) => messageId,
  }
  return { messages, posts }
}

const rejection = async (promise: Promise<unknown>) => {
  try {
    await promise
    return undefined
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

const outputText = (result: ToolExecutionResult | ToolPark) =>
  result.kind === 'sleep'
    ? ''
    : (result.output ?? []).map((part) => (part.type === 'text' ? part.text : '')).join('')

const install = {
  command: 'sudo apt-get install -y jq',
  patterns: [{ command: 'sudo apt-get install -y jq', pattern: 'sudo apt-get install *' }],
  reason: 'Install jq for the build',
}

it('posts one card with the park marker and call id, and one question with the answers each entry allows', async () => {
  const { messages, posts } = recordingMessages()
  const f = await fixture({
    user: {
      cliPermissions: {
        hard: ['sudo *', { pattern: 'npm publish *', message: 'Use npm publish from CI.' }],
      },
    },
    now: () => 1_000,
    messages,
  })
  await f.open()
  expect(f.tool!.replay).toBe('safe')
  expect(f.tool!.description).toBe(
    [
      'Ask the user for permission to run a hard command that a CLI permission rule refused.',
      'Give the command, one entry for each hard command of it with the pattern you propose to keep, and the reason.',
      'The user answers a permission card: allow once, allow the pattern for 1 hour in this conversation, always allow the pattern, add the pattern as a soft rule, or no, with a note that comes back to you.',
      'The call waits for the answer. In a Codemode script it is refused. In a subagent, report to your parent instead.',
    ].join('\n'),
  )
  const schema = JSON.stringify(f.tool!.parameters)
  for (const description of [
    'The command the agent wants to run.',
    'One hard command of the call, as the refusal showed it.',
    'The proposed pattern to keep for that command; `*` matches any characters.',
    'One entry for each hard command of the call.',
    'Why the command is needed, shown on the permission card.',
  ])
    expect(schema).toContain(description)
  const input = {
    command: 'sudo apt-get install -y jq && sudo rm -rf /tmp/x && npm publish --access public',
    patterns: [
      { command: 'sudo apt-get install -y jq', pattern: 'sudo apt-get install *' },
      { command: 'sudo rm -rf /tmp/x', pattern: 'sudo rm *' },
      { command: 'npm publish --access public', pattern: 'npm publish *' },
    ],
    reason: 'Install packages and publish the release',
  }
  const result = await f.tool!.execute(
    input,
    toolApi(() => 1_000),
    context,
  )
  expect(result).toMatchObject({ kind: 'sleep', until: 1_000 + 86_400_000 })
  expect(posts).toHaveLength(1)
  const [card, options] = posts[0]
  expect(card.parked).toEqual({ task: 11 as TaskId, deadline: 1_000 + 86_400_000 })
  expect(options).toEqual({ taskId: 11 as TaskId, callId: 'tool-call-1' })
  expect(card.questions).toEqual([
    {
      ref: '1',
      kind: 'choice',
      text: 'Entry 1: allow `sudo apt-get install -y jq` with pattern `sudo apt-get install *`?',
      options: [
        { key: 'a', label: ONCE },
        { key: 'b', label: HOUR },
        { key: 'c', label: ALWAYS },
        { key: 'd', label: SOFT },
        { key: 'e', label: NO },
      ],
    },
    {
      ref: '2',
      kind: 'choice',
      text: 'Entry 2: allow `sudo rm -rf /tmp/x` with pattern `sudo rm *`?',
      options: [
        { key: 'a', label: ONCE },
        { key: 'e', label: NO },
      ],
    },
    {
      ref: '3',
      kind: 'choice',
      text: 'Entry 3: allow `npm publish --access public` with pattern `npm publish *`?',
      options: [
        { key: 'a', label: ONCE },
        { key: 'b', label: HOUR },
        { key: 'e', label: NO },
      ],
    },
  ])
  expect(card.text).toBe(
    [
      'The agent asks for permission to run a hard command.',
      '',
      'Command: `sudo apt-get install -y jq && sudo rm -rf /tmp/x && npm publish --access public`',
      '',
      'Reason: Install packages and publish the release',
      '',
      'Entries:',
      '- 1. `sudo apt-get install -y jq` with pattern `sudo apt-get install *` (hard rule `sudo *`, user settings).',
      '- 2. `sudo rm -rf /tmp/x` with pattern `sudo rm *` (hard rule `sudo *`, user settings).',
      '- 3. `npm publish --access public` with pattern `npm publish *` (hard rule `npm publish *`, user settings). Use npm publish from CI.',
      '',
      'Choose an answer for each entry. Use the note to ask for another pattern or say what to do instead.',
    ].join('\n'),
  )
})

it('asks for a built-in hard sudo command: all answers for a narrower pattern, only once or no for sudo *, and allows the saved rule', async () => {
  const replies: (readonly (string | undefined)[])[] = [[NO], [ALWAYS]]
  const { messages, parked } = answeredMessages(() => replies.shift() ?? [NO])
  const f = await fixture({ messages })
  await f.open()

  const denied = await f.tool!.execute(
    {
      command: 'sudo ls',
      patterns: [{ command: 'sudo ls', pattern: 'sudo *' }],
      reason: 'List files',
    },
    toolApi(() => 1_000),
    context,
  )
  expect(parked[0].text).toContain(
    '- 1. `sudo ls` with pattern `sudo *` (hard rule `sudo *`, built-in rules).',
  )
  expect(parked[0].questions).toEqual([
    {
      ref: '1',
      kind: 'choice',
      text: 'Entry 1: allow `sudo ls` with pattern `sudo *`?',
      options: [
        { key: 'a', label: ONCE },
        { key: 'e', label: NO },
      ],
    },
  ])
  expect(outputText(denied)).toContain('refused')

  const allowed = await f.tool!.execute(
    install,
    toolApi(() => 1_000),
    context,
  )
  expect(parked[1].text).toContain(
    '- 1. `sudo apt-get install -y jq` with pattern `sudo apt-get install *` (hard rule `sudo *`, built-in rules).',
  )
  expect(parked[1].questions).toEqual([
    {
      ref: '1',
      kind: 'choice',
      text: 'Entry 1: allow `sudo apt-get install -y jq` with pattern `sudo apt-get install *`?',
      options: [
        { key: 'a', label: ONCE },
        { key: 'b', label: HOUR },
        { key: 'c', label: ALWAYS },
        { key: 'd', label: SOFT },
        { key: 'e', label: NO },
      ],
    },
  ])
  expect(outputText(allowed)).toBe(
    'The user answered message 7.\n' +
      '- `sudo apt-get install -y jq` (`sudo apt-get install *`): added as an allow rule in user settings',
  )

  await f.close()
  await f.open()
  expect(f.refuse('sudo apt-get install -y jq')).toBeUndefined()
})

it('refuses, before any card, an entry whose command is not hard', async () => {
  const soft = recordingMessages()
  const first = await fixture({
    user: { cliPermissions: { soft: ['npm install *'] } },
    messages: soft.messages,
  })
  await first.open()
  expect(
    await rejection(
      first.tool!.execute(
        {
          command: 'npm install lodash',
          patterns: [{ command: 'npm install lodash', pattern: 'npm install *' }],
          reason: 'Install the dependency',
        },
        toolApi(() => 1_000),
        context,
      ),
    ),
  ).toBe('`npm install lodash` is not a hard command, so request_permission cannot ask for it')
  expect(soft.posts).toEqual([])

  const none = recordingMessages()
  const second = await fixture({ messages: none.messages })
  await second.open()
  expect(
    await rejection(
      second.tool!.execute(
        {
          command: 'echo hi',
          patterns: [{ command: 'echo hi', pattern: 'echo *' }],
          reason: 'Say hi',
        },
        toolApi(() => 1_000),
        context,
      ),
    ),
  ).toBe('`echo hi` is not a hard command, so request_permission cannot ask for it')
  expect(none.posts).toEqual([])
})

it('refuses, before any card, an entry with no command', async () => {
  const { messages, posts } = recordingMessages()
  const f = await fixture({ user: { cliPermissions: { hard: ['sudo *'] } }, messages })
  await f.open()
  expect(
    await rejection(
      f.tool!.execute(
        { command: '   ', patterns: [{ command: '   ', pattern: 'sudo *' }], reason: 'Nothing' },
        toolApi(() => 1_000),
        context,
      ),
    ),
  ).toBe('Pattern entry 1 has no command: give the hard command the pattern covers')
  expect(posts).toEqual([])
})

it('refuses, before any card, an entry whose pattern does not cover its command', async () => {
  const { messages, posts } = recordingMessages()
  const f = await fixture({ user: { cliPermissions: { hard: ['sudo *'] } }, messages })
  await f.open()
  expect(
    await rejection(
      f.tool!.execute(
        {
          command: 'sudo apt-get install jq',
          patterns: [{ command: 'sudo apt-get install jq', pattern: 'sudo apt-get upgrade *' }],
          reason: 'Install jq',
        },
        toolApi(() => 1_000),
        context,
      ),
    ),
  ).toBe(
    'Pattern `sudo apt-get upgrade *` does not cover the command `sudo apt-get install jq`; propose a pattern that matches it',
  )
  expect(posts).toEqual([])
})

it('refuses in a Codemode script before any card', async () => {
  const { messages, posts } = recordingMessages()
  const f = await fixture({ user: { cliPermissions: { hard: ['sudo *'] } }, messages })
  await f.open()
  expect(
    await rejection(
      f.tool!.execute(
        install,
        toolApi(() => 1_000, { callId: 'outer/1' }),
        context,
      ),
    ),
  ).toBe(
    'request_permission with a wait is not available here: a Codemode script cannot wait for the answer, so the card would have no call to resume. Call request_permission from the conversation, outside the script.',
  )
  expect(posts).toEqual([])
})

it('carries the messages refusal in a subagent', async () => {
  const refusal = 'Subagents can message only #1. Your final answer reaches it anyway.'
  const dispatch = async (): Promise<never> => {
    throw new Error(refusal)
  }
  const messages: Partial<MessagesService> = {
    dispatch,
    park: async () => dispatch(),
  }
  const f = await fixture({ user: { cliPermissions: { hard: ['sudo *'] } }, messages })
  await f.open()
  expect(
    await rejection(
      f.tool!.execute(
        install,
        toolApi(() => 1_000),
        context,
      ),
    ),
  ).toBe(refusal)
})

it('allows an exact command once, replaying its call id, and ends an unused allowance after 1 hour', async () => {
  let now = 1_000_000
  const { messages } = answeredMessages([ONCE], 'only this time')
  const f = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    messages,
  })
  await f.open()
  const exact = {
    command: 'sudo -n apt-get install -y jq',
    patterns: [{ command: 'sudo -n apt-get install -y jq', pattern: 'sudo apt-get install *' }],
    reason: 'Install jq without prompting',
  }
  const result = await f.tool!.execute(
    exact,
    toolApi(() => now),
    context,
  )
  expect(outputText(result)).toBe(
    'The user answered message 7.\n' +
      '- `sudo -n apt-get install -y jq` (`sudo apt-get install *`): allowed once\n' +
      "The user's note: only this time",
  )

  const ids = { conversationId: 42 as ConversationId, callId: 'c1' }
  expect(f.refuse('sudo -n apt-get install -y jq', ids)).toBeUndefined()
  // The once allowance covers only the exact command, not another command the pattern matches.
  expect(
    f.refuse('sudo apt-get install -y jq', {
      conversationId: 42 as ConversationId,
      callId: 'other',
    }),
  ).toBe(hardText('sudo apt-get install -y jq', 'sudo *', 'user settings'))
  expect(
    f.refuse('sudo -n apt-get install -y vim', {
      conversationId: 42 as ConversationId,
      callId: 'other',
    }),
  ).toBe(hardText('sudo -n apt-get install -y vim', 'sudo *', 'user settings'))
  expect(
    f.refuse('sudo -n apt-get install -y jq', {
      conversationId: 42 as ConversationId,
      callId: 'c2',
    }),
  ).toBe(hardText('sudo -n apt-get install -y jq', 'sudo *', 'user settings'))
  // A replay of the call that used the allowance passes again.
  expect(f.refuse('sudo -n apt-get install -y jq', ids)).toBeUndefined()
  expect(
    f.refuse('sudo -n apt-get install -y jq', {
      conversationId: 77 as ConversationId,
      callId: 'c9',
    }),
  ).toBe(hardText('sudo -n apt-get install -y jq', 'sudo *', 'user settings'))

  const unused = {
    command: 'sudo apt-get install -y curl',
    patterns: [{ command: 'sudo apt-get install -y curl', pattern: 'sudo apt-get install *' }],
    reason: 'Install curl',
  }
  await f.tool!.execute(
    unused,
    toolApi(() => now),
    context,
  )
  // An unused once allowance ends after one hour.
  now += 3_600_000
  expect(
    f.refuse('sudo apt-get install -y curl', {
      conversationId: 42 as ConversationId,
      callId: 'c4',
    }),
  ).toBe(hardText('sudo apt-get install -y curl', 'sudo *', 'user settings'))
})

it('allows each matching command for 1 hour in the asking conversation', async () => {
  let now = 2_000_000
  const { messages } = answeredMessages([HOUR], 'for the install')
  const f = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    messages,
  })
  await f.open()
  const result = await f.tool!.execute(
    install,
    toolApi(() => now),
    context,
  )
  expect(outputText(result)).toBe(
    'The user answered message 7.\n' +
      '- `sudo apt-get install -y jq` (`sudo apt-get install *`): allowed for 1 hour in this conversation\n' +
      "The user's note: for the install",
  )
  expect(
    f.refuse('sudo apt-get install jq', { conversationId: 42 as ConversationId, callId: 'c1' }),
  ).toBeUndefined()
  expect(
    f.refuse('sudo apt-get install -y curl', {
      conversationId: 42 as ConversationId,
      callId: 'c2',
    }),
  ).toBeUndefined()
  expect(
    f.refuse('sudo apt-get install jq', { conversationId: 77 as ConversationId, callId: 'c3' }),
  ).toBe(hardText('sudo apt-get install jq', 'sudo *', 'user settings'))
  now += 3_600_000 - 1
  expect(
    f.refuse('sudo apt-get install jq', { conversationId: 42 as ConversationId, callId: 'c4' }),
  ).toBeUndefined()
  now += 1
  expect(
    f.refuse('sudo apt-get install jq', { conversationId: 42 as ConversationId, callId: 'c5' }),
  ).toBe(hardText('sudo apt-get install jq', 'sudo *', 'user settings'))
})

it('saves a permanent allow or soft rule once to the project file when trusted and the user file otherwise, and applies it after opening again', async () => {
  const cases = [
    { trusted: true, label: ALWAYS, level: 'allow', file: 'project' },
    { trusted: true, label: SOFT, level: 'soft', file: 'project' },
    { trusted: false, label: ALWAYS, level: 'allow', file: 'user' },
    { trusted: false, label: SOFT, level: 'soft', file: 'user' },
  ] as const
  for (const item of cases) {
    const { messages } = answeredMessages([item.label])
    const f = await fixture({
      trusted: item.trusted,
      user: { cliPermissions: { hard: ['sudo *'] } },
      messages,
    })
    await f.open()
    const api = toolApi(() => 2_500_000)
    const source = item.file === 'project' ? 'project settings' : 'user settings'
    const outcome =
      item.level === 'allow'
        ? `added as an allow rule in ${source}`
        : `added as a soft rule in ${source}`
    const answer =
      'The user answered message 7.\n' +
      `- \`sudo apt-get install -y jq\` (\`sudo apt-get install *\`): ${outcome}`
    expect(outputText(await f.tool!.execute(install, api, context))).toBe(answer)
    // The same answer applied twice adds the pattern once.
    expect(outputText(await f.tool!.execute(install, api, context))).toBe(answer)
    const saved: JsonObject = item.file === 'project' ? await f.readProject() : await f.readUser()
    const configured = saved.cliPermissions as Record<string, unknown>
    expect(configured[item.level]).toEqual(['sudo apt-get install *'])

    await f.close()
    await f.open()
    const ids = { conversationId: 42 as ConversationId, callId: 'c1' }
    const expected =
      item.level === 'allow'
        ? undefined
        : softText('sudo apt-get install -y jq', 'sudo apt-get install *', source)
    expect(f.refuse('sudo apt-get install -y jq', ids)).toBe(expected)
    expect(f.refuse('USER_APPROVED=1 sudo apt-get install -y jq', ids)).toBeUndefined()
  }
})

it('keeps other settings and existing rules when saving a permanent rule, and uses the project or user layer for precedence', async () => {
  const save = async (project: JsonObject) => {
    const { messages } = answeredMessages([ALWAYS])
    const f = await fixture({
      trusted: true,
      user: { cliPermissions: { hard: ['sudo *'] } },
      messages,
    })
    await f.open()
    // The rule file is written after the extension opened, so the command is still hard in memory.
    await f.writeProject(project)
    await f.tool!.execute(
      install,
      toolApi(() => 1_000),
      context,
    )
    return f.readProject()
  }

  expect(
    await save({
      cliPermissions: {
        allow: ['other *', { pattern: 'other *', message: 'keep other' }],
        keep: true,
      },
    }),
  ).toEqual({
    cliPermissions: {
      allow: ['other *', { pattern: 'other *', message: 'keep other' }, 'sudo apt-get install *'],
      keep: true,
    },
  })
  expect(
    await save({
      cliPermissions: { allow: [{ pattern: 'sudo apt-get install *', message: 'keep' }] },
    }),
  ).toEqual({ cliPermissions: { allow: [{ pattern: 'sudo apt-get install *', message: 'keep' }] } })
  expect(await save({ cliPermissions: { allow: ['sudo apt-get install *'] } })).toEqual({
    cliPermissions: { allow: ['sudo apt-get install *'] },
  })
  for (const configured of ['bad', { allow: 'other *' }] as const) {
    expect(await save({ cliPermissions: configured })).toEqual({
      cliPermissions: { allow: ['sudo apt-get install *'] },
    })
  }

  // Trusted: the candidate lives in the project layer and beats a user hard rule of the same pattern.
  const trustedCard = recordingMessages()
  const trusted = await fixture({
    trusted: true,
    user: { cliPermissions: { hard: ['sudo apt-get install *'] } },
    messages: trustedCard.messages,
  })
  await trusted.open()
  await trusted.tool!.execute(
    install,
    toolApi(() => 1_000),
    context,
  )
  expect(trustedCard.posts[0][0].questions[0].options?.map((option) => option.label)).toEqual([
    ONCE,
    HOUR,
    ALWAYS,
    SOFT,
    NO,
  ])

  // Untrusted: the candidate lives in the user layer and beats an extension rule of the same pattern.
  const untrustedCard = recordingMessages()
  const untrusted = await fixture({ messages: untrustedCard.messages })
  await untrusted.open()
  untrusted.rules.register('example', [{ pattern: 'sudo apt-get install *', level: 'hard' }])
  await untrusted.tool!.execute(
    install,
    toolApi(() => 1_000),
    context,
  )
  expect(untrustedCard.posts[0][0].questions[0].options?.map((option) => option.label)).toEqual([
    ONCE,
    HOUR,
    ALWAYS,
    SOFT,
    NO,
  ])
})

const refusedLine = '- `sudo apt-get install -y jq` (`sudo apt-get install *`): refused'

it('keeps the command refused for No with a note, Dismiss, a typed answer and a timeout, and closes a timed-out card', async () => {
  const checkRefused = async (messages: Partial<MessagesService>, expected: string) => {
    const f = await fixture({ user: { cliPermissions: { hard: ['sudo *'] } }, messages })
    await f.open()
    const result = await f.tool!.execute(
      install,
      toolApi(() => 1_000),
      context,
    )
    expect(outputText(result)).toBe(expected)
    expect(f.docStore.has('cli-permissions.allowances:1')).toBe(false)
    expect(
      f.refuse('sudo apt-get install -y jq', {
        conversationId: 42 as ConversationId,
        callId: 'c1',
      }),
    ).toBe(hardText('sudo apt-get install -y jq', 'sudo *', 'user settings'))
  }

  const no = answeredMessages([NO], 'Use apt instead')
  await checkRefused(
    no.messages,
    `The user answered message 7.\n${refusedLine}\nThe user's note: Use apt instead`,
  )

  const dismissText = 'The user dismissed your question (message 7): questions 1. Entry 1'
  const dismissMessages: Partial<MessagesService> = {
    park: async (request) => ({
      status: 'answered',
      message: 7,
      answer: answerOf(request.questions, dismissText, 'dismissed'),
    }),
    dismiss: async (messageId) => messageId,
  }
  await checkRefused(
    dismissMessages,
    `The user answered message 7.\n${refusedLine}\nThe user's note: ${dismissText}`,
  )

  const typed: Partial<MessagesService> = {
    park: async (request) => ({
      status: 'answered',
      message: 7,
      answer: answerOf(request.questions, 'Do not install packages in this project', 'answered'),
    }),
    dismiss: async (messageId) => messageId,
  }
  await checkRefused(
    typed,
    `The user answered message 7.\n${refusedLine}\nThe user's note: Do not install packages in this project`,
  )

  const dismissed: number[] = []
  const timeout: Partial<MessagesService> = {
    park: async (): Promise<ParkOutcome> => ({
      status: 'timedOut',
      message: 7,
      timeoutMs: 86_400_000,
    }),
    dismiss: async (messageId) => {
      dismissed.push(messageId)
      return messageId
    },
  }
  const f = await fixture({ user: { cliPermissions: { hard: ['sudo *'] } }, messages: timeout })
  await f.open()
  const result = await f.tool!.execute(
    install,
    toolApi(() => 1_000),
    context,
  )
  expect(outputText(result)).toBe(
    'No answer came to message 7; the permission request timed out and the command stays refused.\n' +
      refusedLine,
  )
  expect(dismissed).toEqual([7])
  expect(f.docStore.has('cli-permissions.allowances:1')).toBe(false)
  expect(
    f.refuse('sudo apt-get install -y jq', { conversationId: 42 as ConversationId, callId: 'c1' }),
  ).toBe(hardText('sudo apt-get install -y jq', 'sudo *', 'user settings'))
})

it('reads notes and unmatched answers, shows the save hints, and trims an answer label', async () => {
  const replyWith = (text: string): Partial<MessagesService> => ({
    park: async (request) => ({
      status: 'answered',
      message: 7,
      answer: answerOf(request.questions, text, 'answered'),
    }),
    dismiss: async (messageId) => messageId,
  })
  const run = async (
    messages: Partial<MessagesService>,
    input = install,
    hard: string[] = ['sudo *'],
  ) => {
    const f = await fixture({
      user: { cliPermissions: { hard } },
      messages,
    })
    await f.open()
    return outputText(
      await f.tool!.execute(
        input,
        toolApi(() => 1_000),
        context,
      ),
    )
  }

  expect(await run(replyWith('1e. No\n\nNote:\tcontent'))).toBe(
    `The user answered message 7.\n${refusedLine}\nThe user's note: content`,
  )
  expect(await run(replyWith('1e. No\n\nNote: first\nsecond line'))).toBe(
    `The user answered message 7.\n${refusedLine}\nThe user's note: first\nsecond line`,
  )
  expect(await run(replyWith('1e. No\n\nNote:  spaced  '))).toBe(
    `The user answered message 7.\n${refusedLine}\nThe user's note: spaced`,
  )
  expect(await run(replyWith('1e. No\n\nNote:'))).toBe(
    `The user answered message 7.\n${refusedLine}`,
  )
  expect(await run(replyWith('Note:'))).toBe(
    `The user answered message 7.\n${refusedLine}\nThe user's note: Note:`,
  )
  expect(
    await run(
      replyWith('1c. Always allow the pattern'),
      {
        command: 'npm publish',
        patterns: [{ command: 'npm publish', pattern: 'npm publish *' }],
        reason: 'Publish the package',
      },
      ['npm publish *'],
    ),
  ).toBe(
    'The user answered message 7.\n' +
      '- `npm publish` (`npm publish *`): refused The pattern `npm publish *` cannot be saved as a permanent rule because the command would still get another level; propose a narrower pattern to save.\n' +
      "The user's note: Always allow the pattern",
  )
  const banned = answeredMessages([NO])
  expect(
    await run(banned.messages, {
      command: 'sudo rm -rf /tmp/x',
      patterns: [{ command: 'sudo rm -rf /tmp/x', pattern: 'sudo rm *' }],
      reason: 'Clean the folder',
    }),
  ).toBe(
    'The user answered message 7.\n' +
      '- `sudo rm -rf /tmp/x` (`sudo rm *`): refused The pattern `sudo rm *` is banned as a permanent rule; propose a narrower pattern to save.',
  )
  const spacedLabel: Partial<MessagesService> = {
    park: async (request) => {
      const answer = answerOf(request.questions, replyFor(request.questions, [ONCE]), 'answered')
      answer.answers = answer.answers.map((given) =>
        given.answer === undefined ? given : { ...given, answer: ` ${given.answer} ` },
      )
      return { status: 'answered', message: 7, answer }
    },
    dismiss: async (messageId) => messageId,
  }
  expect(await run(spacedLabel)).toBe(
    'The user answered message 7.\n' +
      '- `sudo apt-get install -y jq` (`sudo apt-get install *`): allowed once',
  )

  const crafted = (answer: Answer): Partial<MessagesService> => ({
    park: async () => ({ status: 'answered', message: 7, answer }),
    dismiss: async (messageId) => messageId,
  })
  const answered = (text: string, answers: Answer['answers']): Partial<MessagesService> =>
    crafted({ outcome: 'answered', text, answers })
  const withoutNote = `The user answered message 7.\n${refusedLine}`

  // A Note line at the first line is read; one that merely contains `Note:` is not.
  expect(
    await run(answered('Note: top', [{ question: 'x', status: 'answered', answer: NO }])),
  ).toBe(`The user answered message 7.\n${refusedLine}\nThe user's note: top`)
  expect(
    await run(answered('Say Note: hidden', [{ question: 'x', status: 'answered', answer: NO }])),
  ).toBe(withoutNote)
  // A Note line with no text falls through to the typed-reply text and trims it.
  expect(await run(answered('Note:   ', [{ question: 'x', status: 'unanswered' }]))).toBe(
    `The user answered message 7.\n${refusedLine}\nThe user's note: Note:`,
  )
  expect(await run(answered('  Do not install  ', [{ question: 'x', status: 'unanswered' }]))).toBe(
    `The user answered message 7.\n${refusedLine}\nThe user's note: Do not install`,
  )
  // Only an all-unanswered reply is typed text; a mixed answer carries no note from its text.
  expect(
    await run(
      answered('typed', [
        { question: 'x', status: 'answered', answer: NO },
        { question: 'y', status: 'unanswered' },
      ]),
    ),
  ).toBe(withoutNote)
  // A skipped answer, an answer with no text, and a short answer list all count as No.
  expect(await run(answered('', [{ question: 'x', status: 'skipped', answer: ONCE }]))).toBe(
    withoutNote,
  )
  expect(await run(answered('', [{ question: 'x', status: 'answered' }]))).toBe(withoutNote)
  expect(await run(answered('', []))).toBe(withoutNote)
})

it('keeps allowances after the extension opens again', async () => {
  let now = 5_000_000
  const entries = [
    { command: 'sudo apt-get install -y jq', pattern: 'sudo apt-get install *' },
    { command: 'sudo systemctl restart nginx', pattern: 'sudo systemctl restart *' },
  ]
  const { messages } = answeredMessages([ONCE, HOUR])
  const f = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    messages,
  })
  await f.open()
  await f.tool!.execute(
    {
      command: `${entries[0].command} && ${entries[1].command}`,
      patterns: entries,
      reason: 'Install jq and restart nginx',
    },
    toolApi(() => now),
    context,
  )
  await f.close()
  const next = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    docs: f.docStore,
  })
  await next.open()
  expect(
    next.refuse('sudo apt-get install -y jq', {
      conversationId: 42 as ConversationId,
      callId: 'c1',
    }),
  ).toBeUndefined()
  expect(
    next.refuse('sudo systemctl restart nginx', {
      conversationId: 42 as ConversationId,
      callId: 'c2',
    }),
  ).toBeUndefined()
  expect(
    next.refuse('sudo systemctl restart other', {
      conversationId: 42 as ConversationId,
      callId: 'c3',
    }),
  ).toBeUndefined()
  expect(
    next.refuse('sudo systemctl restart nginx', {
      conversationId: 77 as ConversationId,
      callId: 'c4',
    }),
  ).toBe(hardText('sudo systemctl restart nginx', 'sudo *', 'user settings'))
})

it('follows the allowances document through commits and starts empty without one', async () => {
  let now = 1_000_000
  const f = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
  })
  await f.open()
  expect(f.allowanceList()).toEqual([])
  const ids = { conversationId: 42 as ConversationId, callId: 'c1' }
  const command = 'sudo apt-get install jq'
  const hard = hardText(command, 'sudo *', 'user settings')
  const allowance = {
    conversation: 42,
    kind: 'pattern',
    value: 'sudo apt-get install *',
    endsAt: now + 3_600_000,
  }
  const document = (kind: string, value: unknown, conversationId = 1) => ({
    type: 'document',
    kind,
    record: { kind: 'cli-permissions.allowances' },
    conversationId,
    value,
  })
  const otherKind = {
    type: 'document',
    kind: 'change',
    record: { kind: 'other' },
    conversationId: 1,
    value: { allowances: [allowance] },
  }
  const entryChange = {
    type: 'entry',
    kind: 'change',
    record: { kind: 'cli-permissions.allowances' },
    conversationId: 1,
    value: { allowances: [allowance] },
  }
  // Changes of another type, kind, conversation or a retire do not touch the allowances.
  for (const change of [
    entryChange,
    document('retire', { allowances: [allowance] }),
    document('change', { allowances: [allowance] }, 2),
    otherKind,
  ]) {
    f.publish([change])
    expect(f.refuse(command, ids)).toBe(hard)
  }
  f.publish([document('change', { allowances: [allowance] })])
  expect(f.refuse(command, ids)).toBeUndefined()
  // A value without a list clears the allowances rather than keeping the old ones.
  f.publish([document('change', { allowances: 'bad' })])
  expect(f.refuse(command, ids)).toBe(hard)
  expect(f.allowanceList()).toEqual([])
})

it('follows the layered cliPermissions.banned setting and bans equal or broader patterns, not narrower ones', async () => {
  const labels = (posts: Parameters<ParkDeps['post']>[]) =>
    posts[0][0].questions.map((question) => question.options?.map((option) => option.label))

  const defaults = recordingMessages()
  const first = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    messages: defaults.messages,
  })
  await first.open()
  await first.tool!.execute(
    {
      command: 'sudo ls && sudo apt-get install jq',
      patterns: [
        { command: 'sudo ls', pattern: 'sudo *' },
        { command: 'sudo ls', pattern: 's* *' },
        { command: 'sudo apt-get install jq', pattern: 'sudo apt-get install *' },
      ],
      reason: 'Check the defaults',
    },
    toolApi(() => 1_000),
    context,
  )
  expect(labels(defaults.posts)).toEqual([
    [ONCE, NO],
    [ONCE, NO],
    [ONCE, HOUR, ALWAYS, SOFT, NO],
  ])

  const user = recordingMessages()
  const second = await fixture({
    user: {
      cliPermissions: {
        hard: ['sudo *', 'npm publish *'],
        banned: ['npm publish *'],
      },
    },
    messages: user.messages,
  })
  await second.open()
  await second.tool!.execute(
    {
      command: 'sudo ls && npm publish',
      patterns: [
        { command: 'sudo ls', pattern: 'sudo *' },
        { command: 'npm publish', pattern: 'npm publish *' },
      ],
      reason: 'Check the user value',
    },
    toolApi(() => 1_000),
    context,
  )
  expect(labels(user.posts)).toEqual([
    [ONCE, HOUR, NO],
    [ONCE, NO],
  ])

  const project = recordingMessages()
  const third = await fixture({
    trusted: true,
    user: {
      cliPermissions: {
        hard: ['sudo *', 'npm publish *'],
        banned: ['npm publish *'],
      },
    },
    project: { cliPermissions: { banned: ['sudo *'] } },
    messages: project.messages,
  })
  await third.open()
  await third.tool!.execute(
    {
      command: 'sudo ls && npm publish',
      patterns: [
        { command: 'sudo ls', pattern: 'sudo *' },
        { command: 'npm publish', pattern: 'npm publish *' },
      ],
      reason: 'Check the project value',
    },
    toolApi(() => 1_000),
    context,
  )
  expect(labels(project.posts)).toEqual([
    [ONCE, NO],
    [ONCE, HOUR, ALWAYS, SOFT, NO],
  ])
})

it('names request_permission and the subagent rule in a hard refusal', async () => {
  const f = await fixture({ user: { cliPermissions: { hard: ['npm publish *'] } } })
  await f.open()
  const refusal = f.refuse('npm publish --access public', {
    conversationId: 42 as ConversationId,
    callId: 'c1',
  })
  expect(refusal).toBe(hardText('npm publish --access public', 'npm publish *', 'user settings'))
  expect(refusal).toContain('request_permission')
  expect(refusal).toContain('In a subagent, report to your parent instead.')
})

it('resumes request_permission through the shared park helper, waiting again before an answer and returning the answer after one', async () => {
  const posts: Parameters<ParkDeps['post']>[] = []
  const messages: Partial<MessagesService> = {
    park: parkWith({
      post: async (...args) => {
        posts.push(args)
        return { id: 7 }
      },
      recorded: async () => ({ outcome: undefined, text: undefined, questions: undefined }),
    }),
    dismiss: async (messageId) => messageId,
  }
  let now = 3_000_000
  const f = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    messages,
  })
  await f.open()
  const fresh = await f.tool!.execute(
    install,
    toolApi(() => now),
    context,
  )
  expect(fresh).toMatchObject({
    kind: 'sleep',
    until: now + 86_400_000,
    signals: [{ signal: 'messages.question-answered', key: '7' }],
  })
  expect(posts).toHaveLength(1)
  const card = posts[0][0]
  expect(card.parked).toEqual({ task: 11 as TaskId, deadline: now + 86_400_000 })
  expect(posts[0][1]).toEqual({ taskId: 11 as TaskId, callId: 'tool-call-1' })
  const checkpoint = (fresh as ToolPark).checkpoint

  // A restart before the answer waits again on the same deadline and posts no second card.
  const waiting = await f.tool!.execute(
    install,
    toolApi(() => now + 10, { checkpoint, readSignal: async () => undefined }),
    context,
  )
  expect(waiting).toEqual(fresh)
  expect(posts).toHaveLength(1)

  // A restart after the answer returns the result and applies the answer.
  const answer = answerOf(card.questions, replyFor(card.questions, [ONCE]), 'answered')
  const resumed = await f.tool!.execute(
    install,
    toolApi(() => now + 10, {
      checkpoint,
      readSignal: async () => ({ kind: 'value', value: answer }),
    }),
    context,
  )
  expect(outputText(resumed)).toBe(
    'The user answered message 7.\n' +
      '- `sudo apt-get install -y jq` (`sudo apt-get install *`): allowed once',
  )
  expect(posts).toHaveLength(1)
  expect(
    f.refuse('sudo apt-get install -y jq', {
      conversationId: 42 as ConversationId,
      callId: 'bash-1',
    }),
  ).toBeUndefined()
})
