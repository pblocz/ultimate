Delegate bounded work to child conversations with `subagent`, configure them from Markdown agent definitions, and run standing agents. The full app adds @ultimate through `supercoordinator`.

[Kinds of conversation](../../docs/architecture/conversations-and-branches.md#kinds-of-conversation) says when to use a subagent, a standing agent or an ordinary chat, and when to use a branch instead.

## Default destination

`SubagentsApi.defaultDestination()` reads the address configured in [settings](../../docs/settings.md). It does not start a resident or submit input. `defaultConversation()` looks up the existing conversation without opening one. A caller can pass its transaction to this lookup. An explicit user action or an existing delivery path can still open a named resident when needed. Child creation and parent reports do not use this setting.

## The `subagent` tool

- `start {agent, task, background?, fork?, isolate?}` starts a child from a definition and returns its answer
  (foreground) or its id (background). Child ids are conversation ids.
- `message {id, text, steer?}` steers a busy child, or queues a follow-up with `steer: false`.
- `wait {id}` returns the latest answer; `list` shows your children.
- `stop {id}` stops the child's current work and pending reporters, even before its run starts. With worktree support,
  it lists the paths left uncommitted in the child's worktree; nothing is committed or deleted.
- `land {id}` fast-forwards a worktree child's commits into your checkout; `discard {id}` removes its clean, idle
  checkout and keeps its branch. Both use `subagents.child-operations`, provided by [workspaces](../workspaces/README.md).

Every child belongs to an independent background anchor: foreground is a waiting style, not ownership, and stopping the
parent does not stop its children. A foreground start, message or wait returns the answer when ready, or yields on
queued steering while the child keeps running; it then returns status text and the child's id, and you message, stop
or wait again. Follow-ups do not wake waits; steering and other children's answers do.

Each start or message creates a reporter that delivers the answer once, including after a restart. Undelivered answers
steer the current run at its next tool-round boundary, or start a run when the parent is idle. Before each request, a
reminder lists running children and inputs waiting to start. Answers say `Returned model: provider/model`, read from
the stored assistant message.

- **No answer.** A turn with no text, or one that stopped as `aborted` or `error`, is not an answer: the parent gets
  `[subagent <id> failed: ended its turn without an answer]` (foreground: `… Message it to continue.`), and nothing
  retries.
- **Provider errors and interrupted runs** belong to the [watchdog](../watchdog/README.md): up to four retries, after 1, 5,
  15 and 30 minutes, for temporary provider errors, else a `watchdog.failure` card to the parent. A run that a restart cut off
  (`interrupted`, `restart_limit`) is never retried. A later answer (a watchdog retry, or someone typing `continue` in the
  child) is delivered as a normal report, once.
- **Answers without a reporter.** The answer to the parent's one-way message, or to its reply to the child's own
  question, is reported too, or an idle parent would never wake.

Children get `subagent` only when their definition lists it in `tools`; each parent owns only its direct children.

### Agents made on the fly

`start {label, task, family? | model?, thinking?, tools?, instructions?, isolate?}` without `agent` makes a child from
the call; nothing is written to disk. It gets a short neutral base (one task, no delegating or pushing, report
evidence) plus `instructions`; the parent's tools or the `tools` subset, never `subagent`; `family`, else the parent's
model; and no automatic summaries. When worktree support is present, a child that may `edit` or `write` uses a
worktree by default. Without that support, it uses the shared workspace. Read-only means leaving those two out;
bash stays read-only only by instruction, as for `scout`. A family or model the call names must have a login here and
never falls back; the error lists the usable families.

`label`, `family`, `model` and `thinking` also apply over a named `agent`, for example a worker on the review family;
`tools` and `instructions` need `agent` left out. The root's `subagents.runs` document (`RunsDoc`, `{ [childId]:
{ model?, adhoc? } }`) records each start's model and whether it was made on the fly; the sidebar and call card show
`label · model` with a wand for those.

### History forks

`fork: true` gives the child the parent's visible history up to the call, and the task as its first new input.
Everything else (definition, model, tools, isolate) works as for a fresh child. It costs more than a fresh child; the
prompt cache usually covers the shared prefix.

### Isolates

An isolate is where a child's tools run. The `isolate` argument overrides the definition's setting. `"none"` uses
the parent's directory. If neither the call nor the definition specifies isolation, the optional
`ultimate.persona-application` provider can choose a default. `workspaces` does this for writable ad hoc children.
Without a provider, an omitted requirement uses the parent's directory. An explicit `"worktree"` fails before the
child is created if no provider accepts it.

For `"worktree"`, [workspaces](../workspaces/README.md) prepares a checkout from the parent's committed HEAD and runs
the project's `isolates.worktree.setup` commands. Isolation sets the working directory. It is not a sandbox:
absolute paths can still reach other checkouts.

## Definitions

A definition is Markdown with YAML frontmatter (parsed by Pi's `parseFrontmatter`); the body is the instructions. It is
the profile both subagents and automations run with, turned into a child's configuration by `createChild`
(`children.ts`) and `definitionAgent` (`lib/agents.ts`). `lib/agents.ts` reads `agents/` in Ultimate's clone, then
enabled extensions' `agents/` folders, then `~/.ultimate/agents/`, then the project's `.ultimate/agents/`; a later file
overrides by name. Definitions are reread on
every start, and editing one does not change the build id.

Fields (others are errors):

- `name`, `description`: required.
- `family`: the model family it runs on; the default family runs on the parent's model. Change a family's model in the
  Settings page's **Agents & model families** section.
- `model`: a pin, `provider/id`, a fuzzy id or name, optionally with `:thinking` (Pi's `resolveCliModel`; custom models
  go in Pi's `models.json`). Unknown models are errors; a pin whose provider has no login here is skipped.
- `thinking`: a Pi thinking level; overrides a model suffix.
- `tools`: a YAML list, a subset of the parent's. Omitted: the parent's tools minus `subagent`. `[read, bash,
  subagent]` opts into bounded delegation. Tool lists select tools; they are not a shell sandbox. A child of the
  `subagent` tool, and a definition whose tools include `branch` or `subagent`, also get `agent_message`.
- `deferredTools`: the deferred tools it loads: a deferred tool is not offered to the model until a definition names
  it. With a `tools` list, a name here is offered as if the list named it; without one, it is the definition's only way
  to load a deferred tool, apart from an overlay's `addTools`.
- `denyTools`: tool names removed from `tools` or the inherited ones; unknown names are ignored.
- `skills`: skill names to list in the prompt. Omit the field for all available skills, or set `skills: []` for none.
  An overlay replaces the list. The field does not restrict direct file access or `/skill:` commands.
- `isolate`: `none` or `worktree`. `resident: true` makes it a standing agent.
- `summaries: false` turns off automatic titles, summaries, reply activity lines and tree abstracts for its
  conversations; explicit summary calls still work ([conversations](../conversations/README.md)).
- `title`, `icon`, `tint`: a standing agent's display name (its `@name` stays its address) and mark, a
  [lucide](https://lucide.dev/icons) icon name and one of `violet`, `blue`, `green`, `amber`, `red`, `pink`, `teal`,
  `grey`.
- `addTools` marks an **overlay** (below).

**Overlays.** A later file with `addTools` (`[]` when it only changes settings) extends the earlier definition of its
name instead of replacing it: its settings override, its `addTools`, `deferredTools` and `denyTools` join the earlier
lists, and its body is appended under `## User additions` or `## Project additions`. An overlay that sets `tools`, or
has no earlier definition, fails to parse. So `addTools: []` with `title: Atlas` renames @ultimate in one project, and
`addTools: []` with `model` pins one agent, the exception to families. Its `addTools` and `deferredTools` both name the
deferred tools that load, whether the base has a `tools` list or not. The setup check warns about user or project
files that replace a built-in whole.

