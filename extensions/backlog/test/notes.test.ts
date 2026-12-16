/**
 * The landing audit's findings note and the close note go through `MessagesApi.leaveNote`, so they work while no
 * `lineage` provider is present.
 */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { Tx } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import type { NoteSource } from '@ultimate/ext/messages/api.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { LandingGateContext } from '@ultimate/ext/workspaces/api.ts'
import { apis } from '@ultimate/test/helpers.ts'
import { keepFindings } from '../audit.ts'
import type { AuditReport } from '../refs.ts'
import * as backlog from '../server.ts'

type NoteCall = { to: number; text: string; source?: NoteSource }

/** A host whose `MessagesApi` records each note, and which has no `LineageApi` provider. */
function fake() {
  const notes: NoteCall[] = []
  const provided = new Map<string, unknown>([
    [
      MessagesApi.name,
      {
        leaveNote: async (to: number, text: string, source?: NoteSource) => {
          notes.push({ to, text, source })
          return to
        },
      },
    ],
  ])
  const host = {
    ...apis(provided),
    harness: () => ({
      commit: async (work: (tx: Tx) => Promise<unknown>) =>
        work({
          doc: async () => ({}),
        } as unknown as Tx),
    }),
    notice: () => {},
  } as unknown as ExtensionHost
  expect(host.want(LineageApi)).toBeUndefined()
  return { host, notes }
}

it('leaves the audit findings note and the close note through MessagesApi with no LineageApi provider', async () => {
  const { host, notes } = fake()
  const report: AuditReport = {
    task: 'T-1',
    audit: 42,
    findings: [{ subject: 'Criterion 3', reason: 'The test is missing.' }],
  }
  const gate = {
    submissionId: 'sub-1',
    conversationId: 7,
    sourceEntry: 3,
  } as LandingGateContext
  await keepFindings(host, report, gate, context)
  expect(notes).toHaveLength(1)
  expect(notes[0].to).toBe(7)
  expect(notes[0].text).toContain('Task audit #42 of T-1 passed with findings:')
  expect(notes[0].text).toContain('Criterion 3')
  expect(notes[0].source).toEqual({ from: 42, requestId: 'backlog.audit-note:sub-1' })

  const closeNoteTask = (
    backlog as unknown as {
      closeNoteTask?: (host: ExtensionHost) => {
        definition: {
          phases: {
            deliver: (
              task: { input: Record<string, unknown> },
              runtime: { conversationId: number; commit: (work: () => unknown) => Promise<void> },
              ctx: typeof context,
            ) => Promise<void>
          }
        }
      }
    }
  ).closeNoteTask
  expect(closeNoteTask).toBeDefined()
  const CloseNote = closeNoteTask!(host)
  await CloseNote.definition.phases.deliver(
    { input: { branch: 9, task: 'T-1', submission: 'sub-2', note: 'Task T-1 closed.' } },
    {
      conversationId: 2,
      commit: async (work) => {
        await work()
      },
    },
    context,
  )
  expect(notes).toHaveLength(2)
  expect(notes[1]).toEqual({
    to: 9,
    text: 'Task T-1 closed.',
    source: { from: 2, requestId: 'backlog.close-note:sub-2' },
  })
})
