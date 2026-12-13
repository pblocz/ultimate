Lineage gives a project its branches, its notes and its memory. A branch forks a conversation for one feature or fix
and starts from its own prompt. Notes carry news between conversations without waking them. The project memory is kept
in conversation 1 and outlives every branch.

## Concepts

- **Branches.** A branch forks its source conversation at an entry and gets its prompt and images as its first input.
  A plain reset follows the fork, so the branch's model context holds only its instructions and its own prompt. The
  entries it forked stay in storage and stay readable. `lineage.branch` on the branch records `{ from, at, intent }`:
  the source conversation, the entry it forked, and the prompt. The branch is named by its starter's title (one line,
  at most 60 characters), else by the prompt's first 80 characters, until its summary names it.
  A source conversation gets one display-only `lineage.branched` entry, `{ branch, at, intent, images? }`. It is the
  only marker of the start, its model never sees it, and the branch does not store its own start.
  Agents start branches with the coding workflow's `branch` tool; there is no action.
  A branch does not need a worktree or a Git repository: lineage only forks. A caller that wants its branch isolated
  gives it a worktree in the forking transaction through `ultimate.persona-application`
  (`extensions/coding-workflow/README.md`).
- **Landings.** Each `workspaces.landed` event leaves one note in conversation 1, through a `lineage.landing-note`
  task. The task emits `lineage.noted` when the note is there. The note has `source: 'lander'`, with `at`, `sha`,
  `base`, `target`, `commits`, `paths`, `divergence`, `lander`, and the submit-time `summary`, `feature` and `title`
  when the landing has them. Its text names the `#N/at` breadcrumb and `Diverged: …` (also "None"). It leaves the
  submit-time summary out of the model text, because that summary is often stale. A landing that conversation 1
  submits itself gets no note. Its card shows the landing's time, `18:07`, at the right end of the landed line, with
  the full date and time in its tooltip. Concluding the branch and waking its starter is the lander's
  (`extensions/workspaces/README.md`).
- **Notes.** `note { to, text }` writes a `lineage.note` in conversation `to` without waking it; its model reads
  `Note from #N: …` with its next input. Note cards use the `--note` theme token.
- **Notify.** `notify { id, wake? }` waits until the target and its subagents are idle, then delivers `#id finished ·
  <title>` with its last own answer (at most 1500 characters): as a follow-up (`lineage.finished`), or with
  `wake: false` as a note. Calling again for the same id replaces the pending request; an answer already delivered
  waits for the target's next one.
- **Prompt.** A branch is told the conversation it forked and its intent. It is told that the project memory is kept
  in conversation 1 and is read with `memory`, and how to follow `#conversation/entry` breadcrumbs with
  `ultimate.entries(id)` and `ultimate.search()`. Other top-level conversations get the lookup guidance only; owned
  conversations such as subagents get nothing.
- **Compaction.** The `compact` tool runs the harness's compaction on the caller's conversation: older entries are
  summarized, recent entries stay verbatim, and `instructions` guide the summary. A branch's summary keeps its intent
  and its progress: decisions, changed files, verification, and what remains. The summary that lineage writes for
  @ultimate ends with the project memory. To correct a decision, change the project memory instead. Subagents keep
  Pi's default.

## Project memory

`lineage.memory` on conversation 1 (`MemoryDoc` in `refs.ts`) holds up to 150 memories (`MEMORY_LIMIT`) by slug
(`^[a-z0-9][a-z0-9-]{0,47}$`): `{ kind: 'decision' | 'fact' | 'lesson', line, body, source?, updated }`, `line` one line
of at most 120 characters, `body` at most 2000, `source` a `#<conversation>/<entry>` breadcrumb. Every conversation of
the project reads this one memory.

- **Writing.** Every write goes through `applyMemoryOps` (`memory.ts`) as an all-or-nothing batch of
  `{op:'add', slug, kind, line, body, source?}`, `{op:'update', slug, …}` and `{op:'delete', slug}`, and it writes
  conversation 1. The deferred `remember {ops}` tool is the standing `ultimate` agent's only.
  User-only `forget {slug}` deletes one; `LineageApi.remember` serves other extensions.
- **Reading.** `memory {read?}`, offered to every agent, returns the index, one
  `slug [kind] — line (updated YYYY-MM-DD)` per memory, or with `read` one memory's body and source.