**Shipped definitions:** `scout` stays in the global `agents/` folder. `supercoordinator/agents/` ships `ultimate`.
`lineage/agents/` ships `coordinator`, and its `branch-work` skill lives in `lineage/skills/`. `coding-workflow/agents/`
ships `worker`, `designer`, and `reviewer`. A disabled owner removes its definitions from later discovery.

**Review team.** The shipped `reviewer` reviews alone on the `review` family. Add `reviewer-<name>.md` definitions and
it leads them instead: it starts every one in parallel and returns one merged verdict, like this repository's
`.ultimate/agents/reviewer-*.md`. Leaves need tools within the lead's (`read`, `bash`, `subagent`).

### Editing definitions

The right panel's **Agents** tab (`overview.tsx`) lists every definition under the model family it runs on (each family
line edits its model, thinking and caps in place; see "Model families" in the models README), then those that pin a
model, then invalid files with their errors. A definition's **move** menu puts it on another family. Clicking one, or
New, opens its config view (`definitions.tsx`): description, model, thinking, tools, isolate, standing agent, automatic
summaries, and the instructions with a preview. The Tools field has the `inherit all` switch and three checklists:
**Tools** (the ordinary tools of the main conversation), **Deferred tools** and **Denied tools**. Deferred tools
always shows. While `inherit all` is on, the Tools checklist hides and Denied tools shows; while it is off, Denied
tools hides and the Tools checklist shows. With `inherit all` off, a `denyTools` list in the file still applies: its
tools show unticked in the Tools checklist, ticking one removes its deny entry, and Save keeps the list that the file
has although the control is hidden. A name that its list does not know shows ticked in error colour, so it can be
unticked. Save validates as discovery reads and writes nothing when that fails. Save writes `tools`, `deferredTools`
and `denyTools` in the frontmatter.
Built-ins are never written: saving one writes an override to the project's `.ultimate/agents/` (only once the
project's setup is local) or `~/.ultimate/agents/`; deleting an override restores what it shadowed. Over a definition
an overlay extends, Save writes an overlay holding only what differs; a change an overlay cannot express (removing a
base tool, dropping a `deferredTools` or `denyTools` entry the base sets, rewriting the base instructions) is refused.
Duplicate starts a new definition from the shown one.

