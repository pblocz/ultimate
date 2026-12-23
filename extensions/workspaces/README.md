# Workspaces

An isolated conversation gets its own Git checkout. Coordinator branches are isolated by default when the project can be
isolated, and stay in the shared folder when it cannot. Uncommitted source changes are not included.

- `ultimate.persona-application` (`shared/persona-application.ts`) applies `isolate: worktree` for ordinary chats and
  child starts. An explicit `isolate: none` stays shared. For an ad hoc child that can write, this provider defaults
  to a worktree. For a `branch-start` without a requirement it makes a checkout when the folder can be isolated, and
  otherwise creates nothing and answers `Shared folder: <reason>`, which the caller reports. It adds the checkout
  instructions and queues the existing `workspaces.prepare` task in the caller's transaction. It preserves the checkout
  instructions when `prompt` refreshes a persona.
- `subagents.child-operations` (`extensions/subagents/api.ts`) supplies child status, the stop report, land, and
  discard. `subagents` still checks ownership and protects against replay.
- `ProjectLabel` names a branch checkout `<project> #<conversation>` in the title bar.
- `AgentName` names a lander in message cards: its conversation title without the `@`, so `lander` for the project's
  repository and `lander <folder>` for another one, which the sidebar's row reads too (`landerName`). Two landers
  therefore read apart, `@lander` and `@lander src`.

For an ordinary worktree chat, the provider waits outside the write transaction before admitting channel input. A
native input that bypasses the channel is refused if the checkout is not ready. A failed setup never falls back to the
shared workspace.

Isolation needs a Git repository with a checked-out branch and a first commit. Until a project has them, `isolation`
returns `{ reason }`, an isolated start fails with that reason, and the project has no lander. A branch start that did
not require a worktree stays in the shared folder instead, and names that reason. Without this extension a branch is
shared: `lineage` and `coding-workflow` load without it. `isolation` also reports whether the folder is `empty`; once
the project can be isolated, it stands the lander if there is none, so a first commit brings it without a restart.
Nothing in the UI sets Git up any more.

**Other repositories.** A checkout is made from the repository that holds its folder: a branch on `src/` gets a checkout
of the `src` repository, not of the project. The project's repository and its checkouts use the project's settings.
Another repository (a submodule, a folder outside the project) is isolated only when the project's `folders` setting
lists it (`docs/settings.md`); its entry's `isolates` and `lander` replace the project's for its checkouts, its lander
and its sweep. Without an entry, a `branch-start` without a requirement stays in the shared folder with the reason
`<folder> is another repository; list it in the project's folders setting to isolate it`, an ad hoc writable child shares
its parent's folder with the same note, and an explicit worktree fails with it; `submit`, and the lander before it
integrates, refuse a checkout of a repository the project stopped listing. The repository's own `.ultimate/` is
never read. Its record and queue entries carry `folder`, the name the project gives it; its lander is titled
`@lander <folder>`; its `workspaces.landed` events carry `repository: { folder, github }`, so landing cards link to its
own GitHub repository. A landing in a submodule of the project's repository lands only the submodule: its report adds
`<folder> is now ahead of the project's pointer; commit the pointer in the project.` While the project's lander moves a
submodule's branch, it holds that submodule repository's write turn too, so the two landers take turns.

Each conversation has one record in the `ultimate.workspaces` document on conversation 1.
Its path is `<home>/worktrees/<conversationId>`; its branch includes the home hash and conversation ID.
Where checkouts live and how they are made can be configured in the project's settings, for repositories whose
tooling owns worktrees: company-internal monorepo tooling that must create and register each tree, a Git setup that
refuses worktrees outside one folder, or a team that keeps every tree in one place. All three keys are optional:

```json
{
  "isolates": {
    "worktree": {
      "path": "~/trees/{name}",
      "add": "./scripts/tree-add {path}",
      "remove": "./scripts/tree-remove {path}"
    }
  }
}
```

