## Durability

Conversations, tool calls, subagents, and documents are committed to SQLite (`$ULTIMATE_HOME/state.sqlite`, default
`~/.ultimate/projects/<name>-<hash>/`) before anything is shown. A restart or crash resumes the run from its last checkpoint. A tool declared
`replay: "safe"` reruns after a crash; any other interrupted tool reports "interrupted" to the model. Make a tool
replay-safe only if a rerun cannot do harm, and store decisions in `api.memo()`.
Every `replay: 'safe'` declaration needs a preceding reason comment, enforced by `ultimate/replay-safe-reason`.

Each folder keeps its own conversations in that central projects directory. Homes describe themselves with `project.json` and debounced `conversations.json`; `host.projects()` (or `ultimate.projects()` in codemode) lists these manifests and live supervisor URLs without opening another project's SQLite.

Durable events (`host.emit`, see the [events guide](extensions/events.md#durable-events)) are entries of one ownerless
conversation, titled Events, that never runs and is left out of conversation lists (open it by id); the root's `ultimate.events` document records its id and each reactor's
cursor, and `ultimate.event-feed` the latest 100 for the browser. An event commits with the change it describes, and a
reactor's cursor with its handler's writes, so those writes happen exactly once; effects outside the transaction are at
least once and must tolerate a rerun.

The web SDK's `useUiState(key, initial)` stores shared durable UI state; scroll positions and drafts stay in the browser.
The host owns `ultimate.ui` on the root conversation, persisted in SQLite and copied as of the fork entry.

## Stored data and compatibility

These rules apply when a change moves, renames or removes a part that stored data. They keep every existing project
and transcript readable with no migration.

- **Keep stored names.** Document kinds, entry kinds, event names and task kinds keep their name after their code moves
  to another extension. Examples: `messages` writes `lineage.note` entries, `conversations` writes `lineage.woken`, and
  `lineage` emits `coding-workflow.branch-started`. A browser UI state key can move to its new owner when the task
  records the decision.
- **Rename code names.** Tokens, action refs, point names and facet ids follow their new owner. Add no alias and no
  fallback for the old name.
- **Never delete stored history.** A removed feature leaves its entries and documents in place. An old tool call still
  shows as a tool card, and an entry of a removed kind shows as the core's unknown-entry block (ULT-95.6).
- **Write no migration for a retired shape.** A stored record of a shape that the code no longer accepts does nothing
  and does not break its surface. One notice names it (ULT-95.4).
- **Add no backfill.** A record from before a change shows no new value and no empty place for it (ULT-90).
- **Change live data through the owner's action.** A one-off data change goes through the extension's own action,
  never through a hand edit of `state.sqlite` (ULT-95.1).