Another extension opens a config view with `events.emit('subagents:open-definition', { name })` (`''` for a new one)
and hears `subagents:definition-closed { name }` when it closes. Codemode's `ultimate.agents()` lists every definition
with its source, path and fields.

## Personas

A persona is an agent definition selected for an ordinary conversation. A new ordinary chat starts with the core's
default persona `assistant`. The core ships it in `agents/assistant.md` and names it in the create path of
`server/conversation-host.ts`, as `lineage` names `coordinator` for a branch. The reason is that `branch` and
`remember` are deferred tools, and a new chat needs the `branch` tool to start a branch. The definition loads `branch`
and `remember` and denies `workspace`. `definition: null` in a create request and **No persona** give no persona. A
`configure` request that omits `definition` keeps the current persona. A user or project `assistant.md` replaces the
built-in definition, and an overlay with `addTools` extends it.

There is no second format or registry: the **Persona** button (`persona.tsx`, in the composer toolbar of conversations
labelled `chat`) lists the definitions from `definitions` and calls `api.configure({ definition })`, or
`{ definition: null }` for none. The server applies the definition as for a child, in one commit
(`server/conversation-configuration.ts`): instructions, tools, model, thinking and summaries, with the same
discovery, overlays, scope precedence and trust. The selection is recorded in the `Profile` document
(`ultimate.agent-profile`, `ProfileDoc` in `refs.ts`), which children and standing agents already use.

- **Model choices.** A preset or model choice keeps the definition and its tools. A preset or model in the same
  request as the definition wins over the definition's model. On an existing chat, a definition that names no
  `model`, `family` or `thinking` keeps the chat's model, thinking level and preset; so does **No persona**.
- **Refusals.** The server refuses a change during a run, on a conversation that is not a chat, and on an isolated
  conversation. A definition that needs worktree isolation fails when that support is absent; nothing changes.
- **Refresh.** When a chat or standing agent takes typed input, the prompt extension refreshes only the selected
  definition's instructions (`extensions/prompt/README.md`). Model, thinking and tools stay as chosen. Forks and
  children keep what they started with. If the definition is gone, the conversation keeps its configuration and
  shows a notice.

Existing conversations keep their stored configuration; nothing migrates.

## Standing agents

A `resident: true` definition is a standing agent: one ownerless conversation in the project directory (whatever its
`isolate`), shown in the sidebar header's standing agents group as `@name`. It starts on the default model and the root's thinking
level, then keeps what is chosen in it; a refresh changes model or thinking only where the definition pins them. A
standing agent whose definition is gone is retired, once every definition parses: its conversation stays readable as an
ordinary one.

**Clear conversation** on a standing agent (`replaceStanding`, or the `clearConversation` action) creates a fresh
conversation and moves the `@name` address to it in one transaction. The old conversation keeps its history and its
`agent` label, re-enables automatic summaries (unless the definition sets `summaries: false`), and requests a summary so
the summary model replaces its `@name` title with one naming what it was about. The label records how a conversation
started, not whether it is standing now: read the `Standing` document for that.

The composer's New pill offers this clear wherever Clear conversation applies: on the current conversation of a
standing agent and on an ordinary chat, never on a branch, a thread, conversation 1 or an old conversation of a
standing agent. Send uploads attached images first; with text or attached images in the draft, it clears the standing
conversation, moves the `@name` address to the fresh conversation, sends the text and uploaded image references as its
first message, and opens it. An image-only New draft submits empty text with its images; without images the submit call
stays unchanged, and the fresh conversation's model image limits refuse over-limit images with the model's message. On
an ordinary chat, the fresh chat keeps the persona, model and thinking. With an empty draft, Send clears and opens the
empty fresh conversation in Normal. On both, the old conversation keeps its history in the sidebar. The New pill also
has a pin toggle to its left: with the toggle on, Send creates and pins an ordinary chat with the draft instead, and
does not clear the standing agent or move its `@name` address.

## Sidebar and points