- `path` is where each checkout goes. `{name}` is `ult-<hash>-<conversationId>` (the lander's is `ult-lander-<hash>`),
  and a leading `~/` is expanded; the template must contain `{name}` and the result must be absolute. Without it, checkouts go under `<home>/worktrees` and
  `<home>/lander`. Checkouts outside `<home>/worktrees` are not counted in the workspace disk stats.
- `add` creates the checkout instead of `git worktree add`. It runs with `sh` in the source checkout, with `{name}`
  and `{path}` filled in as single shell words, and must leave a worktree of the source registered at `{path}`;
  Ultimate then runs `git checkout` there (the conversation's branch, or a detached tip for the lander). When it
  fails, or a crash interrupts it, Ultimate clears its half-made checkout and runs it again on the next attempt, so
  it must be safe to repeat.
- `remove` removes it instead of `git worktree remove`. Ultimate runs it only on a checkout without modified or
  untracked files, as Git would, and it must leave `{path}` unregistered.

The commands get five minutes each. A conversation started in a subfolder of its repository opens in the same
subfolder of its checkout.
Preparation runs `isolates.worktree.setup` with `ULTIMATE_SOURCE` set to the source checkout.
Setup commands must be safe to repeat after interruption.
What a project's setup should do (dependencies, `.env`, a copy-on-write SQLite clone, a dev port per worktree, skipping
the database in the lander's checkout, and when to ask about Postgres) is specific to the project. Setup health warns
while an isolatable project with a package manifest has none.
The first model request waits for preparation. Before every tool call, the workspace must be ready with a
present, registered checkout. Otherwise the tool is blocked with the reason; the model can still reply and
explain why it cannot use the checkout.
A removed workspace is recreated at the same path on the next model request, or by the next tool call when it was
released mid-run. A leftover folder there that holds only files the source ignores (a dev server's `.vite/` cache) is
cleared first; any other folder is refused. An existing branch with unlanded
commits is checked out unchanged, with its tip as the new base; a merged or missing branch starts at the current
target tip. Nested isolates prepare their source ancestor checkouts first.
The existing `workspace_workflow` prompt section starts and waits for the same durable preparation task used
on creation; setup commands run again before the model can use tools.
Failed setup keeps its output tail and never force-removes dirty output. The conversation's next tool call retries it (checkout and setup again), so fixing the cause, such as a PATH without `pnpm`, takes effect in the same conversation; until it succeeds every tool call is blocked with the setup's error.

Info's Workspace section (`Workspaces` in `ui.tsx`) shows the lander queue, the shown conversation's checkout and
statistics over every checkout, read-only: landing goes through agents. Its state line reads `this checkout · landing…`
and the queue's step in `text-success` while a submission lands; a queued submission keeps the brand colour.
Concluding a conversation can release its clean, landed checkout.
`isolation` says why the project cannot be isolated, if it cannot; `info {id}` reads the record and current tips; `create {cwd?, title?}` returns a new conversation ID.
`github` returns `https://github.com/<owner>/<repo>` of the project's `origin`, or null off GitHub; landing cards link
commit ranges with it.
`landings {limit?}` returns the project's landings, newest first (default 3, at most 20), with the
DiffsHub compare link of each range; the sidebar's Landed rows read it.
The service's `land(id)` fast-forwards a worker's source (its owner's checkout) to the worker's clean tip, for
`subagent land`; it refuses moved or diverged targets and never rebases or pushes. A top-level submodule the worker
moved is fast-forwarded first, in the owner's submodule (clean, on a branch, the worker's commits fetched into its
repository), then the superproject; the result's `paths` and `files` include `<path>/…` entries. The only way to the project's
target branch is `workspace submit`.
`progress {ids}` (at most 100) reports `{id, uncommitted, unlanded}` for every ready worktree among `ids`, without
their subagents, for the sidebar's in-flight rows.
`pending {ids}` reports `{id, uncommitted, unlanded}` for checkouts with uncommitted changes or commits not on the
target, including transitively owned subagents, for the warning before concluding. The `workspaces` service exposes
`pending(ids, ctx)` and `release(ids, ctx)`; release removes every checkout that holds nothing only its folder
holds: no uncommitted changes and no commits on HEAD that neither its branch nor the target has (detached work).
Commits on its branch stay with the branch in the source, and the next input recreates the checkout on it. Release
deletes merged branches and returns checkouts kept for that work or `busy` reasons (running or queued input). Descendants release before ancestors; a kept descendant also keeps its
ancestors, reported with `descendant: <id>`. The removal transaction also checks current records sourced transitively
from the checkout, so a descendant resumed during the batch keeps its source ancestors. Nested recreation checks
its source parent's `ready` state and folder in the transaction that starts preparation; otherwise it readies the
parent and retries. Source queues are acquired ancestor-first for that decision and filesystem recovery.
Git writes are serialized per source and removal is never forced.

**Submodules.** The rules for the superproject apply to each top-level submodule the source has initialized (a nested
submodule is refused). Preparation runs `git submodule update --init --reference` from the source's submodule
repository, so it needs no network and borrows its objects, points `origin` back at the `.gitmodules` URL, and puts the
submodule on the workspace branch (a recreated checkout starts at the branch the source's submodule repository kept, when
it contains the pointer); it runs before `setup`, so setup commands see the code. Each submodule checkout (workspace and lander) gets the `user.name` and `user.email` its source's submodule repository resolves, as its own local config, because a checkout's private git directory does not read the source's local config; an identity the checkout already set locally stays. Status counts a submodule's uncommitted
files (untracked included) and its commits on HEAD or local branches that the source's submodule repository lacks. A submodule stash or local tag counts as unlanded work too, so release keeps the checkout (the sidebar count is the commits they hold, more than one per stash).
Release first fetches the submodule's workspace branch into the source's submodule repository as the branch of the same
name, then runs the clean check in the superproject and in each submodule and refuses with a reason if it fails; only
then does it run `git worktree remove --force`, which Git requires for a worktree with submodules (never
`git submodule deinit`, which deletes the source's shared `submodule.<name>.*` config). A merged submodule workspace branch
is deleted when the source's checked-out submodule branch contains it. `submit` keeps the branch the same way and refuses
when a changed submodule's committed pointer is not that branch's tip; a wrapper-only change submits as before.
Release atomically checks run admission and marks the record `removed` before deleting the folder. Requests wait
on that same source queue before checking the record and recreating. Reconciliation and recreation finish
interrupted removals; newly found work at risk is kept and the checkout returns to `ready`. Refused removals report `reason` and
restore `ready` only if the folder remains a registered worktree. If removal succeeded before branch cleanup
failed, the record stays `removed` with the error so the next input can recreate it. Recovery through `ready()`
returns the kept record and retains the reason in workspace info.
On open, a background reconciliation releases concluded conversations' eligible checkouts, then `sweep` removes
checkouts in `<home>/worktrees` that no record knows (an earlier run made them; its records stayed with it) when
they are clean registered worktrees without detached work, deleting their merged branches; the others stay and are
named in a notice. Failures become notices.
`release(ids, ctx, signal?)` stops between checkouts when aborted. Closing aborts reconciliation and waits only
for the current checkout to finish, not the remaining batch.
`discard {id}` explicitly removes a clean checkout and keeps its branch until reuse (the `subagent` tool's
`discard` covers worktree children). All removed checkouts follow the same recreation rule above, preserving
unlanded branch history, including after explicit discard.
`stats` counts checkouts by state, ready ones by commits (landed on the target, ahead, none yet) and uncommitted
changes; `disk` measures the worktrees directory with `du`, and on btrfs also the real size with shared blocks counted
once (`btrfs filesystem du`). Measuring takes seconds, so one runs at a time and its result is reused for a minute.

## UI and points

The extension owns the lander UI and the worktree state of branch rows. Its web facet contributes the
`workspaces.lander` section to `sidebar.header` and provides:

- `workspaces.lander`: a lander's row with its state, queue count, when it last landed and its Landed fold, the
  landings of that lander grouped by feature with their commits summed, the DiffsHub compare links and `+N more`, and
  the `conversations.under-row` rows under it. It claims the lander conversations through `conversations.listed`.
- `lineage.branch-row`: the worktree state of branch rows: the isolated `#id` badge, the commits and edits line, the
  `submitted` or `landing` state, the pending-work check, and the Workspace details and Review changes menu items.
- `ultimate.landingMark`: the phone's landing mark (`landing`, `landed` or none), stored as seen in
  `ext.workspaces.landingSeen`. `ext.coding-workflow.landingSeen` is not migrated.
- `AgentName`, `ProjectLabel`, `subagents.child-badge`, `subagents.child-result` and `subagents.child-isolated` (the
  isolated-checkout icon of a child row).
- `ultimate.inputSummary`: the lander report's input strip line: label `lander`, the outcome tone in fill, edge, icon
  and label (green check landed, amber triangle push failed, red cross not landed), and the landing headline.
- `status-line.cwd` (`StatusLineCwd` in `extensions/status-line/ui.tsx`): the workspace entry of the requested
  conversation id from the `ultimate.workspaces` document, or `undefined` for another id. The composer's `Cwd` item
  renders `#id · folder` and the path and branch tooltip from it.

The server facet fills `lineage.branch-work` with `submitting` and `queued` (the lander queue conversation ids), so
`lineage` answers `working` and `queued` for the watchdog. The lander reads the starter from `Started.by` in `messages`,
so a recorded starter wakes on its landing without `lineage`. The landing note goes through `MessagesApi.leaveNote`, so
it is written with `lineage` disabled too, and `memory` still distils the project memory through its own optional
service.

## Lander

The lander is the only way to a project's target branch, and it is code: no model runs in it. Each submission and its
landing result appear in the submitting conversation as tool and outcome cards. The `@lander` conversation keeps the
full log in `ultimate.lander` entries and refuses every input. The lander conversation is one of the
[kinds of conversation](../../docs/architecture/conversations-and-branches.md#kinds-of-conversation).

`workspace submit` requires a non-empty `divergence` string: how the delivered result differs from the original
request (new agreements, different approach or library, changed scope), or "None" when it matches. It queues a
top-level main's clean tip in the `queue` of conversation 1's document. The card shows its position and lander conversation while the tool waits for the result. The submission saves `divergence` and `at`, the submitter's latest visible entry at submit
time, as a breadcrumb. One `workspaces.lander` task per source checkout (`landers`) processes that source's entries
in order.

The task runs in that source's lander conversation (`landerConversations`): ownerless, titled "@lander",
labelled `lander`, its cwd the lander checkout. The project's checkout has one from the moment the extension opens
(idempotently, the same record submit uses); another source gets its own on its first submit. It has no workspace and
is no main, so `workspace submit` refuses it. The task is its conversation's foreground work, so the Agents
tab shows it working while it lands. The sidebar pins every lander
conversation above the others, never concluded, with its state (`idle`, `working` or a pulsing green `landing`), its
queue and the age of its latest landing, and the landings it made folding under its row. It logs
every submission as `ultimate.lander` entries, which carry no model message, so no model run in that conversation
sees them: `queued`, `started`, each gate and its result, each step, each check with `passed`, `failed` or `flaky`, and the outcome (`landed`
with `sha`, `commits`, `paths`, `flaky`, `pushed`, or `failed` with `reason` and the `output` tail). Each line is
committed with the task state change or doc update it describes; a check result is logged right after the check
runs, so a crash before its memo logs the rerun too. The same commits record each `LanderStep` in the queue entry's
`steps`. The queue keeps the submission while the lander assigns the result. In that commit the
entry leaves the queue and its steps, outcome, tip and target move into `results` (the latest 50).

The submitter follows the lander in its own transcript, from that document. The `workspace submit` card shows
`submit · <tip> → <target>` and a status chip (`queued #2`, the current step with a spinner, `Landed <sha> · pushed`,
`Not landed`); the chip is `text-success` while the submission lands, and `queued #N` and the outcome keep their own
colours. Below it an "N steps" toggle, open while queued or landing and closed once finished, lists the step
rows and ends in a quiet "full log in #<lander>" link. The lander's report message renders as an outcome card with
a success, warning (landed, push failed) or error accent and the same collapsed steps, and the landing's clock time
at the right end of its landed line (see the shared card below). Nobody has to open the lander
conversation; it keeps the full log, grouped by submission, and shows under the Settings page's Agents & model families
section.
The commit that records a landed outcome (also when only its push failed) emits the durable event
`workspaces.landed` (`SubmissionLanded` in `api.ts`): submission, submitter and its `at`, `sha`, `base`, `target`,
lander, divergence, the submit-time title, summary and feature, the first ten commits with `commitCount`, the first
eight paths, `pushed` and `landedAt` (when the lander recorded the landing, in ms). A failed outcome emits
`workspaces.landing-failed` (`SubmissionFailed`): submission,
submitter, target and `reason`; it `fails` `workspaces.landed`, so a browser `until` on a landing ends with it. Each check run, a rerun included, emits `workspaces.check`
(`CheckRan`): submission, command, `passed`, `failed`, `flaky` or `timeout` (a watchdog stopped it) and its `ms`, in the
commit that logs its result.

**The landing history.** `workspaces` owns it. A reactor on `workspaces.landed` writes one note in conversation 1 for
each landing that is not conversation 1's own, through a `workspaces.landing-note` task and `MessagesApi.leaveNote`. The
note keeps the stored entry name `lineage.note`, because the landing cards, the memory brief and old readers read it;
it has `source: 'lander'`, with `at`, `sha`, `base`, `target`, `commits`, `paths`, `divergence`, `lander`, and the
submit-time `summary`, `feature` and `title` when the landing has them. Its text names the `#N/at` breadcrumb and
`Diverged: …` (also "None"), and leaves the submit-time summary out because that summary is often stale. Its request
id names the submission, so a landing notes itself once. Once the note is there the task emits
`workspaces.landing-noted` `{ submission }`, which is when the sidebar reads the landings again. The same reactor asks
`MemoryApi.landingMemory` once per landing for the project memory update. `messages` is core, so the note is written
whether `lineage` or `memory` is enabled; `memory` is optional and distils the memory on its own, so a landing writes
no memory update while `memory` is disabled. A first start of the reactor leaves the landings already in the log
alone: it begins after the newest event.
The shared landing card in conversation 1 and in the submitter shows a quiet Diverged line and the breadcrumb; the
note's card shows the landing's time at the right end of its landed line.
Failed submissions leave no note in conversation 1; a note never wakes its reader.
`lineage.noted` is gone: `workspaces.landing-noted` replaced it.

### Landing gates and overrides

The lander runs the registered gates before it merges. The gates are a
[kind registry](../../docs/extensions/registries.md). A block or technical error prevents the merge, but the lander
still runs the remaining gates. The submit card and lander log show one row per gate. Only technical errors also send
a warning notice and a diagnostic.

Submit normally first. If that submit fails at the gates, retry with `override`, a nonempty map of gate IDs to
nonblank reasons. Use the same conversation, repository, target, and tip. Name only gates that failed the latest
completed normal submit and still have a registration. A subset is allowed. The lander runs all gates for the new
submission. Each gate gets only its own reason. A reason does not bypass a gate, the merge, or `lander.checks`.

The same tip gets at most three override attempts. A normal submit does not reset this count. A new tip must submit
normally before it can get an override. A call that takes over an existing wait does not count as a new attempt and
cannot change the queued reasons. The Workspaces outcome cards and the `workspaces.landed` event report the submitted
reasons by gate ID as `override`. They do not say that a reason caused a gate to pass.

An extension uses `need(WorkspacesApi)` to get the Workspaces service. Call `registerGate(id, gate)` in `host.onOpen`.
Use the return value to remove the registration in `host.onClose`. IDs must be unique. A submission records the IDs in
registration order when it enters the queue. A gate registered later applies only to later submissions. A missing gate
at run time is a technical error.

The gate receives the submission ID, conversation ID, source entry, source repository, target, tip, divergence, and
its own optional `overrideReason`. It returns `{ result: 'passed' }` or `{ result: 'blocked', message }`. A callback
that throws or does not return within ten minutes causes a technical error. The lander aborts the callback's `signal`
at the deadline. Callbacks run outside the write transaction. A resumed submission keeps the results of gates that
finished.

A gate must not change the submitted branch's worktree or the lander's documents. It may commit the target branch: the
lander reads the target after the gates, so a commit a gate makes there is in the base it merges onto. The Backlog
gate uses this to record each audit on its task.

### Add details to a landing card

In `web.tsx`, use `provide` with `LandingCardAdditions` from `@ultimate/ext/workspaces/ui.tsx`. The provider receives
`{ from, outcome?, sourceEntry?, sha? }`. `from` is the submitter ID. The Workspaces report and lander log supply the
full `LanderOutcome`. The landing note in conversation 1 does not supply an outcome. The card renders additions below its built-in
details, in discovery order. Return `null` when there is nothing to add. This does not add a row or space.

```tsx
import { defineWebExtension, provide } from '@/sdk'
import { LandingCardAdditions } from '@ultimate/ext/workspaces/ui.tsx'

export default defineWebExtension({
  provides: [
    provide(LandingCardAdditions, ({ from, outcome }) =>
      outcome?.outcome === 'landed' ? <p>Submitted by #{from}</p> : null,
    ),
  ],
})
```

What lands is named once, at submit: the queue entry keeps the submitter's `subject` (title, summary and feature)
from the `conversations` service's `subject(id)`, so a later retitle does not rename it. The result, the lander log's
first lines and outcome, and the note in conversation 1 carry that snapshot. `landing.tsx` renders it the same everywhere: the
`LandingCard` (feature tag, title, summary, then the outcome) is the lander log's outcome, the submitter's report and
the note in conversation 1; its one-line `Subject` heads each submission in the lander log and the submit card, and the
lander's sidebar row shows the feature it lands or landed last. The report and the note show the landing's time at the
right end of the landed line, `18:07`, with the full date and time in its tooltip, from the outcome's `landedAt` and
the note's data; a landing recorded before the lander kept its time shows none. The lander's log shows the same time
with seconds, and its step rows keep their own times.

1. Runs the landing gates. If all gates pass, the lander continues.
2. Resets its own detached checkout, `<home>/lander/<hash of source>`, to the target branch tip. `isolates.worktree.setup`
   runs once when the checkout is created. With `lander.push`, it fetches the remote branch and merges it when it is ahead.
   Each top-level submodule the source has initialized gets the same: populated on every attempt (so an older lander
   checkout gains it), reset, detached at its pointer and cleaned. With `lander.push`, the submodule's remote target (its
   `lander.push` remote, the branch checked out in the source's submodule) is fetched and merged into the lander's
   submodule when the merged pointer lacks it; the merge commit becomes the pointer, and a conflict fails the submission
   like the superproject's.
3. Merges the submitted tip. Each submodule then goes to the merged pointer, taken from the source's submodule
   repository; a pointer missing there fails the submission naming the submodule and commit, so setup and checks run on
   the merged submodule code. Only a submodule the submission changes is
   touched: its source target branch, when the merged pointer lacks it, is merged in first (as the lander starts from the
   local target for the superproject), so the fast-forward only moves a branch forward. A refused fast-forward puts each
   moved submodule back. A conflict aborts the merge and reports the conflicting paths to the submitter.
4. Runs `lander.checks` in order. Each check is stopped after 2 minutes without output or 10 minutes total, or at
   its own `timeout` (seconds, which also caps the no-output limit), killing its whole process group. Watchdog
   failures name the limit that fired, the failed test lines seen so far (vitest's `FAIL`/`×` lines, kept even when
   they scrolled out of the tail) and the output tail, and rerun like other check failures.
   An entry is a check or an array of checks, a group that runs concurrently; a check is a command string or
   `{ "command": "pnpm test", "timeout": 180 }`.
   A failing check
   reruns once: passing then is reported as flaky, failing again reports the output tail to the submitter once every
   command of its group settled. Each command keeps its own memo, steps and flaky note. A passed or flaky check records its last
   output line (ANSI stripped, at most 200 characters) as `summary`, shown muted after the command on its step row.
   A failed run's log entry keeps its output tail as `output` (not in `steps`), under a collapsed "Output" in the
   lander's log, so a check that then passed as flaky can still be diagnosed.
5. Fast-forwards the target branch in the source checkout (`merge --ff-only` when it is checked out). Each changed
   submodule's target branch is fast-forwarded first, in the source's submodule, by the same rule; a refusal (for example
   local changes) fails the submission, names the submodules that already moved, and pushes nothing. When the target
   moved meanwhile, `lander.queue` decides what it costs: with the queue on, which is the default, the attempt starts
   again on the new tip, at most three attempts, and every check runs again. With the queue off, the lander merges the
   arrived commits into the checked merge in its own checkout and fast-forwards to that commit, so no check runs again. The landing's `base` is then the tip it moved from, so its commits and paths are the
   submission's alone; its log gets the step `landing on the moved target`, and its report says how many commits arrived.
   A commit that arrived and conflicts with the submission leaves the target where it was and names the conflicting
   paths. A submission that changes a submodule, a commit that arrived and moves a submodule pointer, a target that was
   rewritten under the checks, and a target that moves again before the fast-forward all start the attempt again, whatever
   the setting.
6. With `lander.push`, pushes each changed submodule's target to its `lander.push` remote, then the target branch (never
   forced), after both fast-forwards; a rejection integrates again once, then is reported.
7. Records `landed`, emitting `workspaces.landed` in the same commit, then reports (request id `lander:<submission>`
   for each write): the landed commit and commits, flaky checks, whether it pushed, "Needs restart." for `server/`,
   `shared/`, `patches/` or `pnpm-lock.yaml` changes to the running clone (`needsRestart` in `lib/layers.ts`; also for a submodule
   that is the running clone, by its own paths), the changed submodules' paths as `<path>/…`, and the lander conversation id for the full log.
   - `workspace submit` waits up to 30 minutes. A failure returns to the waiting call; if the call stopped or timed
     out, the failure is a waking input instead. On timeout the tool ends the turn. Fix the cause in the workspace and submit again.
     A second submit of the same tip cannot take the first call's place while it can still receive the result. After Stop
     or timeout, a new call can take over the same landing.
   - A landing concludes the submitter, including an isolated chat with no starter, in the same commit as the signal to the waiting call. The call shows the
     result and ends the turn. Without a waiting call, the lander leaves a passive card in the submitter instead.
     The lander stops the submitter's other work and releases its clean checkout after the waiting turn ends.
     The starter, if any, wakes with the landing card. Standing agents stay open. A later input resumes
     a concluded conversation, including an input queued while the call waited.

Settings (`.ultimate/settings.json`): `"lander": { "checks": ["pnpm check", [{ "command": "pnpm test", "timeout": 180 }, "pnpm test:e2e"]], "push": "origin", "queue": true }`;
`checks` and `push` are optional, and `queue` is on unless it is `false`. Anything that must follow every landing (a deploy, a notification) is an automation on the
`workspaces.landed` event.

Each attempt starts from a reset checkout, and the integrated commit is memoized after the checks, so a crash resumes
safely. If a lander stops after recording an outcome, the next lander assigns the recorded result without rerunning
Git or checks. A same-tip submit can take over the wait until the report decision commits.

The fast-forward records `landed: { sha, base, commits, paths, flaky, submodules?, arrived? }` (`submodules`: `{ path, target, base, sha }` of each moved submodule, left out when none; `arrived`: the target commits a landing on a moved target joined, left out when none) on the queue entry in the same commit as the
workspace's `landed`. A lander task that ends after that and before its report, for example one faulted because a
reload of this extension changed the Workspaces document, loses its memos but not that record: whichever task picks
the entry next skips merging and checks, pushes exactly `landed.sha` (and each recorded submodule `sha`) when the target still contains it, and reports
the original landing. "Nothing new to land" means the tip was already in the target before this submission.

The extension restarts a lander for every source whose queue holds submissions while its task is missing or ended:
when the harness opens, on each reload of the extension, and at once when a task of the previous code faults. A fault
of the current code's own task waits for the next submit or open, so a deterministic fault does not loop.

Top-level mains use `workspace status` and `workspace submit` for their own checkout.
Landing reports commits and changed paths, with a restart hint for core or package changes to the running clone.
Landing never restarts Ultimate.
