import { defineExtension, section } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { conductSections } from './conduct.ts'
import { route } from './route.ts'

export default function codingWorkflow(host: ExtensionHost) {
  return defineExtension({
    name: 'coding-workflow',
    tasks: [route()],
    sections: [
      // Ordinary chats and the conversations that work for them keep the neutral prompt.
      ...conductSections(host),
      // Agents that can start coding branches get the coding workflow text; a fork keeps its source's tools.
      section('coding_workflow', (input) =>
        input.agent.tools.some((tool) => tool.name === 'branch')
          ? `For coding work, build, verify, and report. Put project-specific tools, panels, agents, and skills in ${input.env?.cwd ?? input.agent.cwd ?? host.projectRoot}/.ultimate/, and personal ones in ~/.ultimate/. A branch keeps its context after it concludes: to follow up on its work, message it with agent_message; the message resumes it. Start a new branch only for independent work.`
          : undefined,
      ),
    ],
  })
}