`subagents` contributes `subagents.standing` to `sidebar.header`: the standing agents group with each standing row, the
subagent fold under it and the `conversations.under-row` rows. It claims those conversations through
`conversations.listed`. A standing row shows an idle agent's unseen answer as a solid amber corner dot on its agent
tile, with the `New answer` label, while its state word stays as it is. The shared `StandingRow` (`rows.tsx`) decides
it from the conversation and the seen record and unseen rule from `conversations`, so @ultimate's row and the standing
agents group both show it. A shown row, a row with a seen answer or no seen record, a working row and a `waits on you`
row keep their present dot and word. The subagent fold under a conversation row is a component of this extension: it shows the
child count, unfolds the conversation's children and each child's own subagents, and keeps its fold state in
`ext.conversations.expanded`. Its default-open mode starts open with one-line rows for every descendant; its `N` is
the number of one-line child rows it hides including descendants. That mode records the chats the user hid in
`ext.conversations.subagentsHidden`. Its branch mode, used under In flight branch rows, shows all working subagents
and fills the remaining visible rows up to 3 with the most recently active other subagents as one-line rows. A fold
appears only when it hides at least 2 rows. The trigger reads `Sub-agents · N`, where N is the hidden rows, and sits
after the visible rows; opening shows the hidden rows below it, and the open state is kept in
`ext.conversations.expanded`. A child's isolated-checkout icon comes through the `subagents.child-isolated` point,
which `workspaces` fills.

## Contract

`host.want(SubagentsApi)` (`api.ts`):

- `residents(ctx)` → `{name, description}[]`, read fresh.
- `standing(name, ctx)` creates or returns the standing conversation and reconfigures it from the current definition;
  unknown and non-resident names fail with the available names. The `standing {name}` action does the same.
- `replaceStanding(name, expected, ctx)` moves `@name` from conversation `expected` to a fresh one and returns its id.
  It fails with a conflict when `@name` no longer points to `expected`.
- `coordinator(ctx, tx?)` → `{name, id?}` of the active standing coordinator, or `undefined` without a
  `subagents.workflow` provider. It reads the binding and never opens or wakes a conversation. Use it for permissions
  and role checks; use `standing` or the `openCoordinator` action only for an explicit open.
- `refreshStanding(ctx)` retires standing agents whose definitions are gone and updates the `subagents.coordinator`
  document. A provider calls it when it starts or stops.
- `createChild(…)`: used by automations to start a run from a definition.

The optional `subagents.workflow` provider names the coordinator and can keep a binding of its own. `restoreBinding`
gives a previous conversation back when the address has no live binding. `saveBinding` records the current one in the
same transaction as an open, a replacement, or a refresh. `supercoordinator` also fills `lineage.branch-starter`, so a
branch that a start leaves without a starter is linked to the standing coordinator.

The `Standing` document (kind `ultimate.standing-agents`, on `ROOT_CONVERSATION_ID`) maps names to conversation ids.
`ultimate.subagents` holds each conversation's children and actions. Each child's `ultimate.metadata` has `label` (the
definition's name) and `title` (its task).

Each conversation configured as an agent emits `subagents.started` (`Started` in `refs.ts`) in its creating commit:
`{ id, agent, model?, thinking?, parent?, kind }`, `kind` `child` (a subagent or automation run), `standing` (a new
standing conversation; refreshes emit none) or `branch` (emitted by lineage).

Actions for the **Agents & model families** section of the Settings page:

- `definitions` returns the definitions (without instructions), files that failed to parse, the main conversation's
  model, thinking and tools, the user and project folders, and whether the project's setup is local.
- `definition {name}` returns the one that applies, its source, path and raw file, the scopes with a file of that name,
  and a later file of that name that fails to parse.
- `saveDefinition {name, scope: "project" | "user", frontmatter, instructions, create?}` validates and writes
  atomically (`create` refuses an existing name); `deleteDefinition {name, scope}` removes a user or project file.
- `standing {name}` opens a standing conversation.

## Transcript

- A `subagent` call renders the agent, task, the child's workspace branch and state, whether it works, its answer, and
  "open #id".
- Instructions to a child and reports from it are stored as `subagents.instruction` and `subagents.report` inputs and
  render as compact cards with the sender and a **Source** button; message bodies show in full. The transcript's
  input strip reads them through the core `InputSummary` point (`ultimate.inputSummary`): the sender as its card
  names it, the brand fill and edge, the colored label, the 14 px bot icon and the plain body.
- Source and Open add a header **Return** button back to where you came from. The core `ultimate:reveal-entry
  {conversationId, entryId, toolCallId?}` web event reveals a row at the top of the view without auto-follow pulling
  it back.
- Queued instructions and reports above the composer show sender, kind, steer or follow-up, a preview, Source and
  cancel.
- Showing a child makes the composer steer, follow up and stop that child; the header leads back to main.

To try it: start an instance, accept its project setup, ask it to delegate a small task to a worker, and use the
card's Open button.
