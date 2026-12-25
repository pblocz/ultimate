# Subagents

A subagent is a child conversation that a parent starts with the `subagent` tool. It works on one bounded brief and
gives one answer to its parent. [Kinds of conversation](architecture/conversations-and-branches.md#kinds-of-conversation)
says when to use a subagent and when to use a branch. `extensions/subagents/README.md` gives the full contract.

## When to delegate

Use `subagent` to delegate bounded research, reconnaissance, review, or isolated implementation. Check the results
before you use them.

The behaviour of the branch coordinator is in `extensions/lineage/agents/coordinator.md`.

## Start and control a child

- **Start from a definition.** `start` with `agent` starts a child from that agent definition.
- **Start without a definition.** When no definition fits, `start` without `agent` makes a child from `label`,
  `family` or `model`, `thinking`, `tools` and `instructions`. Ultimate does not write this definition to disk. The
  sidebar shows the child with a wand, its label and its model (see `extensions/subagents/README.md`).
- **Child IDs.** `start`, `message`, `wait`, `stop` and `list` use child conversation IDs. `message` steers a busy
  child.
- **Foreground calls.** A foreground call returns the answer of the child. When steering is queued for the parent, the
  call returns early, and the child continues.
- **Stop.** A new child continues when its parent stops. Use `stop` on the child to stop it. `stop` lists the files
  that the child left uncommitted in its worktree.
- **Answers.** An answer that the parent did not get yet steers the active run of the parent at its next tool-round
  boundary. When the parent is idle, the answer starts a run. This also applies to the answer to a one-way `message`
  that the parent sent to the child.
- **Delegation.** By default, a child cannot delegate. A child keeps the `subagent` tool and extension only when its
  definition lists `subagent` in `tools`. The tool subset of the parent still applies.

## Failures

A `watchdog.failure` card reports a provider failure of a child, or a run of the child that restarts cut off. The card
gives the error and the last step. The watchdog retries a temporary provider error automatically before it sends the
card ([watchdog](../extensions/watchdog/README.md)). The answer of a successful retry arrives as a normal subagent
report.

When you get the card, check the child before you send it a message to continue. If the user must act, ask @ultimate.

## Agent definitions

An agent definition is a Markdown file with YAML frontmatter. `extensions/subagents/README.md` lists the frontmatter
fields.

### Where definitions live

Ultimate reads definitions from these folders, in this order:

1. `agents/`.
2. The `agents/` folder of each enabled extension.
3. `~/.ultimate/agents/`.
4. `.ultimate/agents/` in the project root.

A later file wins over an earlier file of the same name. Ultimate reads the definitions again at every start. The
**Agents & model families** section of the Settings page lists them under the model family that each one runs on.

### Overlays

A later file with `addTools` is an overlay. An overlay extends the earlier definition of its name. It does not replace
it:

- It can override any setting, such as `model` or `thinking`.
- It adds tools with `addTools` and denied tools with `denyTools`.
- It appends its body to the instructions.
- It never replaces the instructions or the `tools` list.

### Tools

- `tools` is an optional YAML list that selects tools of the parent. Without it, the definition gets the tools of the
  parent.
- `deferredTools` is a YAML list of the deferred tools that the definition loads. With `tools`, a name in this list is
  offered as if `tools` named it. Without `tools`, this list is the only way to load a deferred tool. A deferred tool
  that a definition names is offered only to the conversations configured from that definition.
- `denyTools` is a YAML list of tool names. Ultimate removes them from the `tools` list or from the inherited tools.
- An overlay adds its entries to the `deferredTools` and `denyTools` lists of the earlier definition.
- Ultimate ignores an unknown tool name and gives no error.

### Automatic summaries

`summaries: false` turns off the automatic summary model for every conversation that the definition configures. The
conversation then gets no generated title, sidebar summary, reply activity or spawn refresh. An explicit
`askSummaryModel` call still works. Standing agents and the lander also have automatic summaries off. Use
`summaries: false` for an agent whose conversations are temporary or keep a fixed title.

### Model families

A shipped definition names a model family, not a model, for example `family: fast` (see "Model families" in
`extensions/models/README.md`). The shipped definitions use these families:

| Definition    | Family    |
| ------------- | --------- |
| `ultimate`    | `default` |
| `coordinator` | `default` |
| `reviewer`    | `review`  |
| `worker`      | `fast`    |
| `scout`       | `tiny`    |
| `designer`    | `design`  |

A `model` in a definition pins it to one model. When you move an agent to another family in the **Agents & model
families** section, Ultimate saves its definition. For a built-in definition, it saves an overlay.

## Standing agents

A definition with `resident: true` has one standing conversation in each project. The subagents service reaches it, and
`subagents.standing` shows it in the sidebar header's standing agents group.

## Personas

The agent definitions are also the personas of ordinary conversations. A new ordinary chat starts with the core's
default persona `assistant`, a definition in `agents/assistant.md`. The core names it in the create path of
`server/conversation-host.ts`, as `lineage` names `coordinator` for a branch. A new chat needs the `branch` tool, so
the definition loads the deferred tools `branch` and `remember` and denies `workspace`. `definition: null` in a
create request and **No persona** give none. A user or project `assistant.md` replaces the built-in definition, and an
overlay with `addTools` extends it.

The user selects a persona with the **Persona** button of the composer. The button applies all fields of the
definition in one commit. A typed input later refreshes only the instructions. A change of model preset or model
keeps the persona and its tools. See "Personas" in `extensions/subagents/README.md`.

## The review team

Every review goes through one `reviewer`. When a `reviewer-*` definition exists, the shipped `reviewer` leads the team:
it starts each `reviewer-*` in parallel and returns one merged verdict. When no `reviewer-*` definition exists, the
`reviewer` reviews alone. To add a reviewer, add a `reviewer-<name>.md` file. This repository has three in
`.ultimate/agents/`.