- **Landings.** Each landing (not one from conversation 1 itself) distils the project memory once, in a background
  task of conversation 1, and asks the summary model for memory ops: the landing note, the submitter's summary
  (`conversations.subject`) and every memory. It defaults to no ops, prefers updates to near-duplicates, deletes or
  rewrites what the landing replaced, and merges at the cap. Without a summary model nothing happens; a refused
  answer is asked once more, then left as a notice. The landing itself never fails on it.

Record durable decisions, facts, and lessons with `remember`, not with a `note` to @ultimate. Do not copy live settings or catalogue data into memory. If `codemode` is offered, use `ultimate.entries(id)` and `ultimate.search(text)` to read a conversation when you need its history.

On the first input in a project, record its purpose, commands, architecture, and current state as one `project-overview` memory if project memory is available. Keep the user's instructions verbatim. Split long instructions across numbered memories if necessary. Record relevant user preferences separately. Write one batch. If a batch is refused, correct it before you retry.

When `compact` is offered and the context is large or a phase ends, request compaction with any details to preserve. Then end the turn.

The **Memory** surface (`MEMORY_SURFACE` in `ui.tsx`, opened from the project bar's brain in the sidebar) shows the
project memory grouped into Decisions, Facts and Lessons, newest first, with a filter, the count, and the
`MemoryHeader` point. A row expands to its body and source; its trash icon calls `forget`. `useOpenMemory(slug?)`
and `MemoryChip` open it on one memory.

### Memory review

Use this procedure when the user asks for a project memory review. Ordinary chat does not require project memory.

The first memories are written by @ultimate with `remember` on its first input in a project. Later, a review branch @ultimate
starts reads the memory, the project context, old conversations, the code and `git log`, and fact-checks each memory:
still true, outdated (with evidence) or contradicted by a later decision. It proposes new ones with their source and
date. It never writes memory. It lists the add, update and delete ops, each with a short reason, and asks the user with `ask_user` which ops to apply. It sends the approved ops as a `Decisions:` block with `conclude {text, wake: true}`. @ultimate applies them with one `remember` batch.

## Actions

- `recent {limit?, types?}` → `ProjectEvent[]` (`types.ts`): the newest events of conversation 1, newest first
  (default 3, at most 20), only of `types` when given: landings
  `{ sha, base?, commits, feature?, title?, from?, compare? }`, other notes, new branches and compactions, each with
  `entry` and `at`. With a GitHub `origin`, `compare` is the DiffsHub URL of `<base>...<sha>`. The sidebar's Landed
  section shows the landings.
- `forget {slug}` (above).

## Service and events

`host.need(LineageApi)` (`api.ts`, with the `Branch` and `MemoryDoc` documents):

- `branch({ from, prompt, at?, title?, images?, model?, thinkingLevel?, deliver?, receipt?, cwd?, setup? }, ctx)` →
  `{ id }`. `cwd` is the folder the branch works in (default: the project root). `receipt: { taskId, callId }` makes it
  replay-safe. `deliver: false` leaves the first input to the caller (the branch tool sends a message with
  `reply: false`). `setup(tx, id)` runs in the forking transaction, after the fork and before the branch's first
  input: a caller that wants its branch isolated applies that there, through `ultimate.persona-application`. Lineage
  forks and knows nothing about worktrees.
- `leaveNote(to, text, source?)` writes a note in conversation `to` without waking it.
- `remember(ops, ctx, now?)`: one memory batch, written in conversation 1; `memoriesOf(ctx)` reads the project memory.

The forking commit emits `lineage.branched` `{ id, from, at, intent, title? }` (`Branched` in `api.ts`); a landing
note that reached conversation 1 emits `lineage.noted` `{ submission }` (`Noted`).

## UI

The user talks to @ultimate in its own conversation (its row in the coding workflow's project tree; on phones, the
top-bar button); it reads the project memory and starts coordinator branches. A branch's header and System lanes
label it `branch · coordinator`. There is no manual creation page.

The conversation that a branch forked from shows the start as a quiet divider, `Branched → #<branch>`, which opens
the branch. It renders the `lineage.branched` entry and is never a model message. A received note, a finished
conversation and the wake-up after a compaction render as their own quiet cards.
