# Supercoordinator

This optional extension supplies the standing coordinator. Its default standing name is `ultimate`, so its address is
`@ultimate`. Other extensions read the role through `SubagentsApi.coordinator`. They do not use the name directly.
The standing coordinator is not the branch coordinator that runs each branch
([Coordinators and starters](../../docs/architecture/conversations-and-branches.md#coordinators-and-starters)).

## What it owns

- The `ultimate` persona in `agents/ultimate.md`.
- The `subagents.workflow` provider: the standing name, on-demand start, and the saved binding.
- The `supercoordinator.binding` document, which keeps the last bound conversation ID.
- The passive branch question notes: a reactor and the `board.notice` task (`questions.ts`, `notice.ts`).
- The `lineage.branch-starter` provider, which links a branch started without a starter to @ultimate.
- The `messages.workflow` provider: @ultimate is the primary conversation, sees every user question with the settle
  hint, settles one for the user, and gets the agent instructions with the branch lines.
- The `supercoordinator.ultimate-row` contribution to `sidebar.header`: @ultimate's row with its state, subagent
  fold and `conversations.under-row` rows. It claims the coordinator's conversation through `conversations.listed`.
- The desktop wordmark, **Talk to @ultimate** (`subagents.ultimate`, `mod+0`), and **Debug with @ultimate** (`ErrorReport`).
- The count of questions for the **Views** button on a phone.

The standing persona describes a way of working. It handles small requests directly and chooses when to use branches.
It points to the owners of optional procedures instead of including those procedures in its instructions.
See [coding workflow](../coding-workflow/README.md), [project memory and recall](../memory/README.md),
[message decisions](../messages/skills/message-decisions/SKILL.md),
[failed-run recovery](../watchdog/README.md#recover-a-failed-run), and [maintenance](../self/README.md).

## Defaults

An explicit project or user `defaultDestination` takes precedence. If neither setting exists, the active provider
supplies its standing address. Without the provider, there is no implicit default.

## Branch question notes

`lineage` emits `coding-workflow.branch-question-asked` and `coding-workflow.branch-question-resolved`. The
events carry IDs and an outcome, not text. The reactor reads the bounded message log for the text. If a message was
pruned, the note names only the message ID and the outcome. A note is a passive write. It does not start or steer a
model turn. Without a bound coordinator, the reactor writes nothing and creates no conversation.

### Branches started without a starter

`startBranch` without `starter` asks the `lineage.branch-starter` point for the branch's starter in the forking
commit. This extension answers with the conversation that the standing index binds to `ultimate`, read from the
document, and the branch records it as `Started.by`. It reads the document and does not call
`SubagentsApi.coordinator`, because that call reads the conversation table after the fork's first table write and
throws `ReadAfterWrite` (ULT-64.2). Any lookup during a branch start, after the fork writes, must avoid such a read.
Without a bound conversation it answers none, and it never opens one: the branch then has no starter. Disabled, it
links nothing. The marker that lineage leaves in the source conversation does not name the link; `Started.by` does.

### User input in a branch

When the user types directly in a branch, its starter gets a passive note: “The user wrote in #id.” Inputs that
share a run share one note. It goes to the recorded starter, not necessarily to @ultimate, and starts no turn.

## Disable, removal, and re-enable

If you disable or remove the extension, the persona, address, shortcut, and notes are not available. The history stays
readable. An explicit `@ultimate` address fails and does not go to another conversation.

If you enable the extension again, an explicit open restores the last bound conversation, also after a rotation.
Startup does not create the conversation. The reactor resumes from its saved cursor. A pending `board.notice` task writes
only if its saved recipient still holds the role.
