The optional `coding-workflow` extension holds the coding rules that ordinary messages and child agents do not need.

It is enabled by default in the full application, but it is not in the core tier. Ordinary conversations, child agents,
messages, and schedules continue to work when this extension is absent.

## What it owns

- The `branch` and `conclude` tools and coordinator selection. `conclude {text?, wake?}` ends a branch's turn and stops its work, including subagents, reporters, and previews. Text goes to the starter as a passive note unless `wake: true`. A branch with no starter concludes the same way, and its text goes nowhere. A later input resumes the branch. To follow up on a concluded branch's work, the starter messages it instead of starting a new branch.
- The `board.route` drain. It finishes old pending tasks without sending text.
- The branch question events in `shared/branch-questions.ts`. They carry IDs and an outcome, not text.
- The `workspaces.branches` extension point that the Lander uses.
- The `coding-workflow.branch-settings` point, the branch's settings document and the `coding-workflow.branch-started`
  event ([Branch settings](#branch-settings)).
- The optional `coding-workflow.branch-starter` point (`BranchStarter` in `api.ts`), which names the starter of a branch
  that `startBranch` starts without one ([Branches without a starter](#branches-without-a-starter)).
- Permission for the coordinator to settle questions for the user. It reads the role through `SubagentsApi.coordinator`.
- Side-chat notes, and extra automation escalation messages when a coordinator is active.
- The bundled `coordinator`, `worker`, `designer`, and `reviewer` definitions in `agents/`.
- The Branch composer mode (`branchmode.tsx`): in the standing coordinator's own composer, the core's mode switch offers
  Branch after Normal and Side chat. `branchFolders` lists the project root and the existing folders from `folders`.
  If another folder is available, the toolbar shows a drop-down with Project root selected by default.
  If the list fails, the drop-down shows the error and Send uses the project root.
  Enter calls the user-only `startBranch {text, starter, path?, family?, thinkingLevel?, settings?}` (`start.ts`) with
  the coordinator's conversation as `starter`. It passes `path` only for a folder other than the project root.
  The action starts a branch of the starter's tree, else of the project's only root, as the `branch` tool does
  (`coordinatorOf`, `configureCoordinator` in `branch.ts`), configured in the forking commit through lineage's `setup`,
  with the text as the user's own first input, and answers once that input is admitted; the composer then opens it.
  `Started.by` is the coordinator, which hears the branch's questions and landing. While Branch is chosen, the model
  and thinking controls show what `branchDefaults` resolves (the coordinator's family, or the one chosen) and change it
  for that draft only, through models' `ModelTargetPoint`; @ultimate's own settings stay as they are.
  `startBranch` and `branchDefaults` do not read the call's conversation: the browser sends one with every call.

The optional `supercoordinator` extension owns the `ultimate` persona, its standing address, the passive question and user input notes,
and the title-bar entry points. Without it, branches, questions, and explicit messages to the recorded starter still work.

The `messages` extension keeps the web action names. Its thin handlers call `messages.workflow` only after the current
permission checks. When the workflow is absent, these actions fail before they change state.

## Branch messages

`branch` starts a branch with `reply: false`. Final answers stay local. Use `agent_message` to ask for a decision and
`agent_message {re}` to answer it. Use `note` for progress and for the report before `workspace submit`. The landing
concludes the branch and wakes its starter with the card. Without a landing, use `conclude {text, wake: true}` to finish
and wake the starter with the result. The watchdog can wake the starter when a branch goes quiet.

## Branches without a starter

The lineage `Branch` document marks a branch, not the starter record (`Started.by`): the record only names who gets
told. A branch with no starter keeps every branch behaviour. It shows in the branches section, `conclude` concludes it,
its questions to the user put a pointer in @ultimate's conversation through `supercoordinator`, and the watchdog gives
it the stale card. Its prompt keeps the lines that name nobody: the user decides, the conversation with the user stays
in the branch, and `conclude` ends it. Only the quiet wake and the lines that name the starter need one.

`startBranch {text, starter?}` takes `starter`, a conversation ID. It can name a top-level conversation; a side chat
gives its main conversation, as the `branch` tool records it. A missing conversation, a root and a subagent are refused
with an error, before the fork. Without `starter`, the branch forks the project's only root, and the optional
`coding-workflow.branch-starter` point (`BranchStarter`) names its starter in the forking commit, in lineage's `setup`:
`starter(tx)` reads only documents, because the fork has already written a table, and opens no conversation.
`supercoordinator` implements it with @ultimate's bound conversation. Without a provider, or without a bound
conversation, the branch has no starter. The tally line names only a `starter` that the call gave: "started by" is
absent for a branch started without one, also when the point links it.

## Where a branch runs

Starting a branch is an agent strategy; a checkout is a development strategy. `branch` asks for isolation through
`ultimate.persona-application` (`shared/persona-application.ts`) with the `branch-start` kind, inside lineage's forking
transaction: the fork, the coordinator configuration and the checkout commit together, or not at all. The requirement
comes from, in order:

1. the call's `isolated`: `true` is `worktree`, `false` is `none`;
2. the coordinator definition's `isolate` setting;
3. the provider's default.

`workspaces` gives an omitted requirement a worktree when the project can be isolated, and otherwise leaves the branch in
the shared folder with the note `Shared folder: <reason>`. The tool result says where the branch runs
(`Branch #12 started in a worktree; …`, or `in the shared folder: Isolation needs a Git repository`), and its card shows
the same. An explicit `worktree` never falls back: without a provider it fails with `Worktree isolation is not available`
before anything is written, and in a folder that cannot be isolated it fails with that reason. `isolated: false` keeps a
branch in the shared folder, also in a Git project. A side chat's branch follows the same rules and names its mode in the
note it leaves in main.

`path` names the folder a branch works in, resolved against the project root (`~/` and absolute paths too); without it,
the project root. Lineage forks the branch with that folder as its `cwd`, and the persona point receives that folder, so
isolation happens in the folder's own repository: a subfolder
of the project's repository gets a checkout of the project, opened in that subfolder; a submodule or another repository
gets a checkout of that repository, its own lander and its own landing. The project's settings guide every branch: the
project's `folders` setting (`docs/settings.md`) lists the folders outside the project root that a branch can name, and
gives the setup, checks and push of a repository other than the project's. A folder outside the project root that
`folders` does not hold, or a path that is not a folder, fails before anything is written. The result names the folder
when it is not the project root: `in a worktree of src`, `in the shared folder src: <reason>`.

This extension does not need `workspaces`: a shared branch has no `workspace` tool, no submit step and no landing, and
finishes with `conclude`. Without it, `setupGit` fails with `Enable workspaces to set up Git`, and
`workspaces.branches`' `submitting` answers `false`.

## Branch settings

Other extensions add optional parameters to a branch start through the `coding-workflow.branch-settings` point
(`BranchSettings` in `api.ts`). Several extensions can register, one entry for each key:
`register({ key, text, parse, apply? })` returns a remover, and a second registration of a key throws. Register in
`host.onOpen`, so the entries exist before the harness resumes interrupted calls, and call the remover in `host.onClose`.
The list lives in a host resource, so a reload of this extension keeps it; a harness release empties it, and each
`onOpen` registers again. A remover called after that does nothing.

`branch {settings: {task: 'ULT-1'}}` and `startBranch {text, settings}` take the values by key. The `settings`
parameter's description lists each registered entry as `<key>: <text>`, written on each agent resolution by a wrap of
the tool; without entries it says that no settings are available. A start runs in this order:

1. A key that no extension registered fails the call with `Unknown branch setting: <key>`, before anything is written.
2. Each entry's `parse` gets the value from the call, before the fork and outside its transaction. It returns the value
   to record, or throws and the call fails with its message. The tool memoizes the parsed values, so a rerun of the
   call after the fork does not parse again.
3. In the forking transaction, after the coordinator configuration: an entry removed since its `parse` fails the start
   with `Unknown branch setting: <key>`. Else the parsed values go to the branch's `coding-workflow.settings` document
   (`BranchSettingsDoc`), each entry's `apply` runs, and `coding-workflow.branch-started` (`BranchStarted`,
   `{ branch, settings }`) is emitted. A throw from `apply` rolls back the whole start.

`apply` runs after the fork's first table write, so it can use only documents and `emit`: a table read throws.
`parse` can read external state, such as a task in a ledger. Put writes to external state in a `host.react` reactor on
`BranchStarted`, after the fork commits. Do not make those writes in `parse` or `apply`.
A start without settings writes no document and emits no event. The result names the raw values after the mode,
`Branch #12 started in a worktree; settings: task ULT-1; message 5 sent.`: a string as it is, another value as compact
JSON, several keys separated by `, `. The branch card shows them on one muted line under its header.

## Prompt and skills

`conduct.ts` supplies coding principles and shared-checkout advice outside ordinary chat trees.
It follows the existing `chat` label through ownership and history parents; it adds no new conversation identity.
Owned children get the principles but not the top-level checkout advice, as before.
The existing `coding_workflow` section still follows the `branch` tool.

The standing agent and the coding roles use `branch-work`, `coding-execution`, `coding-review`, and `ui-preview-round` on demand.
The standing agent uses `how-ultimate-works` on `onboarding.start` and `walkthrough.start`.
It uses `integrate-ultimate` and `adopt-ultimate-setup` for project setup when needed.
Ordinary chat does not run the coding tour.
They live under `skills/` here. Disabling the extension removes them from later discovery.
User and trusted project skills can override them by name.

Use [`branch-work`](skills/branch-work/SKILL.md) for branches for any long or interactive task: briefs, assessment, delegation, and the report. Its code-only steps cover worktree submission and UI preview.
Use [`coding-execution`](skills/coding-execution/SKILL.md) for implementation, design, and verification.
Use [`coding-review`](skills/coding-review/SKILL.md) for review scope, evidence, and verdicts.
Use [`ui-preview-round`](skills/ui-preview-round/SKILL.md) for preview checks and approval.

Definition tests check the overlay order and retained role text. The branch-start process tests check the instructions
and configuration applied to a branch.

## Boundaries

Generic extensions must not import this extension's implementation. They use the optional points declared below them:

- `messages.workflow` in `extensions/messages/api.ts`.
- `subagents.workflow` in `extensions/subagents/api.ts`.

The stored `board.started` document stays in `messages/api.ts`, so old records keep their kind and fields.

The web app runs without this extension and the coding modules. `test/e2e/ordinary-web.test.ts` proves it in Chromium:
it serves the real web shell from a copy without `workspaces`, `lineage`, `coding-workflow` and `supercoordinator`.

## Coding onboarding

The generic `onboarding` extension keeps the Get ready dialog, the Extensions panel, project trust and the `setup` tool.
This extension provides the coding parts through `onboarding.workflow` (`OnboardingWorkflow`, `onboarding/api.ts`;
`onboarding.ts` here): starting onboarding with `@ultimate`, the walkthrough, help for the project and Git cards, the
Git isolation reason and `setupGit`. The `onboarding` actions `start`, `walkthrough`, `help`, and `choose` for the Git
card keep their names and user-only checks; without this extension they fail before they change state.

In the browser (`onboarding.tsx`) it provides the Start here card above `@ultimate`'s composer, the Git setup card
(`SetupCard`), the start and help calls (`SetupWorkflow`), the **set up git** status-line reminder (`NoGit`), the
walkthrough command and the `onboarding.start` entry card. These keep their stored state and entry kinds.

## Web UI

`web.tsx` adds the coding UI through slots and the generic points:

- The project tree in the `sidebar` slot at order 100, below the ordinary conversations (`sidebar.tsx`), and the
  `Seen` overlay that records seen answers.
- Through `workspaces`: the isolation badge and landing details on child cards (`ChildBadge`, `ChildResult`).
- Through `messages`: the Lander's name (`AgentName`).

The tree below is this extension's `sidebar.tsx` and the files it uses (`rows.tsx`, `root.tsx`, `landed.tsx`,
`lander.tsx`, `landings.ts`, `landing-mark.tsx`, `listed.ts`, `section.tsx`, `work.ts`, `ultimate.tsx`). The coordinator's
row appears only while `supercoordinator` provides the role. Rows under
`@ultimate`'s come from the sidebar's `sidebar.under-ultimate` point. The conversations that `sidebar.unlisted` names
(the ordinary chats, side chats) are left out of every list here (`listed.ts`).

## Project tree

Every standing agent's row leads with its mark (conversations' `AgentMark`): a small tinted tile with a glyph — a brand
`U` for @ultimate (the title bar's wordmark, or its definition `title`'s first letter), a green merge for the lander,
its definition's `icon` and `tint` for any other resident, else a bot — with a presence dot in its corner (pulsing
brand while it works, pulsing green while it lands, amber while it waits on you). Then its display name (its
definition's `title`, else the ULTIMATE wordmark for @ultimate, `Lander`, or the name capitalised) with `@name` small
and muted. The same mark sits in the title bar's button and before standing senders in chat bubbles.

The **project** heads the tree: its path from home (or `<project> #<worktree>`, the full path on hover) with a quiet
`History #id` on the right, and its root's **Memory** row under it, as one block. Clicking the path opens the root's
History, the project's read-only tally. A chevron before the path folds the block to that one row (folded by default,
kept in `ext.conversations.projectOpen`); folded, a quiet brain and memory count on the right of the path row opens
Memory instead.

The sidebar also stands beside lineage's Memory surface, so rows open conversations through the sidebar's `useShell`,
which brings the Agent surface back; beside Memory no conversation row is highlighted, the Memory row (or the folded
block's brain) is.

@ultimate has its own section below the project: its row shows `working`, `idle` or an amber
`N waiting on you` (reply-enabled messages to you still waiting on your answer, plus one for its current final
answer when that asks you questions), and the age of its latest
message. Clicking it opens @ultimate on the Agent surface through `subagents.openCoordinator`, also before
its conversation exists. Below it, an Agents group lists the lander first, then the other ownerless top-level
conversations that the `Standing` document points to, by ID. The `agent` label alone does not pin a row: after
**Clear conversation** the old conversation keeps the label and moves to Earlier. These rows are never concluded or
hidden and show no summary or feature. A lander has its own two-line row (`lander.tsx`): its mark, `Lander` and the
folder it serves in mono (`/repo/src` for the submodule's lander, nothing for the project's own), then the age of its
latest landing and its menu; below, its state (`landing`, `working` or `idle`), `queue N` while submissions wait, and at
the right the toggle of what it landed. While one of its submissions lands, its word is `landing` in `text-success` and
its mark's dot pulses in the same green; otherwise it keeps the state's colour. Other agents show `working` or `idle`
and the age. Their menu only compacts the context; they are never renamed, cleared or concluded.

`supercoordinator` adds the desktop title bar's ULTIMATE wordmark (`titlebar.brand`), which opens @ultimate.
The sidebar has the @ultimate row and the Inbox row. The @ultimate row turns amber when questions wait, and the Inbox row shows the count.
On a phone, the **Views** button also shows the dot and count when questions wait, and a green `bg-success` dot at the
top-right of its grid icon for a landing: it pulses (`animate-pulse-dot`) while a submission lands, and stays fixed for
a landing since the user last opened the phone's sidebar. Opening that sidebar counts every landing as seen and clears
the fixed dot; a landing that arrives after it closes brings the dot back. The mark comes from the `ultimate.landingMark`
point, which this extension provides from the lander queue and the landings the workspaces index keeps (`landing-mark.tsx`).
To open @ultimate on a phone, use its row in the sidebar.
See [Surfaces](../../docs/extensions/surfaces.md) for the phone menu and swipe.

Every section of the sidebar folds the same way (`Section`, `section.tsx`): a quiet mono heading with a chevron and
a count bubble, open by default, its fold state kept per section in `ext.conversations.closedSections`; the Scheduled
section of the `sidebar.top` slot draws the same heading. Top to bottom:

- **Project**: the chevron, the path, opening History, and the Memory row (or, folded, its brain count).
- **@ultimate**, then the **Agents** group: the landers first, each with what it landed folding under its row, then
  other standing agents.
- **Landed**, under each lander row: the landings that lander made of every root (lineage's
  `recent {id, types: ['landed'], limit: 20}`), newest first, all landings of one feature folded into one row: its
  feature tag (its title when it has none), `×N` when it landed more than once, the commits summed, and the age of the
  newest. A landing's note records its lander (`lander` on the `landed` event), so each list holds only that lander's
  landings and a landing that recorded none is in no list. Clicking the row opens the branch that landed
  it (the landing's `from`), else the root at its landing note. The commit count opens the range in Review when the
  group's landings follow each other on the target (else plain), with the DiffsHub compare as a small ↗ for a single
  landing (`CommitCount` from workspaces). The first five show; `+N more` unfolds the rest
  (`ext.conversations.landedAll`, keyed by the lander). Landings are read again whenever a root's token count changes, which every new
  entry does. A lander that landed nothing has no toggle and no list. The toggle sits on the row's second line, beside
  the conversation button rather than inside it, so a click folds the list without opening the conversation; the fold
  is `landed:<id>` in `ext.conversations.closedSections`, so two landers fold apart.
- **Memory** (inside the project block): one row per root (`MemoryRow`, `root.tsx`) with a brain mark, the brief's size (what every new branch
  starts from; the whole context's while it has no memories) and its memories counted by kind (`4 decisions · 5 facts
  · 3 lessons`). Clicking it opens lineage's **Memory** surface, grouped into decisions, facts and lessons (empty
  until @ultimate remembers something), and the row shows selected while it is open. The project path above it opens the root's tally, the browsable history (every
  branch, abstract and landing). The row has no menu; a root is never renamed, cleared or concluded here.
- The `sidebar.top` slot: background work that optional extensions contribute without the sidebar importing them,
  automations' **Scheduled**, up to five compact rows with `+N more`, and its own
  bottom rule. Each hides while it has nothing active.
- **In flight · N** (`InFlight`, `root.tsx`): every open branch of every tree, newest input first. A branch is open
  until it is concluded or it landed after its latest input (the lander's results, or a root landing note from it;
  a landed branch that gets new work is open again). Each shows its title, its feature tag, a state (`submitted` or
  `landing` while the lander has it, the working phase while it works, amber `awaiting @ultimate` while a
  reply-enabled message it sent @ultimate is open, red `failed`, else `idle`) and its age; clicking opens it, and its `…` menu is the same as an Earlier row's (Rename, Compact
  context, Conclude with the pending-work check). A branch
  with a worktree also shows its work so far on a quiet line below (workspaces' `progress`): `N commits` not yet on
  its target, opening `branch:<name>` in Review, and `+ N edits` (uncommitted changed paths), opening
  `uncommitted:<id>`. A fresh worktree, or a branch without one, shows nothing. All rows are read in one call, again
  only when an agent commits (`coding-tools.committed`), a worktree's state changes or a branch's run starts or ends;
  never on a timer. Its subagents follow, one line each at any depth (`SubagentLine`, `rows.tsx`): their mark, role
  and `#id`, and their state word, with the latest activity on hover.

Landed branches and older conversations that are neither roots nor branches live in the collapsed "Earlier · N" group,
above "Concluded · N". There, branches nest under their source (`branchOf.conversationId`), with a hairline guide
and one indent per depth; siblings sort by latest input. Isolated rows carry a short `#<conversationId>` badge;
Workspace details in their menu opens Info's Workspace section. The shown row is highlighted, also while one of its
subagents is shown. Each row has its title (or `#id` for shared rows, `Untitled conversation` for isolated rows)
and the time of its latest message (`now`, `5m`, `3h`, `2d`,
then a date). Its leading mark pulses while it or any of its subagents works, and is solid when an answer arrived
since you last looked at it. Actual foreground tasks and live run boundaries determine Working, not the potentially
lagging title/timestamp list.
A solid purple dot means an unread reply, not ongoing work; only the pulsing dot means working.

Every row reads one state from messages’ `conversationState`, the same the System surface shows: working;
**waits on you** (@ultimate or a branch with an open question to the user);
**awaiting @ultimate** (amber question mark, never on a subagent: an open reply-expected message the conversation sent
the primary agent); **done** (green check, subagents only: it answered, and its answer went to its parent);
**failed** (red cross: its latest input ended unanswered); else idle. Working includes queued input. Standing rows,
the In flight list (after the lander's submitted/landing) and the System lanes show the same state. Nothing
here is a model's opinion of a reply.

A conversation with genuinely owned children has an expandable Sub-agents group; a listed root shows none, since a
root runs no turns and its children predate its tally (they stay reachable by link and search). Rows show the recorded agent role/name,
its state (Working, Done, Failed or Idle, as above), and a brief what-it-did description of its latest reply.
During new work, an old activity is labeled Last reply.
A row switches to its child, highlights selection and keeps the top-level summary visible. History forks are not
invented delegation edges. Expansion is persisted in `ext.conversations.expanded`; buttons support keyboard access.

@ultimate starts coordinator branches; there are no manual creation commands or isolation preferences. The sidebar
header names the project's path (`<project> #<worktree>` in a branch checkout), the full path on hover; Info's first
section lists the checkouts.
Conclude releases clean, fully landed checkouts, including owned subagent checkouts. Uncommitted files,
unlanded commits, and busy checkouts are kept.
Info's Workspace section shows checkouts read-only.

Hovering a branch's row (In flight, Earlier, Concluded) for a moment opens its summary history (conversations'
`SummaryHistory`, in `summaries.tsx`): the latest summary first, older ones below with their time, in a list capped in
height that scrolls inside, also with ↑/↓ while the row has focus. It reads the conversations `summaries` action only
when it opens. Standing agents, roots and subagents have no summary, so their rows get none; touch devices have no
hover and show none.

On hover or focus, a row's `…` menu offers Rename (inline; also on double-click; Enter or leaving the field saves,
Escape cancels, and after either key focus returns to the row), Compact context (keeps the gist and frees context;
disabled while the conversation works), and Conclude. Before concluding, the UI calls workspaces `pending {ids}`.
When a conversation or its subagents have uncommitted files or unlanded commits, a confirmation dialog names the
work and explains that its checkout is kept until the work lands or is discarded. Otherwise it concludes at once.
Concluded rows and their branches/subagents sit in a collapsed "Concluded · N" group at the bottom.
Resume brings them back. Any input that starts a run in a concluded conversation (typed input, a message or
reply, a subagent report, an automation's message) resumes it and its concluded ancestors in the commit that places
the input, through the patched `GenerationTask.beforeInput` hook. Notes and other writes start no run and resume nothing.
Concluding the shown subtree shows another live conversation when one exists.

Commands, under Conversations: `conversations.summary-model` ("Summary model…", see [Summary model](../conversations/README.md#summary-model)). The UI state keeps concluded
ids in `ext.conversations.concluded` and, in `ext.conversations.seen`, the latest answer time seen per top-level
conversation; a conversation not recorded there counts as seen.
